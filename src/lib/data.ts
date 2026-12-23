import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { dayOf } from "./dates";
import { must, serverClient } from "./supabase/server";
import type { Entry, Media, Project, Tile } from "./types";

type Db = Awaited<ReturnType<typeof serverClient>>;

// Supabase returns at most 1,000 rows at a time, so read in pages.
export async function all<T = unknown>(db: Db, table: string, columns = "*"): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const page = must(await db.from(table).select(columns).order("created_at").order("id").range(rows.length, rows.length + 999)) as T[];
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

export const getProject = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await serverClient();
  const [project] = must(await db.from("projects").select("*").eq("id", id)) as Project[];
  if (!project) notFound();
  const [entries, media] = (await Promise.all([
    db.from("entries").select("*").eq("project_id", id).order("happened_on", { ascending: false }).order("created_at", { ascending: false }).then(must),
    db.from("media").select("*").eq("project_id", id).order("position").then(must),
  ])) as [Entry[], Media[]];
  return { project, entries, media, cover: media.find((m) => m.id === project.cover_media_id) ?? null, ...span(project, entries) };
});

/** When a project began and was last worked on, from its log. */
export function span(project: Pick<Project, "id" | "created_at">, entries: Pick<Entry, "project_id" | "happened_on">[]) {
  const created = dayOf(project.created_at);
  const days = entries.filter((e) => e.project_id === project.id).map((e) => e.happened_on).sort();
  return { created, first: days[0] && days[0] < created ? days[0] : created, last: days.at(-1) ?? created };
}

/** Every project, newest work first, for the home page and the side list. */
export const getLibrary = cache(async (): Promise<Tile[]> => {
  const db = await serverClient();
  const columns = "id,title,summary,status,next_step,cover_media_id,created_at";
  const read = (names: string) => db.from("projects").select(names).order("updated_at", { ascending: false });
  const [sized, entries] = await Promise.all([read(`${columns},size`), all<Pick<Entry, "project_id" | "happened_on">>(db, "entries", "project_id,happened_on")]);
  // Until 0003_sizes.sql has been run there is no size column. Everything else still works.
  const projects = must(sized.error?.code === "42703" ? await read(columns) : sized) as unknown as (Project & { size?: Tile["size"] })[];
  const covers = projects.flatMap((p) => p.cover_media_id ?? []);
  const media = covers.length ? (must(await db.from("media").select("id,path").in("id", covers)) as Pick<Media, "id" | "path">[]) : [];
  const path = new Map(media.map((m) => [m.id, m.path]));
  return projects.map((p) => ({
    id: p.id, title: p.title, summary: p.summary, status: p.status, next_step: p.next_step, size: p.size ?? null,
    photo: path.get(p.cover_media_id ?? "") ?? null, last: span(p, entries).last,
  }));
});
