import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { dayOf } from "./dates";
import { must, serverClient } from "./supabase/server";
import type { Entry, Media, Person, Project, Team, Tile } from "./types";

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

/** The signed-in person's id. src/proxy.ts has already checked they are signed in. */
export const getMe = cache(async () => {
  const { data } = await (await serverClient()).auth.getClaims();
  if (!data?.claims) notFound();
  return data.claims.sub;
});

/** Everyone in your team projects. Null until 0004_teams.sql has been run, and then everything else still works. */
const getPeople = cache(async () => {
  const { data, error } = await (await serverClient()).rpc("team_people");
  if (error?.code === "PGRST202" || error?.code === "42883") return null;
  return must({ data, error }) as (Person & { project_id: string })[];
});

export const getProject = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await serverClient();
  const [project] = must(await db.from("projects").select("*").eq("id", id)) as Project[];
  if (!project) notFound();
  const [me, all] = await Promise.all([getMe(), getPeople()]);
  const team: Team = { me, mine: project.owner_id === me, ready: all !== null, people: (all ?? []).filter((p) => p.project_id === id) };
  const [entries, media] = (await Promise.all([
    db.from("entries").select("*").eq("project_id", id).order("happened_on", { ascending: false }).order("created_at", { ascending: false }).then(must),
    db.from("media").select("*").eq("project_id", id).order("position").then(must),
  ])) as [Entry[], Media[]];
  return { project, team, entries, media, cover: media.find((m) => m.id === project.cover_media_id) ?? null, ...span(project, entries) };
});

/** Videos are offered once 0005_videos.sql has been run. Until then everything else still works. */
export const canAddVideos = cache(async () => !(await (await serverClient()).from("media").select("seconds").limit(1)).error);

/** When a project began and was last worked on, from its log. */
export function span(project: Pick<Project, "id" | "created_at">, entries: Pick<Entry, "project_id" | "happened_on">[]) {
  const created = dayOf(project.created_at);
  const days = entries.filter((e) => e.project_id === project.id).map((e) => e.happened_on).sort();
  return { created, first: days[0] && days[0] < created ? days[0] : created, last: days.at(-1) ?? created };
}

/** Which of the first steps you've done, from your own projects. Null once you've hidden them or clearly know your way round. */
export async function getFirstSteps(tiles: Tile[], hidden: boolean) {
  const own = tiles.filter((t) => t.mine).map((t) => t.id);
  if (hidden || own.length > 3) return null;
  const db = await serverClient();
  const any = async (table: "steps" | "parts" | "links") => own.length > 0 && must(await db.from(table).select("id").in("project_id", own).limit(1)).length > 0;
  const [logged, steps, parts, links] = await Promise.all([
    db.from("entries").select("id").eq("author_id", await getMe()).limit(1).then((r) => must(r).length > 0), any("steps"), any("parts"), any("links"),
  ]);
  return { project: own[0] ?? null, done: [own.length > 0, logged, steps || tiles.some((t) => t.mine && t.next_step !== ""), parts || links] };
}

/** Every project, newest work first, for the home page and the side list. */
export const getLibrary = cache(async (): Promise<Tile[]> => {
  const db = await serverClient();
  const columns = "id,owner_id,title,summary,status,next_step,cover_media_id,created_at";
  const read = (names: string) => db.from("projects").select(names).order("updated_at", { ascending: false });
  const [sized, entries, me, people] = await Promise.all([
    read(`${columns},size`), all<Pick<Entry, "project_id" | "happened_on" | "author_id" | "created_at">>(db, "entries", "project_id,happened_on,author_id,created_at"), getMe(), getPeople(),
  ]);
  // Until 0003_sizes.sql has been run there is no size column. Everything else still works.
  const projects = must(sized.error?.code === "42703" ? await read(columns) : sized) as unknown as (Project & { size?: Tile["size"] })[];
  // In someone else's project, the size of the block is kept with your place in the team.
  const sizes = people?.length ? (must(await db.from("project_members").select("project_id,size").eq("user_id", me)) as { project_id: string; size: Tile["size"] }[]) : [];
  const covers = projects.flatMap((p) => p.cover_media_id ?? []);
  const media = covers.length ? (must(await db.from("media").select("id,path").in("id", covers)) as Pick<Media, "id" | "path">[]) : [];
  const path = new Map(media.map((m) => [m.id, m.path]));
  return projects.map((p) => ({
    id: p.id, title: p.title, summary: p.summary, status: p.status, next_step: p.next_step,
    size: (p.owner_id === me ? p.size : sizes.find((s) => s.project_id === p.id)?.size) ?? null,
    photo: path.get(p.cover_media_id ?? "") ?? null, last: span(p, entries).last, mine: p.owner_id === me,
    with: (people ?? []).filter((x) => x.project_id === p.id && x.user_id !== me && x.role !== "left").map((x) => x.name || "A teammate"),
    news: entries.filter((e) => e.project_id === p.id && e.author_id !== me).map((e) => e.created_at).sort().slice(-20),
  }));
});
