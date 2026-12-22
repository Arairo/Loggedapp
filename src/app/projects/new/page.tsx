import type { Metadata } from "next";
import { Header } from "@/components/header";
import { NewProject } from "@/components/new-project";

export const metadata: Metadata = { title: "New project" };

export default function Page() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-5 pb-24 pt-10">
        <h1 className="text-4xl">New project</h1>
        <NewProject />
      </main>
    </>
  );
}
