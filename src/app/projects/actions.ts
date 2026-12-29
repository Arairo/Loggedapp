"use server";
// Privacy is enforced by the database: every call below runs as the signed-in person.
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { all, getBin, getMe } from "@/lib/data";
import { NEXT, safeNext } from "@/lib/next";
import { clipPath, photoFiles, sharedPath, sharedPaths } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { Entry, Kind, Media, SharedProject, Status, Step } from "@/lib/types";

export type Result = string | null; // a message when something went wrong

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const webAddress = (value: string) => (!value || /^https?:\/\//i.test(value) ? value : `https://${value}`);

/** Rows must be asked for with .select("id"): a change that a rule blocks, or to something already gone, touches none and gives no error. */
async function change(work: (db: SupabaseClient) => PromiseLike<{ data: { id: string }[] | null; error: { message: string } | null }>): Promise<Result> {
  const { data, error } = await work(await serverClient());
  if (error) return `Not saved. ${error.message}`;
  if (!data?.length) return "Not saved. It was changed or removed somewhere else. Reload the page to see it as it is now.";
  revalidatePath("/", "layout");
  return null;
}

async function ask(name: string, given: Record<string, string>): Promise<Result> {
  const { error } = await (await serverClient()).rpc(name, given);
  if (error) return `Not saved. ${error.message}`;
  revalidatePath("/", "layout");
  return null;
}

async function removeFiles(db: SupabaseClient, bucket: string, paths: string[]) {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) return error.message;
  }
  return null;
}

export async function createProject(form: FormData): Promise<Result> {
  const db = await serverClient();
  const title = text(form, "title");
  if (!title) return "Give it a name first. You can change it later.";
  const status = text(form, "status");
  const { data, error } = await db.from("projects").insert({ title, status }).select("id").single();
  if (error) return `Not saved. ${error.message}`;
  revalidatePath("/", "layout");
  // A finished project starts with its photos.
  redirect(status === "done" ? `/add/past?project=${data.id}` : `/projects/${data.id}`);
}

const editable = ["title", "summary", "my_part", "team_part"] as const;

export async function saveDetails(project: string, form: FormData): Promise<Result> {
  if (!text(form, "title")) return "A project needs a name.";
  const values = Object.fromEntries(editable.filter((f) => form.has(f)).map((f) => [f, text(form, f)]));
  return change((db) => db.from("projects").update(values).eq("id", project).select("id"));
}

/** `before` is what the words were when you opened them, so two people can't write over each other. */
export async function savePlan(project: string, field: "summary" | "plan", value: string, before: string): Promise<Result> {
  if (field !== "summary" && field !== "plan") return "Not saved.";
  const [now] = must(await (await serverClient()).from("projects").select("summary,plan").eq("id", project)) as Record<"summary" | "plan", string>[];
  if (now && now[field] !== before && now[field] !== value.trim()) return "Not saved. A teammate changed this while you were writing. Copy your words, close this, then open it again to see theirs.";
  return change((db) => db.from("projects").update({ [field]: value.trim() }).eq("id", project).select("id"));
}

// The next step is always one of the plan's steps, so the plan fills itself in as you go.
export async function setNext(project: string, value: string, reword = ""): Promise<Result> {
  const next = value.trim();
  const db = await serverClient();
  if (next) {
    const steps = must(await db.from("steps").select("*").eq("project_id", project)) as Step[];
    const waiting = steps.filter((s) => !s.done);
    const old = reword && waiting.find((s) => s.name === reword);
    if (!waiting.some((s) => s.name === next)) {
      const { error } = old
        ? await db.from("steps").update({ name: next }).eq("id", old.id)
        : await db.from("steps").insert({ project_id: project, name: next });
      if (error) return `Not saved. ${error.message}`;
    }
  }
  return change((d) => d.from("projects").update({ next_step: next }).eq("id", project).select("id"));
}

export async function finishNext(project: string, name: string): Promise<Result> {
  const db = await serverClient();
  const { error } = await db.from("steps").update({ done: true }).eq("project_id", project).eq("name", name);
  if (error) return `Not saved. ${error.message}`;
  return change((d) => d.from("projects").update({ next_step: "" }).eq("id", project).select("id"));
}

