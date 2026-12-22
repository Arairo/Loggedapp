import type { Metadata } from "next";
import { SharedView } from "@/components/shared-view";
import { BackBar } from "@/components/header";
import { getProject } from "@/lib/data";
import { photoUrl } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { SharedProject } from "@/lib/types";

export const metadata: Metadata = { title: "Preview" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { media } = await getProject(id);
  const page = must(await (await serverClient()).rpc("preview_shared_project", { p_project: id })) as SharedProject;
  return (
    <>
      <BackBar href={`/projects/${id}`} label="Back" />
      <p className="page pb-4 text-soft">This is what people will see. Nothing is shared yet, and private entries are left out.</p>
      <SharedView page={page} src={(photo) => photoUrl(media.find((m) => m.id === photo)?.path ?? "")} />
    </>
  );
}
