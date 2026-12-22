import type { Metadata } from "next";
import { BottomLink } from "@/components/header";
import { Leftovers } from "@/components/leftovers";
import { Links, Parts } from "@/components/parts";
import { ProjectTop } from "@/components/project-top";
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
      <ProjectTop loaded={loaded} tab="Parts and links" />
      <main className="page grid items-start gap-x-14 gap-y-7 pb-36 pt-5 lg:grid-cols-2 lg:pb-16">
        <Parts project={id} parts={parts} />
        <div className="grid gap-7">
          <Leftovers project={id} text={loaded.project.leftovers} path={loaded.project.leftovers_path} />
          <Links project={id} links={links} />
        </div>
      </main>
      <BottomLink href={`/add?project=${id}`}>Add to log</BottomLink>
    </>
  );
}
