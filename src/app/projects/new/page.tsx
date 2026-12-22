import type { Metadata } from "next";
import { BackBar } from "@/components/header";
import { NewProject } from "@/components/new-project";

export const metadata: Metadata = { title: "New project" };

export default async function Page({ searchParams }: { searchParams: Promise<{ title?: string; as?: string }> }) {
  const { title = "", as } = await searchParams;
  return (
    <>
      <BackBar />
      <main className="mx-auto max-w-lg px-5 pb-36 pt-3">
        <NewProject title={title.slice(0, 120)} status={as === "idea" || as === "done" ? as : "building"} />
      </main>
    </>
  );
}
