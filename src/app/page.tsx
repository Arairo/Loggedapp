import Link from "next/link";
import { Header } from "@/components/header";
import { ProjectGrid, type Tile } from "@/components/project-grid";
import { smallPath } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { Project } from "@/lib/types";

export default async function Home() {
  const db = await serverClient();
  const projects = must(await db.from("projects")
    .select("id,title,summary,status,next_step,plan,cover_media_id").order("updated_at", { ascending: false })) as Project[];
  const ids = projects.map((p) => p.id);
  const covers = projects.flatMap((p) => p.cover_media_id ?? []);
  const [parts, media] = await Promise.all([
    ids.length ? db.from("parts").select("project_id,name").in("project_id", ids).then(must) : [],
    covers.length ? db.from("media").select("id,path").in("id", covers).then(must) : [],
  ]);
  const signed = media.length
    ? must(await db.storage.from("project-photos").createSignedUrls(media.map((m) => smallPath(m.path)), 3600))
    : [];
  const photo = new Map(media.map((m, i) => [m.id, signed[i].signedUrl]));

  const tiles: Tile[] = projects.map((p) => ({
    id: p.id, title: p.title, summary: p.summary, status: p.status, next: p.next_step,
    photo: photo.get(p.cover_media_id ?? "") ?? null,
    find: [p.title, p.summary, p.plan, p.next_step, ...parts.filter((x) => x.project_id === p.id).map((x) => x.name)].join(" ").toLowerCase(),
  }));

  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-8">
        {tiles.length ? <ProjectGrid tiles={tiles} /> : (
          <div className="max-w-lg py-16">
            <h1 className="text-4xl">Start with something you&rsquo;ve already built</h1>
            <p className="mt-3 text-lg text-soft">Add its photos and Logged sorts them by the day you took them. Ideas you haven&rsquo;t started count too.</p>
            <Link href="/projects/new" className="btn btn-main mt-6">New project</Link>
          </div>
        )}
      </main>
    </>
  );
}
