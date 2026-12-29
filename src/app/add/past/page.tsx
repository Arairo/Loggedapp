import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PastDays } from "@/components/past-days";
import { canAddVideos } from "@/lib/data";
import { must, serverClient } from "@/lib/supabase/server";
import type { Project } from "@/lib/types";

export const metadata: Metadata = { title: "Add past days" };

export default async function Page({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project = "" } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(project)) redirect("/add");
  const [found] = must(await (await serverClient()).from("projects").select("id,title").eq("id", project)) as Pick<Project, "id" | "title">[];
  if (!found) redirect("/add");
  return <PastDays project={found.id} title={found.title} videos={await canAddVideos()} />;
}
