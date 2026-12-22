import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteProject } from "../actions";
import { ConfirmButton } from "@/components/confirm-button";
import { EditText } from "@/components/edit-text";
import { Header } from "@/components/header";
import { ItemList } from "@/components/item-list";
import { Log } from "@/components/log";
import { ShareBox } from "@/components/share-box";
import { StatusPicker } from "@/components/status-picker";
import { smallPath } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { Entry, Link, LogEntry, Media, Part, Project } from "@/lib/types";

export const metadata: Metadata = { title: "Project" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await serverClient();
  const [project] = must(await db.from("projects").select("*").eq("id", id)) as Project[];
  if (!project) notFound();

  const [entries, media, parts, links, profile] = (await Promise.all([
    db.from("entries").select("*").eq("project_id", id).order("happened_on", { ascending: false }).order("created_at", { ascending: false }).then(must),
    db.from("media").select("*").eq("project_id", id).order("position").then(must),
    db.from("parts").select("*").eq("project_id", id).order("created_at").then(must),
    db.from("links").select("*").eq("project_id", id).order("created_at").then(must),
    db.from("profiles").select("display_name").then(must),
  ])) as [Entry[], Media[], Part[], Link[], { display_name: string }[]];

  const paths = media.flatMap((m) => [m.path, smallPath(m.path)]);
  const signed = paths.length ? must(await db.storage.from("project-photos").createSignedUrls(paths, 3600)) : [];
  const url = new Map(paths.map((p, i) => [p, signed[i].signedUrl]));
  const log: LogEntry[] = entries.map((e) => ({
    ...e,
    photos: media.filter((m) => m.entry_id === e.id).map((m) => ({
      id: m.id, url: url.get(m.path) ?? "", small: url.get(smallPath(m.path)) ?? "", width: m.width, height: m.height,
    })),
  }));
  const solved = new Set(entries.map((e) => e.solves_id));
  const open = log.filter((e) => e.kind === "problem" && !solved.has(e.id));

  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <EditText project={id} field="title" value={project.title} label="Name" empty="Add a name" max={120} as="h1" className="text-4xl sm:text-5xl" />
            <EditText project={id} field="summary" value={project.summary} label="Summary" empty="Add one sentence on what it does" max={300} className="mt-1 text-lg text-soft" />
          </div>
          <StatusPicker project={id} status={project.status} />
        </div>

        <div className="mt-8 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <section aria-labelledby="now" className="rounded-md bg-mat-wash p-5">
              <h2 id="now" className="text-xl">{project.status === "done" ? "What's next for it" : "Where you left off"}</h2>
              <div className="mt-2">
                <EditText project={id} field="next_step" value={project.next_step} label="Next step" empty="Write the next step" max={500} className="text-lg" />
              </div>
              {open.length > 0 && (
                <div className="mt-4 border-t border-line pt-3">
                  <h3 className="font-semibold text-fault">Not fixed yet</h3>
                  <ul className="mt-1 grid gap-1">
                    {open.map((e) => <li key={e.id}><a className="link" href={`#entry-${e.id}`}>{e.body || "Problem with no note"}</a></li>)}
                  </ul>
                </div>
              )}
            </section>
            <Log project={id} entries={log} cover={project.cover_media_id} />
          </div>

          <aside className="grid content-start gap-10">
            <section><h2 className="text-xl">Sharing</h2><div className="mt-2">
              <ShareBox project={id} slug={project.shared ? project.slug : null} outOfDate={!!project.shared_at && project.updated_at > project.shared_at} named={!!profile[0]?.display_name} />
            </div></section>
            <section><h2 className="text-xl">Plan</h2><div className="mt-2">
              <EditText project={id} field="plan" value={project.plan} label="Plan" empty="Write the plan" long max={20000} />
            </div></section>
            <section><h2 className="text-xl">Parts</h2><div className="mt-1">
              <ItemList project={id} kind="parts" items={parts} />
            </div></section>
            <section><h2 className="text-xl">Links</h2><div className="mt-1">
              <ItemList project={id} kind="links" items={links.map((l) => ({ id: l.id, name: l.label, url: l.url }))} />
            </div></section>
            <section><h2 className="text-xl">What I did</h2><div className="mt-2">
              <EditText project={id} field="my_part" value={project.my_part} label="What I did" empty="Say which parts were yours" long max={2000} />
            </div></section>
            <section><h2 className="text-xl">What others did</h2><div className="mt-2">
              <EditText project={id} field="team_part" value={project.team_part} label="What others did" empty="Credit anyone who helped" long max={2000} />
            </div></section>
            <section className="border-t border-line pt-4">
              <ConfirmButton label="Delete project" question="Delete this project and all its photos? This can't be undone." action={deleteProject.bind(null, id)} />
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
