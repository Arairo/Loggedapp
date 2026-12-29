import type { Metadata } from "next";
import Link from "next/link";
import { signOut, stopSharing } from "../projects/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { DeleteAccount } from "@/components/delete-account";
import { DownloadAll } from "@/components/download-all";
import { Dock, Header } from "@/components/header";
import { Profile } from "@/components/profile";
import { ThemeChoice } from "@/components/theme";
import { getBin, getMe } from "@/lib/data";
import { dayOf, showDay } from "@/lib/dates";
import { must, serverClient } from "@/lib/supabase/server";
import type { Project } from "@/lib/types";

export const metadata: Metadata = { title: "Your account" };

export default async function Page() {
  const db = await serverClient();
  const [me, { data }, rows, projects, bin] = await Promise.all([
    getMe(),
    db.auth.getUser(), db.from("profiles").select("display_name,course").then(must),
    db.from("projects").select("id,owner_id,title,slug,shared_at").order("title").then(must) as Promise<Project[]>, getBin(),
  ]);
  const shared = projects.filter((p) => p.shared_at && p.owner_id === me);
  const joined = projects.some((p) => p.owner_id !== me);
  return (
    <>
      <Header />
      <main className="mx-auto max-w-lg px-5 pb-32 pt-3 lg:pb-16">
        <h1 className="mb-4 text-[2.125rem]">Your account</h1>
        <div className="rows">
          <Profile name={rows[0]?.display_name ?? ""} course={rows[0]?.course ?? ""} />
          <div className="flex min-h-16 flex-col justify-center py-2 leading-tight"><span className="break-words font-semibold">{data.user?.email}</span><span className="small">Your sign-in emails go here. There&rsquo;s no password.</span></div>
        </div>
        <section className="mt-8">
          <h2 className="mb-3">Light or dark</h2>
          <ThemeChoice />
          <p className="small mt-2">Kept on this device only.</p>
        </section>
        {shared.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-2">Shared right now</h2>
            <ul className="rows">
              {shared.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1.5">
                  <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="leading-tight hover:underline"><span className="block font-semibold">{p.title}</span><span className="small">Shared since {showDay(dayOf(p.shared_at!))}</span></a>
                  <ConfirmButton label="Stop sharing" question="Stop sharing? The link stops working and the public photos are deleted." action={stopSharing.bind(null, p.id)} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="mt-8">
          <h2>Your projects are yours</h2>
          <p className="mt-1.5 text-soft">{projects.length === 1 ? "One project" : `${projects.length} projects`} so far. Download everything, photos included, whenever you like.{joined && " Team projects are in there too."}</p>
          <DownloadAll />
          {bin && <Link href="/deleted" className="act mt-1 block">Recently deleted</Link>}
        </section>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-x-6 border-t border-line pt-2">
          <Link href="/guide" className="act !text-ink">How Logged works</Link>
          <Link href="/?intro=1" className="act !text-ink">See the quick intro</Link>
          <Link href="/privacy" className="act !text-ink">Privacy</Link>
          <form action={signOut}><button className="act !text-ink">Sign out</button></form>
        </div>
        {/* On its own, so nobody presses it on the way to Sign out. */}
        <div className="mt-10 border-t border-line pt-2"><DeleteAccount joined={joined} binned={!!bin?.length} own={projects.filter((p) => p.owner_id === me).map(({ id, title }) => ({ id, title }))} /></div>
      </main>
      <Dock />
    </>
  );
}
