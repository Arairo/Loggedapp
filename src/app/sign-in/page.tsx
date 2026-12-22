import type { Metadata } from "next";
import { Drawing } from "@/components/drawing";
import { SignIn } from "@/components/sign-in";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const { problem } = await searchParams;
  return (
    <main className="page grid min-h-dvh content-center gap-x-20 py-10 lg:grid-cols-2 lg:items-center">
      <div className="w-full max-w-md justify-self-center"><Drawing /></div>
      <div className="mt-10 w-full max-w-md justify-self-center lg:mt-0">
        <h1 className="text-[3.25rem]">Logged</h1>
        <p className="mt-3 text-[1.3125rem]">Every project you build, kept in one place from first idea to finished.</p>
        <SignIn problem={problem ? "That sign-in link has expired or was opened in a different browser. Ask for a new code." : ""} />
      </div>
    </main>
  );
}
