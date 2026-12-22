import type { Metadata } from "next";
import { SignIn } from "@/components/sign-in";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const { problem } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-16">
      <h1 className="text-5xl font-bold">Logged</h1>
      <p className="mt-3 text-lg text-soft">What you built, what you used, what went wrong and where you left off.</p>
      <SignIn problem={problem ? "That sign-in link has expired or was opened in a different browser. Ask for a new code." : ""} />
    </main>
  );
}
