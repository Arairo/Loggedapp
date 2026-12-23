import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { JoinForm } from "@/components/join-form";
import { must, serverClient } from "@/lib/supabase/server";

// Says nothing about the project, because chat apps read this to make a preview.
export const metadata: Metadata = { title: "You've been invited", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await serverClient();
  const [{ data: invite }, { data }, profile] = await Promise.all([
    db.rpc("peek_invite", { p_token: token }) as unknown as Promise<{ data: { title: string; owner: string; joined: string | null } | null }>,
    db.auth.getUser(), db.from("profiles").select("display_name").then(must) as Promise<{ display_name: string }[]>,
  ]);
  if (invite?.joined) redirect(`/projects/${invite.joined}`);
  return (
    <main className="mx-auto max-w-lg px-5 pb-16 pt-10">
      <Link href="/" className="head text-2xl">Logged</Link>
      {invite ? (
        <>
          <h1 className="mt-8 break-words text-[2.125rem]">Join {invite.title}?</h1>
          <p className="mt-2 text-soft">{invite.owner ? `${invite.owner} invited you to build it together.` : "You've been invited to build it together."}</p>
          <ul className="rows mt-6">
            <li className="py-3"><b className="block">You&rsquo;ll see the whole project</b><span className="text-soft">And you can add photos and notes, tick off steps, and change the plan and parts.</span></li>
            <li className="py-3"><b className="block">Your team sees what you add</b><span className="text-soft">With your name and the date. Not your email or your other projects. Mark an entry Only me to keep it to yourself.</span></li>
            <li className="py-3"><b className="block">The owner can share it publicly</b><span className="text-soft">With a link, showing the team&rsquo;s names. What you add stays if you leave.</span></li>
          </ul>
          <JoinForm token={token} askName={!profile[0]?.display_name} />
          <p className="small mt-4">You&rsquo;re signed in as <span className="break-all">{data.user?.email}</span>.</p>
        </>
      ) : (
        <>
          <h1 className="mt-8 text-[2.125rem]">This invite doesn&rsquo;t work</h1>
          <p className="mt-2 text-soft">It may have run out, been stopped, or lost a letter on the way. Ask for a new link. They last 7 days.</p>
          <Link href="/" className="btn mt-6">See your projects</Link>
        </>
      )}
    </main>
  );
}
