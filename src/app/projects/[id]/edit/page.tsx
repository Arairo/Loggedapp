import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { deleteProject } from "../../actions";
import { ConfirmButton } from "@/components/confirm-button";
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
          <ConfirmButton label="Delete project" question={team.people.length > 1 ? "Delete this project and all its photos for everyone in the team? This can't be undone." : "Delete this project and all its photos? This can't be undone."} action={deleteProject.bind(null, id)} />
        </div>
      </main>
    </>
  );
}
