import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Mark } from "@/components/mark";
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

export default async function Page({ searchParams }: { searchParams: Promise<{ problem?: string; deleted?: string }> }) {
  const [{ problem = "", deleted }, { google, closed }, jar] = await Promise.all([searchParams, settings(), cookies()]);
  const invited = jar.get(NEXT)?.value.startsWith("/join/");
  // Kept nearly empty on purpose. The front page explains what Logged is.
  const [title, note] = deleted ? ["Your account is deleted", "Your projects and photos are gone too. Signing in again starts a new, empty account."]
    : closed ? ["Sign in to Logged", "New accounts aren't open yet. If you have one, come on in."]
    : invited ? ["You're invited to a project", "Sign in to see it. If you're new, this makes your account."]
      : ["Sign in to Logged", "New here? This makes your account too."];
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[26rem] content-center px-5 py-10">
      <Link href="/" aria-label="Logged, front page" className="justify-self-start"><Mark className="size-12" /></Link>
      <SignIn google={google} problem={problems[problem] ?? ""} title={title} note={note} />
      <Link href="/privacy" className="act mt-5 justify-self-start !text-soft">Privacy</Link>
    </main>
  );
}
