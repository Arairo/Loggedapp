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
        <p className="head text-[2.75rem]">Logged</p>
        <p className="mt-2 text-[1.25rem] text-soft">Every project you build, kept in one place from first idea to finished.</p>
        <h1 className="mt-9 text-[1.75rem]">Sign in or create an account</h1>
        <p className="mt-2">New here? This makes your account. Been here before? It signs you in.</p>
        <SignIn problem={problem ? "That sign-in link has expired or was opened in a different browser. Ask for a new one." : ""} />
      </div>
    </main>
  );
}
