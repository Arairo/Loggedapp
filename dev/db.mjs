// A real Postgres (running inside Node) set up like a new Supabase project.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const migrations = new URL("../supabase/migrations/", import.meta.url);

const supabaseBasics = `
create role anon nologin; create role authenticated nologin;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, owner_id text default nullif(current_setting('request.jwt.claim.sub', true), ''), created_at timestamptz default now(), unique (bucket_id, name));
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated;
grant select, insert, update, delete on storage.objects to anon, authenticated;
`;

export async function openDb(folder) {
  // Send dates as text, in the same shape as Supabase does.
  const parsers = { 1082: (v) => v, 1184: (v) => v.replace(" ", "T") + ":00" };
  const db = folder ? new PGlite(folder, { parsers }) : new PGlite({ parsers });
  await db.waitReady;
  const { rows } = await db.query("select to_regclass('public.projects') as old, to_regclass('public.steps') as current");
  if (!rows[0].old) await db.exec(supabaseBasics);
  await db.exec("create schema if not exists dev; create table if not exists dev.applied (file text primary key)");
  // A folder made before this list existed already has the first files in it.
  if (rows[0].old) await db.query("insert into dev.applied values ('0001_start.sql') on conflict do nothing");
  if (rows[0].current) await db.query("insert into dev.applied values ('0002_new_design.sql') on conflict do nothing");
  const applied = new Set((await db.query("select file from dev.applied")).rows.map((r) => r.file));
  for (const file of readdirSync(migrations).filter((f) => f.endsWith(".sql") && !applied.has(f)).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), "utf8"));
    await db.query("insert into dev.applied values ($1)", [file]);
  }
  return db;
}

// Run queries as a signed-in user (or signed out when userId is null), so every privacy rule applies.
export function actAs(db, userId, work) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return work(tx);
  });
}
