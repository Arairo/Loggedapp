import { beforeAll, describe, expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import { actAs, openDb } from "../dev/db.mjs";

let db: any;
let owner: string, other: string, project: string, entry: string, secret: string, photo: string, secretPhoto: string, slug: string;
const as = (who: string | null, sql: string, args: unknown[] = []) =>
  actAs(db, who, (tx: any) => tx.query(sql, args)).then((r: any) => r.rows);
const denied = (who: string | null, sql: string, args: unknown[] = []) => expect(as(who, sql, args)).rejects.toThrow();
const path = () => `${project}/${randomUUID()}.jpg`;
const add = (who: string, body: string, kind = "update", solves: string | null = null, photos: object[] = []) =>
  as(who, "select add_entry($1,$2,$3,'2026-12-01',$4,$5) as id", [project, body, kind, solves, JSON.stringify(photos)]).then((r: any) => r[0].id);

const tables = ["profiles", "projects", "entries", "media", "parts", "links", "steps"];

/** Deletes a project the only way there is: into Recently deleted, then for good. */
const bin = async (who: string, id: string) => { await as(who, "select bin_project($1)", [id]); await as(who, "select delete_binned($1)", [id]); };

beforeAll(async () => {
  db = await openDb();
  [owner, other] = (await db.query("insert into auth.users (email) values ('a@x.my'),('b@x.my') returning id")).rows.map((r: any) => r.id);
  await as(owner, "insert into profiles (id, display_name) values ($1,'Owner')", [owner]);
  project = (await as(owner, "insert into projects (title, status) values ('Desk arm','idea') returning id"))[0].id;
  photo = path();
  secretPhoto = path();
  entry = await add(owner, "Gripper slips", "problem", null, [{ path: photo, width: 4, height: 3 }]);
  secret = await add(owner, "Private note", "update", null, [{ path: secretPhoto, width: 4, height: 3 }]);
  await as(owner, "update entries set is_private = true where id = $1", [secret]);
  await as(owner, "insert into parts (project_id, name, note) values ($1,'MG90S servo','private shop note')", [project]);
  await as(owner, "insert into links (project_id, label, url) values ($1,'Code','https://github.com/x/y')", [project]);
  await as(owner, "insert into steps (project_id, name) values ($1,'secret step')", [project]);
  await as(owner, "update projects set leftovers = 'Blue box', plan = 'long private plan' where id = $1", [project]);
  for (const b of ["project-photos", "shared-photos"]) await as(owner, "insert into storage.objects (bucket_id, name) values ($1,$2)", [b, photo]);
});

test("every table has row-level security on", async () => {
  const { rows } = await db.query("select relname from pg_class c join pg_namespace n on n.oid = relnamespace where nspname = 'public' and relkind = 'r' and not relrowsecurity");
  expect(rows).toEqual([]);
});

describe.each(tables)("%s", (table) => {
  test("the owner can read it", async () => expect((await as(owner, `select * from ${table}`)).length).toBeGreaterThan(0));
  test("another student sees nothing and changes nothing", async () => {
    expect(await as(other, `select * from ${table}`)).toEqual([]);
    const before = (await db.query(`select count(*)::int n from ${table}`)).rows[0].n;
    if (table === "projects") await denied(other, "delete from projects"); // nobody can, not even the owner: it goes through Recently deleted
    else if (table !== "profiles") expect(await as(other, `delete from ${table} returning id`)).toEqual([]);
    expect((await db.query(`select count(*)::int n from ${table}`)).rows[0].n).toBe(before);
  });
  test("a signed-out visitor is refused", async () => {
    await denied(null, `select * from ${table}`);
    await denied(null, `delete from ${table}`);
    await denied(null, `insert into ${table} default values`);
  });
});

test("another student cannot edit or add to the project", async () => {
  expect(await as(other, "update projects set title = 'Mine' returning id")).toEqual([]);
  expect(await as(other, "update entries set body = 'x' returning id")).toEqual([]);
  await expect(add(other, "hello")).rejects.toThrow();
  await denied(other, "insert into parts (project_id, name) values ($1,'x')", [project]);
  await denied(other, "insert into links (project_id, label, url) values ($1,'x','https://x.my')", [project]);
  await denied(other, "insert into media (project_id, entry_id, path) values ($1,$2,$3)", [project, entry, path()]);
  await denied(other, "insert into steps (project_id, name) values ($1,'x')", [project]);
  await denied(other, "select share_project($1,$2)", [project, randomUUID()]);
  await denied(other, "select preview_shared_project($1)", [project]);
  await denied(other, "select stop_sharing($1)", [project]);
});

test("photos: only the owner can list, add or delete them", async () => {
  expect((await as(owner, "select * from storage.objects")).length).toBe(2);
  for (const who of [other, null]) {
    expect(await as(who, "select * from storage.objects")).toEqual([]);
    expect(await as(who, "delete from storage.objects returning id")).toEqual([]);
    for (const b of ["project-photos", "shared-photos"]) await denied(who, "insert into storage.objects (bucket_id, name) values ($1,$2)", [b, path()]);
  }
  await denied(owner, "insert into storage.objects (bucket_id, name) values ('project-photos','not-a-project/x.jpg')");
});

test("the app cannot fake dates, owners or the shared copy", async () => {
  await denied(owner, "update entries set created_at = '2020-01-01'");
  await denied(owner, "insert into entries (project_id, body, created_at) values ($1,'x','2020-01-01')", [project]);
  await denied(owner, "update projects set owner_id = $1", [other]);
  await denied(owner, "update projects set leftovers_path = 'someone-else/x.jpg'");
  await denied(owner, `update projects set shared = '{"title":"x"}'`);
});

test("an entry needs a note or a photo, and saving is all or nothing", async () => {
  await expect(add(owner, "  ")).rejects.toThrow(/photo or a note/);
  const count = () => db.query("select count(*)::int n from entries").then((r: any) => r.rows[0].n);
  const before = await count();
  await expect(add(owner, "bad photo", "update", null, [{ path: "../etc/x.jpg", width: 1, height: 1 }])).rejects.toThrow();
  expect(await count()).toBe(before);
});

test("logging on an idea moves it to building", async () =>
  expect((await as(owner, "select status from projects"))[0].status).toBe("building"));

test("logging resumes a paused project, but a sketch leaves an idea alone", async () => {
  const id = (await as(owner, "insert into projects (title, status) values ('Clock','idea') returning id"))[0].id;
  const log = (start: boolean) => as(owner, "select add_entry($1,'x','update','2026-12-01',null,'[]',false,$2)", [id, start]);
  const status = async () => (await as(owner, "select status from projects where id = $1", [id]))[0].status;
  await log(false);
  expect(await status()).toBe("idea");
  await as(owner, "update projects set status = 'paused' where id = $1", [id]);
  await log(true);
  expect(await status()).toBe("building");
  await bin(owner, id);
});

test("an entry can be private from the moment it is added", async () => {
  const id = (await as(owner, "select add_entry($1,'Only me note','update','2026-12-02',null,'[]',true) as id", [project]))[0].id;
  expect((await as(owner, "select is_private from entries where id = $1", [id]))[0].is_private).toBe(true);
});

test("only web addresses are accepted", () =>
  denied(owner, "insert into links (project_id, label, url) values ($1,'x','javascript:alert(1)')", [project]));

test("a fix must belong to the same project as its problem", async () => {
  const second = (await as(owner, "insert into projects (title) values ('Second') returning id"))[0].id;
  await denied(owner, "insert into entries (project_id, kind, body, solves_id) values ($1,'fix','x',$2)", [second, entry]);
  await bin(owner, second);
});

test("sharing shows the frozen copy only, without private entries", async () => {
  await add(owner, "Added a rubber pad", "fix", entry);
  slug = (await as(owner, "select share_project($1,$2) as s", [project, randomUUID()]))[0].s;
  expect(slug).toMatch(/^desk-arm-[0-9a-f]{12}$/);
  const page = (await as(null, "select get_shared_project($1) as p", [slug]))[0].p;
  expect(page.entries.map((e: any) => e.body)).toEqual(["Gripper slips", "Added a rubber pad"]);
  expect(page.entries[1].solves_id).toBe(entry);
  const preview = (await as(owner, "select preview_shared_project($1) as p", [project]))[0].p;
  for (const key of Object.keys(preview)) expect(page[key]).toEqual(preview[key]);
  const text = JSON.stringify(page);
  for (const hidden of ["Private note", "Only me note", "secret step", "Blue box", "long private plan", secretPhoto, "private shop note", "a@x.my", owner]) expect(text).not.toContain(hidden);

  await as(owner, "update projects set title = 'Changed later'");
  expect((await as(null, "select get_shared_project($1) as p", [slug]))[0].p.title).toBe("Desk arm");
  expect((await as(owner, "select updated_at > shared_at as newer from projects"))[0].newer).toBe(true);
});

test("stopping sharing hides the page, and sharing again keeps the address", async () => {
  await as(owner, "select stop_sharing($1)", [project]);
  expect((await as(null, "select get_shared_project($1) as p", [slug]))[0].p).toBeNull();
  expect((await as(owner, "select share_project($1,$2) as s", [project, randomUUID()]))[0].s).toBe(slug);
});

test("deleting a project removes everything in it", async () => {
  await bin(owner, project);
  for (const t of tables.slice(1)) expect((await db.query(`select * from ${t}`)).rows).toEqual([]);
});

test("signed-out visitors can call one function and nothing else", async () => {
  const { rows } = await db.query("select proname from pg_proc p join pg_namespace n on n.oid = pronamespace where nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')");
  expect(rows.map((r: any) => r.proname)).toEqual(["get_shared_project"]);
});

test("deleting your account removes only you", async () => {
  await as(other, "insert into projects (title) values ('Still here')");
  await as(owner, "insert into projects (title) values ('Going')");
  await denied(null, "select delete_my_account()");
  await as(owner, "select delete_my_account()");
  expect((await db.query("select title from projects")).rows).toEqual([{ title: "Still here" }]);
  expect((await db.query("select id from auth.users")).rows).toEqual([{ id: other }]);
});

test("a block's size is yours to change, and doesn't count as work", async () => {
  const id = (await as(other, "insert into projects (title) values ('Sized') returning id"))[0].id;
  const at = async () => Date.parse((await db.query("select updated_at from projects where id = $1", [id])).rows[0].updated_at);
  const before = await at();
  await as(other, "update projects set size = 'L' where id = $1", [id]);
  expect(await at()).toBe(before);
  await denied(other, "update projects set size = 'XL' where id = $1", [id]);
  expect(await as(owner, "update projects set size = 'S' where id = $1 returning id", [id])).toEqual([]);
  await denied(null, "update projects set size = 'S' where id = $1", [id]);
  await as(other, "update projects set title = 'Renamed' where id = $1", [id]);
  expect(await at()).toBeGreaterThan(before);
});
