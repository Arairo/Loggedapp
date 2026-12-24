import type { Metadata } from "next";
import Link from "next/link";
import { Drawing } from "@/components/drawing";
import { Mark } from "@/components/mark";
import { Wait } from "@/components/wait";

// The front page. Signed-out visitors see it at "/" (see proxy.ts). Google's review needs it to open without
// signing in, say what Logged does and why it asks for your details, and link to the privacy page.
export const metadata: Metadata = {
  title: { absolute: "Logged" },
  // Proves to Google Search Console who owns this address. Public, not a secret. Google checks it again later, so keep it.
  verification: { google: "ucAhYW1rZiQo0EbxMgCki1i8SlvnOJWP_2WxRKZ7vD8" },
};

const does = [
  ["Log it as you build", "Add photos and a short note. The dates fill themselves in, so you can see what happened and when."],
  ["Know where you left off", "Keep the plan, the steps, the parts and the links with the project. The next step sits at the top."],
  ["Build with your team", "Invite people to one project. Everyone adds to the same log, with their name on it."],
  ["Share it when it's ready", "Share one page with a lecturer or a company. Your project stays private until you do."],
];

export default function Page() {
  return (
    <main className="page pb-16 pt-6 lg:pb-24 lg:pt-10">
      <p className="head flex items-center gap-2.5 text-2xl"><Mark className="size-7" />Logged</p>
      <div className="mt-10 grid gap-x-20 gap-y-12 lg:mt-20 lg:grid-cols-2 lg:items-center">
        <div className="max-w-xl">
          <h1 className="text-[2.5rem] lg:text-[3.5rem]">Every project you build, kept in one place</h1>
          <p className="mt-4 text-[1.25rem] text-soft">Logged is a free app for people who build things. It keeps your photos, plans, parts and notes together, from first idea to finished.</p>
          <Link href="/sign-in" className="btn btn-main btn-big relative mt-8 overflow-hidden sm:max-w-xs">Sign in<Wait /></Link>
        </div>
        <div className="w-full max-w-xl max-lg:max-w-sm lg:justify-self-end"><Drawing /></div>
      </div>
      <div className="mt-16 grid gap-x-12 gap-y-8 border-t border-line pt-10 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4">
        {does.map(([title, words]) => <section key={title}><h2>{title}</h2><p className="mt-1.5 text-soft">{words}</p></section>)}
      </div>
      <Link href="/guide" className="act mt-6">How Logged works</Link>
      <section className="mt-8 border-t border-line pt-10 lg:mt-10">
        <h2>What Logged asks for</h2>
        <p className="mt-1.5 max-w-2xl text-soft">Your email address, so you can sign in. If you use Google, it also gives Logged your name and profile picture address. They are used only for your account. Logged can&rsquo;t see your Gmail, Drive or Google password.</p>
        <Link href="/privacy" className="act mt-1">Privacy</Link>
      </section>
    </main>
  );
}
