"use server";
// Privacy is enforced by the database: every call below runs as the signed-in person.
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sharedPath, sharedPaths, smallPath } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { Media, SharedProject, Status } from "@/lib/types";

export type Result = string | null; // a message when something went wrong

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const webAddress = (value: string) => (!value || /^https?:\/\//i.test(value) ? value : `https://${value}`);

async function change(project: string, work: (db: SupabaseClient) => PromiseLike<{ error: { message: string } | null }>): Promise<Result> {
  const { error } = await work(await serverClient());
  if (error) return `Not saved. ${error.message}`;
  revalidatePath(`/projects/${project}`);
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
  const { data, error } = await db.from("projects")
    .insert({ title: text(form, "title"), summary: text(form, "summary"), status: text(form, "status") })
    .select("id").single();
  if (error) return `Not saved. ${error.message}`;
  redirect(`/projects/${data.id}`);
}

type Editable = "title" | "summary" | "next_step" | "plan" | "my_part" | "team_part";
const editable: Editable[] = ["title", "summary", "next_step", "plan", "my_part", "team_part"];

export async function saveText(project: string, field: Editable, value: string): Promise<Result> {
  if (!editable.includes(field)) return "Not saved.";
  if (field === "title" && !value.trim()) return "A project needs a name.";
  return change(project, (db) => db.from("projects").update({ [field]: value.trim() }).eq("id", project));
}

export async function saveStatus(project: string, status: Status) {
  return change(project, (db) => db.from("projects").update({ status }).eq("id", project));
}

export async function useAsCover(project: string, photo: string) {
  return change(project, (db) => db.from("projects").update({ cover_media_id: photo, cover_chosen: true }).eq("id", project));
}

export async function saveEntry(project: string, entry: string, body: string, happened_on: string) {
  return change(project, (db) => db.from("entries").update({ body: body.trim(), happened_on }).eq("id", entry).eq("project_id", project));
}

export async function keepPrivate(project: string, entry: string, is_private: boolean) {
  return change(project, (db) => db.from("entries").update({ is_private }).eq("id", entry).eq("project_id", project));
}

export async function deleteEntry(project: string, entry: string): Promise<Result> {
  const db = await serverClient();
  const photos = must(await db.from("media").select("path").eq("entry_id", entry)) as Pick<Media, "path">[];
  const failed = await removeFiles(db, "project-photos", photos.flatMap((p) => [p.path, smallPath(p.path)]));
  if (failed) return `Not deleted. ${failed}`;
  return change(project, (d) => d.from("entries").delete().eq("id", entry).eq("project_id", project));
}

export async function addPart(project: string, form: FormData) {
  return change(project, (db) => db.from("parts").insert({
    project_id: project, name: text(form, "name"), note: text(form, "note"), url: webAddress(text(form, "url")) || null,
  }));
}

export async function addLink(project: string, form: FormData) {
  return change(project, (db) => db.from("links").insert({
    project_id: project, label: text(form, "name"), url: webAddress(text(form, "url")),
  }));
}

export async function removeItem(project: string, table: "parts" | "links", id: string): Promise<Result> {
  if (table !== "parts" && table !== "links") return "Not removed.";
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
  revalidatePath(`/projects/${project}`);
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

export async function deleteProject(project: string): Promise<Result> {
  const db = await serverClient();
  const before = await currentShare(db, project);
  const photos = must(await db.from("media").select("path").eq("project_id", project)) as Pick<Media, "path">[];
  const failed =
    (before && (await removeFiles(db, "shared-photos", sharedPaths(project, before)))) ||
    (await removeFiles(db, "project-photos", photos.flatMap((p) => [p.path, smallPath(p.path)])));
  if (failed) return `Not deleted. ${failed}`;
  const { error } = await db.from("projects").delete().eq("id", project);
  if (error) return `Not deleted. ${error.message}`;
  redirect("/");
}

export async function saveName(_: Result, form: FormData): Promise<Result> {
  const db = await serverClient();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/sign-in");
  const { error } = await db.from("profiles").upsert({ id: data.user.id, display_name: text(form, "name") });
  return error ? `Not saved. ${error.message}` : "Saved.";
}

export async function signOut() {
  await (await serverClient()).auth.signOut();
  redirect("/sign-in");
}