export async function addStep(project: string, form: FormData): Promise<Result> {
  return change((db) => db.from("steps").insert({ project_id: project, name: text(form, "name") }).select("id"));
}

export async function tickStep(project: string, step: string, done: boolean): Promise<Result> {
  const db = await serverClient();
  const [row] = must(await db.from("steps").select("*").eq("id", step)) as Step[];
  if (!row) return "Not saved. That step is gone.";
  const [{ next_step }] = must(await db.from("projects").select("next_step").eq("id", project)) as { next_step: string }[];
  if (done && next_step === row.name) return finishNext(project, row.name);
  return change((d) => d.from("steps").update({ done }).eq("id", step).select("id"));
}

export async function saveStatus(project: string, status: Status) {
  return change((db) => db.from("projects").update({ status }).eq("id", project).select("id"));
}

/** The two questions for a finished project. Anyone in the team may answer, like the rest of the plan. */
export async function saveFinish(project: string, result: string, lesson: string): Promise<Result> {
  return change((db) => db.from("projects").update({ result: result.trim(), lesson: lesson.trim() }).eq("id", project).select("id"));
}

export async function useAsCover(project: string, photo: string) {
  return change((db) => db.from("projects").update({ cover_media_id: photo, cover_chosen: true }).eq("id", project).select("id"));
}

/** `seconds` is only there for a video. */
export type NewPhoto = { path: string; width: number; height: number; seconds?: number };
export type NewEntry = { body: string; day: string; kind: Kind; why?: string; other?: string; solves: string | null; onlyMe: boolean; start: boolean; photos: NewPhoto[] };

