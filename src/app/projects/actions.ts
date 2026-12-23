"use server";
// Privacy is enforced by the database: every call below runs as the signed-in person.
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NEXT, safeNext } from "@/lib/next";
import { sharedPath, sharedPaths, smallPath } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { Kind, Media, SharedProject, Size, Status, Step } from "@/lib/types";

export type Result = string | null; // a message when something went wrong

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const webAddress = (value: string) => (!value || /^https?:\/\//i.test(value) ? value : `https://${value}`);

async function change(project: string, work: (db: SupabaseClient) => PromiseLike<{ error: { message: string } | null }>): Promise<Result> {
  const { error } = await work(await serverClient());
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

export async function createProject(_: Result, form: FormData): Promise<Result> {
  const db = await serverClient();
  const title = text(form, "title");
  if (!title) return "Give it a name first. You can change it later.";
  const status = text(form, "status");
  const { data, error } = await db.from("projects").insert({ title, status }).select("id").single();
  if (error) return `Not saved. ${error.message}`;
  revalidatePath("/", "layout");
  // A finished project starts with its photos.
  redirect(status === "done" ? `/add?project=${data.id}` : `/projects/${data.id}`);
}

const editable = ["title", "summary", "my_part", "team_part"] as const;

export async function saveDetails(project: string, form: FormData): Promise<Result> {
  if (!text(form, "title")) return "A project needs a name.";
  const values = Object.fromEntries(editable.filter((f) => form.has(f)).map((f) => [f, text(form, f)]));
  return change(project, (db) => db.from("projects").update(values).eq("id", project));
}

export async function savePlan(project: string, field: "summary" | "plan", value: string): Promise<Result> {
  if (field !== "summary" && field !== "plan") return "Not saved.";
  return change(project, (db) => db.from("projects").update({ [field]: value.trim() }).eq("id", project));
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
  return change(project, (d) => d.from("projects").update({ next_step: next }).eq("id", project));
}

export async function finishNext(project: string, name: string): Promise<Result> {
  const db = await serverClient();
  const { error } = await db.from("steps").update({ done: true }).eq("project_id", project).eq("name", name);
  if (error) return `Not saved. ${error.message}`;
  return change(project, (d) => d.from("projects").update({ next_step: "" }).eq("id", project));
}

export async function addStep(project: string, form: FormData): Promise<Result> {
  return change(project, (db) => db.from("steps").insert({ project_id: project, name: text(form, "name") }));
}

export async function tickStep(project: string, step: string, done: boolean): Promise<Result> {
  const db = await serverClient();
  const [row] = must(await db.from("steps").select("*").eq("id", step)) as Step[];
  if (!row) return "Not saved. That step is gone.";
  const [{ next_step }] = must(await db.from("projects").select("next_step").eq("id", project)) as { next_step: string }[];
  if (done && next_step === row.name) return finishNext(project, row.name);
  return change(project, (d) => d.from("steps").update({ done }).eq("id", step));
}

export async function saveStatus(project: string, status: Status) {
  return change(project, (db) => db.from("projects").update({ status }).eq("id", project));
}

export async function saveSize(project: string, size: Size) {
  return change(project, (db) => db.from("projects").update({ size }).eq("id", project));
}

export async function useAsCover(project: string, photo: string) {
  return change(project, (db) => db.from("projects").update({ cover_media_id: photo, cover_chosen: true }).eq("id", project));
}

export type NewEntry = { body: string; day: string; kind: Kind; solves: string | null; onlyMe: boolean; start: boolean; photos: { path: string; width: number; height: number }[] };

// The photos are already in storage. This saves the entry and its photos together, or not at all.
export async function addEntry(project: string, e: NewEntry): Promise<{ id: string } | { error: string }> {
  const db = await serverClient();
  const { data, error } = await db.rpc("add_entry", {
    p_project: project, p_body: e.body, p_kind: e.kind, p_happened_on: e.day, p_solves: e.solves, p_photos: e.photos,
    p_private: e.onlyMe, p_start: e.start,
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { id: data as string };
}

export async function saveEntry(project: string, entry: string, body: string, happened_on: string, is_private: boolean) {
  return change(project, (db) => db.from("entries").update({ body: body.trim(), happened_on, is_private }).eq("id", entry).eq("project_id", project));
}

export async function deleteEntry(project: string, entry: string): Promise<Result> {
  const db = await serverClient();
  const photos = must(await db.from("media").select("path").eq("entry_id", entry)) as Pick<Media, "path">[];
  const failed = await removeFiles(db, "project-photos", photos.flatMap((p) => [p.path, smallPath(p.path)]));
  if (failed) return `Not deleted. ${failed}`;
  return change(project, (d) => d.from("entries").delete().eq("id", entry).eq("project_id", project));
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
  return change(project, (db) => id ? db.from("parts").update(row).eq("id", id) : db.from("parts").insert({ project_id: project, ...row }));
}

export async function saveLink(project: string, id: string | null, form: FormData): Promise<Result> {
  const row = { label: text(form, "name"), url: webAddress(text(form, "url")) };
  return change(project, (db) => id ? db.from("links").update(row).eq("id", id) : db.from("links").insert({ project_id: project, ...row }));
}

export async function saveLeftovers(project: string, leftovers: string, path: string | null): Promise<Result> {
  const db = await serverClient();
  const [before] = must(await db.from("projects").select("leftovers_path").eq("id", project)) as { leftovers_path: string | null }[];
  const problem = await change(project, (d) => d.from("projects").update({ leftovers: leftovers.trim(), leftovers_path: path }).eq("id", project));
  const old = before?.leftovers_path;
  if (!problem && old && old !== path) await removeFiles(db, "project-photos", [old, smallPath(old)]);
  return problem;
}

export async function removeItem(project: string, table: "parts" | "links" | "steps", id: string): Promise<Result> {
  if (!["parts", "links", "steps"].includes(table)) return "Not removed.";
  return change(project, (db) => db.from(table).delete().eq("id", id).eq("project_id", project));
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
  const photos = (must(await db.from("media").select("id,entry_id,path").eq("project_id", project)) as Media[]).filter((m) => open.has(m.entry_id));

  // Copy the photos to a new public folder first, then switch the page over in one step.
  const folder = randomUUID();
  const copies = photos.map((m) => ({ from: m.path, to: sharedPath(project, folder, m.id) }));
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
  return change(project, (d) => d.rpc("stop_sharing", { p_project: project }));
}

async function deleteFiles(db: SupabaseClient, project: string) {
  const [row] = must(await db.from("projects").select("shared,leftovers_path").eq("id", project)) as { shared: SharedProject | null; leftovers_path: string | null }[];
  if (!row) return null;
  const photos = must(await db.from("media").select("path").eq("project_id", project)) as Pick<Media, "path">[];
  const paths = [...photos.map((p) => p.path), ...(row.leftovers_path ? [row.leftovers_path] : [])];
  return (row.shared && (await removeFiles(db, "shared-photos", sharedPaths(project, row.shared)))) ||
    (await removeFiles(db, "project-photos", paths.flatMap((p) => [p, smallPath(p)])));
}

export async function deleteProject(project: string): Promise<Result> {
  const db = await serverClient();
  const failed = await deleteFiles(db, project);
  if (failed) return `Not deleted. ${failed}`;
  const { error } = await db.from("projects").delete().eq("id", project);
  if (error) return `Not deleted. ${error.message}`;
  revalidatePath("/", "layout");
  redirect("/");
}

export async function deleteAccount(): Promise<Result> {
  const db = await serverClient();
  for (const { id } of must(await db.from("projects").select("id")) as { id: string }[]) {
    const failed = await deleteFiles(db, id);
    if (failed) return `Not deleted. ${failed}`;
  }
  const { error } = await db.rpc("delete_my_account");
  if (error) return `Not deleted. ${error.message}`;
  await db.auth.signOut({ scope: "local" });
  redirect("/sign-in");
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
export async function finishSetup(_: Result, form: FormData): Promise<Result> {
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
