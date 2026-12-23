import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Drawing } from "@/components/drawing";
import { SignIn } from "@/components/sign-in";
import { NEXT } from "@/lib/next";
import { supabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Sign in" };

const problems: Record<string, string> = {
  link: "That sign-in didn't finish. The link may have expired, or was opened in a different browser. Try again here.",
  closed: "New accounts aren't open yet. If you already have one, use the same email as before.",
};

/** Asks Supabase what is switched on, so the page never offers something that won't work. */
async function settings() {
  const { url, key } = supabaseEnv();
  try {
    const answer = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, next: { revalidate: 60 }, signal: AbortSignal.timeout(3000) });
    const s = (await answer.json()) as { external?: { google?: boolean }; disable_signup?: boolean };
    return { google: s.external?.google === true, closed: s.disable_signup === true };
  } catch { return { google: false, closed: false }; }
}

export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const [{ problem = "" }, { google, closed }, jar] = await Promise.all([searchParams, settings(), cookies()]);
  const invited = jar.get(NEXT)?.value.startsWith("/join/");
  return (
    <main className="page grid min-h-dvh content-center gap-x-20 py-10 lg:grid-cols-2 lg:items-center">
      <div className="w-full max-w-md justify-self-center max-lg:max-w-60"><Drawing /></div>
      <div className="mt-8 w-full max-w-md justify-self-center lg:mt-0">
        <p className="head text-[2.75rem]">Logged</p>
        <p className="mt-2 text-[1.25rem] text-soft">Every project you build, kept in one place from first idea to finished.</p>
        <h1 className="mt-8 text-[1.75rem]">{invited ? "You've been invited to a project" : closed ? "Sign in" : "Sign in or create an account"}</h1>
        <p className="mt-2">{invited && !closed ? "Sign in to see it. It's free, and this makes your account if you're new." : closed ? "New accounts aren't open yet. If you already have one, come on in." : "New here? This makes your account. Been here before? It signs you in."}</p>
        <SignIn google={google} problem={problems[problem] ?? ""} />
        <p className="small mt-4"><Link href="/privacy" className="link">What Logged keeps about you</Link></p>
      </div>
    </main>
  );
}
