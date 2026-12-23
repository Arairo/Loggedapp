import type { Metadata } from "next";
import { AddLink, Dock } from "@/components/header";
import { PlanText, Steps } from "@/components/plan";
import { ProjectBar, ProjectHead } from "@/components/project-top";
import { getProject } from "@/lib/data";
import { must, serverClient } from "@/lib/supabase/server";
import type { Step } from "@/lib/types";

export const metadata: Metadata = { title: "Plan" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await getProject(id);
  const { project: p } = loaded;
  const db = await serverClient();
  const steps = must(await db.from("steps").select("*").eq("project_id", id).order("created_at")) as Step[];
  return (
    <>
      <ProjectBar loaded={loaded} />
      <div className="page"><ProjectHead loaded={loaded} tab="Plan" /></div>
      <main className="page grid items-start gap-x-14 gap-y-7 pb-32 pt-6 xl:grid-cols-2 xl:grid-rows-[auto_1fr] lg:pb-16">
        <PlanText project={id} field="summary" title="What it should do" value={p.summary} max={300} empty="Say what it's for, in a sentence or two." />
        <Steps project={id} steps={steps} next={p.next_step} team={loaded.team} />
        <PlanText project={id} field="plan" title="Notes" value={p.plan} max={20000} empty="Sizes, wiring, anything you'd hate to work out twice." />
      </main>
      <Dock><AddLink project={id} /></Dock>
    </>
  );
}
