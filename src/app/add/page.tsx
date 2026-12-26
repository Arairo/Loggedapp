import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AddForm } from "@/components/add-form";
import { canAddChoices, canAddVideos } from "@/lib/data";
import { must, serverClient } from "@/lib/supabase/server";
import type { Entry, Media, Project, Status } from "@/lib/types";

export const metadata: Metadata = { title: "Add to log" };

const order: Status[] = ["building", "paused", "idea", "done"];

export default async function Page({ searchParams }: { searchParams: Promise<{ project?: string; fix?: string; sketch?: string }> }) {
  const q = await searchParams;
  const db = await serverClient();
  const projects = (must(await db.from("projects").select("id,title,status,cover_media_id").order("updated_at", { ascending: false })) as Project[])
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
  const start = projects.find((p) => p.id === q.project) ?? projects[0];
  if (!start) redirect("/projects/new");
  const covers = projects.flatMap((p) => p.cover_media_id ?? []);
  const media = covers.length ? (must(await db.from("media").select("id,path").in("id", covers)) as Pick<Media, "id" | "path">[]) : [];
  const fixing = /^[0-9a-f-]{36}$/.test(q.fix ?? "") ? (must(await db.from("entries").select("*").eq("id", q.fix!).eq("project_id", start.id)) as Entry[])[0] : undefined;
  return (
    <AddForm videos={await canAddVideos()} choices={await canAddChoices()} start={start.id} sketch={q.sketch === "1" && start.status === "idea"} fixing={fixing ? { id: fixing.id, body: fixing.body } : null}
      projects={projects.map((p) => ({ id: p.id, title: p.title, status: p.status, path: media.find((m) => m.id === p.cover_media_id)?.path ?? null }))} />
  );
}
