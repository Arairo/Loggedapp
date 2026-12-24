import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeleteProject } from "@/components/delete-projects";
import { DetailsForm } from "@/components/details-form";
import { BackBar } from "@/components/header";
import { getProject } from "@/lib/data";

export const metadata: Metadata = { title: "Edit project" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p, team } = await getProject(id);
  if (!team.mine) redirect(`/projects/${id}`); // the name, sharing and deleting are the owner's
  return (
    <>
      <BackBar href={`/projects/${id}`} label={p.title.length > 24 ? "Back" : p.title} />
      <main className="mx-auto max-w-lg px-5 pb-16 pt-3">
        <h1 className="text-[2.125rem]">Edit project</h1>
        <DetailsForm project={p} />
        <div className="mt-8 border-t border-line pt-3">
          <DeleteProject project={{ id, title: p.title, team: team.people.some((x) => x.user_id !== team.me && x.role !== "left") }} />
        </div>
      </main>
    </>
  );
}
