import type { Metadata } from "next";
import { Dock } from "@/components/header";
import { Leftovers } from "@/components/leftovers";
import { Links, Parts } from "@/components/parts";
import { ProjectBar, ProjectHead } from "@/components/project-top";
import { getProject } from "@/lib/data";
import { must, serverClient } from "@/lib/supabase/server";
import type { Link, Part } from "@/lib/types";

export const metadata: Metadata = { title: "Parts and links" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await getProject(id);
  const db = await serverClient();
  const [parts, links] = (await Promise.all([
    db.from("parts").select("*").eq("project_id", id).order("created_at").then(must),
    db.from("links").select("*").eq("project_id", id).order("created_at").then(must),
  ])) as [Part[], Link[]];
  return (
    <>
      <ProjectBar loaded={loaded} />
      <div className="page"><ProjectHead loaded={loaded} tab="Parts and links" /></div>
      <main className="page grid items-start gap-x-14 gap-y-7 pb-32 pt-5 xl:grid-cols-2 lg:pb-16">
        <Parts project={id} parts={parts} team={loaded.team.people.length > 1} />
        <div className="grid gap-7">
          <Leftovers project={id} text={loaded.project.leftovers} path={loaded.project.leftovers_path} />
          <Links project={id} links={links} />
        </div>
      </main>
      <Dock project={id} />
    </>
  );
}