// The photos are already in storage. This saves the entry and its photos together, or not at all.
export async function addEntry(project: string, e: NewEntry): Promise<{ id: string } | { error: string }> {
  const db = await serverClient();
  const { data, error } = await db.rpc("add_entry", {
    p_project: project, p_body: e.body, p_kind: e.kind, p_happened_on: e.day, p_solves: e.solves, p_photos: e.photos,
    p_private: e.onlyMe, p_start: e.start, ...(e.kind === "choice" ? { p_why: e.why ?? "", p_other: e.other ?? "" } : {}),
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { id: data as string };
}

export async function saveEntry(project: string, entry: string, body: string, happened_on: string, is_private: boolean, choice?: { why: string; other: string }): Promise<Result> {
  const db = await serverClient();
  if (!body.trim() && !must(await db.from("media").select("id").eq("entry_id", entry).limit(1)).length) return "Write a few words, or add a photo first. To remove the entry, delete it instead.";
  const { data, error } = await db.from("entries").update({ body: body.trim(), happened_on, is_private, ...(choice ? { why: choice.why.trim(), other: choice.other.trim() } : {}) }).eq("id", entry).eq("project_id", project).select("id");
  if (error) return `Not saved. ${error.message}`;
  if (!data.length) return "Not saved. Only the person who wrote an entry can change it.";
  revalidatePath("/", "layout");
  return null;
}

export async function deleteEntry(project: string, entry: string): Promise<Result> {
  const db = await serverClient();
  const photos = must(await db.from("media").select("path").eq("entry_id", entry)) as Pick<Media, "path">[];
  const failed = await removeFiles(db, "project-photos", photos.flatMap((p) => photoFiles(p.path)));
  if (failed) return `Not deleted. ${failed}`;
  const { data, error } = await db.from("entries").delete().eq("id", entry).eq("project_id", project).select("id");
  if (error) return `Not deleted. ${error.message}`;
  if (!data.length) return "Not deleted. Only the person who wrote it, or the project's owner, can do that.";
  await keepCover(db, project);
  revalidatePath("/", "layout");
  return null;
}

/** When the cover photo is gone, the newest photo everyone can see takes over, as if you had never chosen one. */
async function keepCover(db: SupabaseClient, project: string) {
  const [p] = must(await db.from("projects").select("cover_media_id").eq("id", project)) as { cover_media_id: string | null }[];
  if (!p || p.cover_media_id) return;
  const entries = (must(await db.from("entries").select("*").eq("project_id", project).order("happened_on", { ascending: false }).order("created_at", { ascending: false })) as Entry[]).filter((e) => !e.is_private);
  const media = must(await db.from("media").select("*").eq("project_id", project).order("position")) as Media[];
  const newest = entries.map((e) => media.findLast((m) => m.entry_id === e.id)).find(Boolean);
  await db.from("projects").update({ cover_media_id: newest?.id ?? null, cover_chosen: false }).eq("id", project);
}

const NOT_YOURS = "Only the person who wrote an entry can change its photos.";

/** Adds photos to an entry you wrote. They are already in storage. */
export async function addPhotos(project: string, entry: string, photos: NewPhoto[]): Promise<Result> {
  const db = await serverClient();
  const there = must(await db.from("media").select("position").eq("entry_id", entry)) as Pick<Media, "position">[];
  if (there.length + photos.length > 15) return "Not saved. An entry can hold 15 photos.";
  const start = Math.max(0, ...there.map((m) => m.position));
  const video = photos.some((p) => p.seconds);
  const { data, error } = await db.from("media").insert(photos.map((p, i) => ({ project_id: project, entry_id: entry, path: p.path, width: p.width, height: p.height, ...(video ? { seconds: p.seconds ?? null } : {}), position: start + i + 1 }))).select("id");
  if (error || !data.length) return `Not saved. ${error?.code === "42501" ? NOT_YOURS : error?.message ?? NOT_YOURS}`;
  await keepCover(db, project);
  revalidatePath("/", "layout");
  return null;
}

/** Puts a new photo exactly where the old one was, and keeps it as the cover if the old one was. */
export async function replacePhoto(project: string, old: string, photo: NewPhoto): Promise<Result> {
  const db = await serverClient();
  const [row] = must(await db.from("media").select("*").eq("id", old).eq("project_id", project)) as Media[];
  if (!row) return "Not replaced. That photo is gone.";
  const { data, error } = await db.from("media").insert({ project_id: project, entry_id: row.entry_id, ...photo, position: row.position }).select("id");
  if (error || !data.length) return `Not replaced. ${error?.code === "42501" ? NOT_YOURS : error?.message ?? NOT_YOURS}`;
  const cover = await db.from("projects").update({ cover_media_id: data[0].id }).eq("id", project).eq("cover_media_id", old);
  if (cover.error) return `Not replaced. ${cover.error.message}`;
  const failed = (await removeFiles(db, "project-photos", photoFiles(row.path))) ?? (await db.from("media").delete().eq("id", old)).error?.message;
  revalidatePath("/", "layout");
  return failed ? "The new photo is in, but the old one couldn't be removed. Remove it below." : null;
}

export async function removePhoto(project: string, photo: string): Promise<Result> {
  const db = await serverClient();
  const [row] = must(await db.from("media").select("*").eq("id", photo).eq("project_id", project)) as Media[];
  if (!row) return "That photo is already gone.";
  const [entry] = must(await db.from("entries").select("*").eq("id", row.entry_id)) as Entry[];
  const rest = must(await db.from("media").select("id").eq("entry_id", row.entry_id)) as Pick<Media, "id">[];
  if (!entry?.body && rest.length === 1) return "This photo is all the entry has. Replace it, or delete the entry.";
  const failed = await removeFiles(db, "project-photos", photoFiles(row.path));
  if (failed) return `Not removed. ${failed}`;
  const { data, error } = await db.from("media").delete().eq("id", photo).select("id");
  if (error || !data.length) return `Not removed. ${error?.message ?? NOT_YOURS}`;
  await keepCover(db, project);
  revalidatePath("/", "layout");
  return null;
}

/** A new photo picked straight for the cover. It goes in the log too, on the day it was taken, so nothing lives outside the log. */
export async function addCover(project: string, photo: NewPhoto, day: string): Promise<Result> {
  const saved = await addEntry(project, { body: "", day, kind: "update", solves: null, onlyMe: false, start: false, photos: [photo] });
  if ("error" in saved) return `Not saved. ${saved.error}`;
  const [row] = must(await (await serverClient()).from("media").select("id").eq("entry_id", saved.id)) as Pick<Media, "id">[];
  return useAsCover(project, row.id);
}

export async function undoEntries(project: string, entries: string[]): Promise<Result> {
  for (const entry of entries) {
    const problem = await deleteEntry(project, entry);
    if (problem) return problem;
  }
  return null;
}

export async function savePart(project: string, id: string | null, form: FormData): Promise<Result> {
  const quantity = Math.trunc(Number(text(form, "quantity") || 1));
  if (!(quantity >= 1 && quantity <= 9999)) return "How many? Use a number from 1 to 9999.";
  const row = { name: text(form, "name"), note: text(form, "note"), url: webAddress(text(form, "url")) || null, quantity, have: text(form, "have") !== "no" };
  return change((db) => id ? db.from("parts").update(row).eq("id", id).select("id") : db.from("parts").insert({ project_id: project, ...row }).select("id"));
}

export async function saveLink(project: string, id: string | null, form: FormData): Promise<Result> {
  const row = { label: text(form, "name"), url: webAddress(text(form, "url")) };
  return change((db) => id ? db.from("links").update(row).eq("id", id).select("id") : db.from("links").insert({ project_id: project, ...row }).select("id"));
}

export async function saveLeftovers(project: string, leftovers: string, path: string | null): Promise<Result> {
  const db = await serverClient();
  const [before] = must(await db.from("projects").select("leftovers_path").eq("id", project)) as { leftovers_path: string | null }[];
  const problem = await change((d) => d.from("projects").update({ leftovers: leftovers.trim(), leftovers_path: path }).eq("id", project).select("id"));
  const old = before?.leftovers_path;
  if (!problem && old && old !== path) await removeFiles(db, "project-photos", photoFiles(old));
  return problem;
}

export async function removeItem(project: string, table: "parts" | "links" | "steps", id: string): Promise<Result> {
  if (!["parts", "links", "steps"].includes(table)) return "Not removed.";
  return change((db) => db.from(table).delete().eq("id", id).eq("project_id", project).select("id"));
}

async function currentShare(db: SupabaseClient, project: string) {
  const { shared } = must(await db.from("projects").select("shared").eq("id", project).single()) as { shared: SharedProject | null };
  return shared;
}

export async function shareProject(project: string): Promise<Result> {
  const db = await serverClient();
  const before = await currentShare(db, project);
  const entries = must(await db.from("entries").select("id,is_private").eq("project_id", project)) as { id: string; is_private: boolean }[];
  const open = new Set(entries.filter((e) => !e.is_private).map((e) => e.id));
  const photos = (must(await db.from("media").select("*").eq("project_id", project)) as Media[]).filter((m) => open.has(m.entry_id));

  // Copy the photos to a new public folder first, then switch the page over in one step.
  const folder = randomUUID();
  const copies = photos.flatMap((m) => { const to = sharedPath(project, folder, m.id); return [{ from: m.path, to }, ...(m.seconds ? [{ from: clipPath(m.path), to: clipPath(to) }] : [])]; });
  for (let i = 0; i < copies.length; i += 6) {
    const done = await Promise.all(copies.slice(i, i + 6).map((c) =>
      db.storage.from("project-photos").copy(c.from, c.to, { destinationBucket: "shared-photos" })));
    if (done.some((d) => d.error)) {
      await removeFiles(db, "shared-photos", copies.map((c) => c.to));
      return "Not shared. A photo couldn't be copied. Try again.";
    }
  }
  const { error } = await db.rpc("share_project", { p_project: project, p_folder: folder });
  if (error) {
    await removeFiles(db, "shared-photos", copies.map((c) => c.to));
    return `Not shared. ${error.message}`;
  }
  const failed = before && (await removeFiles(db, "shared-photos", sharedPaths(project, before)));
  revalidatePath("/", "layout");
  return failed ? "Shared, but some photos from the older version couldn't be removed." : null;
}

export async function stopSharing(project: string): Promise<Result> {
  const db = await serverClient();
  const before = await currentShare(db, project);
  // Photos go first. If that fails the page stays listed, so you can try again.
  const failed = before && (await removeFiles(db, "shared-photos", sharedPaths(project, before)));
  if (failed) return `Still shared. ${failed}`;
  return ask("stop_sharing", { p_project: project });
}

async function deleteFiles(db: SupabaseClient, project: string) {
  const [row] = must(await db.from("projects").select("shared,leftovers_path").eq("id", project)) as { shared: SharedProject | null; leftovers_path: string | null }[];
  if (!row) return null;
  const photos = must(await db.from("media").select("path").eq("project_id", project)) as Pick<Media, "path">[];
  const paths = [...photos.map((p) => p.path), ...(row.leftovers_path ? [row.leftovers_path] : [])];
  return (row.shared && (await removeFiles(db, "shared-photos", sharedPaths(project, row.shared)))) ||
    (await removeFiles(db, "project-photos", paths.flatMap(photoFiles)));
}

/** Into Recently deleted. Public copies of its photos go straight away. The rest waits 30 days. */
async function binProject(db: SupabaseClient, project: string): Promise<Result> {
  const shared = await currentShare(db, project);
  return (shared && (await removeFiles(db, "shared-photos", sharedPaths(project, shared)))) || ((await db.rpc("bin_project", { p_project: project })).error?.message ?? null);
}

/** For good, files first. If that fails the project stays in Recently deleted, so you can try again. */
async function clearProject(db: SupabaseClient, project: string): Promise<Result> {
  const paths = must(await db.rpc("binned_files", { p_project: project })) as string[];
  return (await removeFiles(db, "project-photos", paths.flatMap(photoFiles))) || ((await db.rpc("delete_binned", { p_project: project })).error?.message ?? null);
}

/** Until 0006_recently_deleted.sql has been run, deleting is still for good, and the sheet says so. */
async function deleteNow(db: SupabaseClient, project: string): Promise<Result> {
  const failed = await deleteFiles(db, project);
  if (failed) return failed;
  const { data, error } = await db.from("projects").delete().eq("id", project).select("id");
  return error?.message ?? (data?.length ? null : "Try again.");
}

/** Deletes one at a time and stops at the first problem, so the message can say exactly what is left. */
export async function deleteProjects(projects: string[]): Promise<Result> {
  const db = await serverClient();
  // Only your own. Checked before any photo is touched, because a teammate may remove their own photos.
  const own = must(await db.from("projects").select("id,title").eq("owner_id", await getMe()).in("id", projects)) as { id: string; title: string }[];
  if (!projects.length || own.length !== new Set(projects).size) return "Not deleted. Only a project's owner can delete it. Reload the page and try again.";
  const remove = (await getBin()) ? binProject : deleteNow;
  let gone = 0;
  for (const { id, title } of own) {
    const problem = await remove(db, id);
    if (problem) {
      if (gone) revalidatePath("/", "layout");
      return `${title} wasn't deleted. ${problem}${gone ? ` ${gone} of ${own.length} are gone.` : ""}`;
    }
    gone++;
  }
  revalidatePath("/", "layout");
  return null;
}

export async function deleteProject(project: string): Promise<Result> {
  const problem = await deleteProjects([project]);
  if (problem) return problem;
  redirect("/?deleted=1");
}

export async function restoreProject(project: string): Promise<Result> {
  const { error } = await (await serverClient()).rpc("restore_project", { p_project: project });
  if (error) return `Not brought back. ${error.message}`;
  revalidatePath("/", "layout");
  return null;
}

export async function deleteForGood(project: string): Promise<Result> {
  const problem = await clearProject(await serverClient(), project);
  if (problem) return `Not deleted. ${problem}`;
  revalidatePath("/", "layout");
  return null;
}

/** Clears away your own projects whose 30 days are over. Runs when you open Logged, because the app has no secret key to do it by itself. */
export async function clearExpired() {
  const db = await serverClient();
  for (const { id } of ((await getBin()) ?? []).filter((p) => p.expired)) await clearProject(db, id);
}

/** `team` also removes what you added to other people's projects. Without it, those entries stay, with no name. */
export async function deleteAccount(team: boolean): Promise<Result> {
  const db = await serverClient();
  const me = await getMe();
  const own = must(await db.from("projects").select("id,title").eq("owner_id", me)) as { id: string; title: string }[];
  // Checked before any photo is touched. The database checks it again.
  const { data: members, error: unsure } = await db.from("project_members").select("project_id");
  // Unsure means stop. PGRST205 is the one exception: teams haven't been set up at all yet.
  if (unsure && unsure.code !== "PGRST205") return "Not deleted. Logged couldn't check your teams, so it left everything alone. Try again.";
  const shared = own.filter((p) => members?.some((m) => m.project_id === p.id));
  if (shared.length) return `Not deleted yet. ${shared.map((p) => p.title).join(", ")} ${shared.length === 1 ? "has" : "have"} a team in it. Open it, press Team, and make someone else the owner. Or delete the project.`;
  // Only your own projects, never everything you can see.
  for (const { id } of own) {
    const failed = await deleteFiles(db, id);
    if (failed) return `Not deleted. ${failed}`;
  }
  for (const { id } of (await getBin()) ?? []) {
    const failed = await clearProject(db, id);
    if (failed) return `Not deleted. ${failed}`;
  }
  const mine = (await all<Entry>(db, "entries", "id,project_id,author_id,is_private")).filter((e) => e.author_id === me && !own.some((p) => p.id === e.project_id) && (team || e.is_private));
  for (const e of mine) {
    const problem = await deleteEntry(e.project_id, e.id);
    if (problem) return problem;
  }
  const { error } = await db.rpc("delete_my_account");
  if (error) return `Not deleted. ${error.message}`;
  await db.auth.signOut({ scope: "local" });
  redirect("/sign-in?deleted=1");
}

// ---- Teams. The database decides who may do what. These only pass it on.

export async function createInvite(project: string): Promise<{ token: string } | { error: string }> {
  const { data, error } = await (await serverClient()).rpc("create_invite", { p_project: project });
  return error ? { error: "The link wasn't made. Check your connection and try again." } : { token: data as string };
}
export const stopInvites = async (project: string) => ask("stop_invites", { p_project: project });
export const removeMember = async (project: string, person: string) => ask("remove_member", { p_project: project, p_user: person });
export const handOver = async (project: string, person: string) => ask("hand_over", { p_project: project, p_user: person });

export async function leaveProject(project: string): Promise<Result> {
  const problem = await removeMember(project, await getMe());
  if (problem) return problem;
  redirect("/");
}

export async function joinProject(token: string, form: FormData): Promise<Result> {
  const db = await serverClient();
  if (form.has("name")) {
    if (!text(form, "name")) return "Add your name first, so your team knows who wrote what.";
    const { error } = await db.from("profiles").upsert({ id: await getMe(), display_name: text(form, "name") });
    if (error) return `Not saved. ${error.message}`;
  }
  const { data, error } = await db.rpc("join_project", { p_token: token });
  if (error) return error.message.includes("full") ? "This team is full. Ask the owner to make room." : "This invite link doesn't work any more. Ask for a new one.";
  revalidatePath("/", "layout");
  redirect(`/projects/${data as string}?joined=1`);
}

export async function claimStep(project: string, step: string, claim: boolean): Promise<Result> {
  const claimed_by = claim ? await getMe() : null;
  return change((db) => db.from("steps").update({ claimed_by }).eq("id", step).eq("project_id", project).select("id"));
}

export async function saveProfile(form: FormData): Promise<Result> {
  const db = await serverClient();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/sign-in");
  const { error } = await db.from("profiles").upsert({ id: data.user.id, display_name: text(form, "name"), course: text(form, "course") });
  if (error) return `Not saved. ${error.message}`;
  revalidatePath("/", "layout");
  return null;
}

// Skipping saves an empty profile, so the setup page is only ever shown once.
export async function finishSetup(form: FormData): Promise<Result> {
  const problem = await saveProfile(form);
  if (problem) return problem;
  const jar = await cookies();
  const next = safeNext(jar.get(NEXT)?.value);
  jar.delete(NEXT);
  redirect(next);
}

export async function signOut() {
  await (await serverClient()).auth.signOut();
  redirect("/sign-in");
}
