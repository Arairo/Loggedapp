import type { Metadata } from "next";
import { deleteProject } from "../../actions";
import { ConfirmButton } from "@/components/confirm-button";
import { DetailsForm } from "@/components/details-form";
import { BackBar } from "@/components/header";
import { getProject } from "@/lib/data";

export const metadata: Metadata = { title: "Edit project" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project: p } = await getProject(id);
  return (
    <>
      <BackBar href={`/projects/${id}`} label={p.title.length > 24 ? "Back" : p.title} />
      <main className="mx-auto max-w-lg px-5 pb-16 pt-3">
        <h1 className="text-[2.125rem]">Edit project</h1>
        <DetailsForm project={p} />
        <div className="mt-8 border-t border-line pt-3">
          <ConfirmButton label="Delete project" question="Delete this project and all its photos? This can't be undone." action={deleteProject.bind(null, id)} />
        </div>
      </main>
    </>
  );
}
