import type { Metadata } from "next";
import { deleteAccount, signOut, stopSharing } from "../projects/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { DownloadAll } from "@/components/download-all";
import { AddLink, Dock, Header } from "@/components/header";
import { Profile } from "@/components/profile";
import { ThemeChoice } from "@/components/theme";
import { dayOf, showDay } from "@/lib/dates";
import { must, serverClient } from "@/lib/supabase/server";
import type { Project } from "@/lib/types";

export const metadata: Metadata = { title: "Your account" };

export default async function Page() {
  const db = await serverClient();
  const [{ data }, rows, projects] = await Promise.all([
    db.auth.getUser(), db.from("profiles").select("display_name,course").then(must),
    db.from("projects").select("id,title,slug,shared_at").order("title").then(must) as Promise<Project[]>,
  ]);
  const shared = projects.filter((p) => p.shared_at);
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
          <p className="mt-1.5 text-soft">{projects.length === 1 ? "One project" : `${projects.length} projects`} so far. Download everything, photos included, whenever you like.</p>
          <DownloadAll />
        </section>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-x-6 border-t border-line pt-2">
          <form action={signOut}><button className="act !text-ink">Sign out</button></form>
          <ConfirmButton label="Delete account" question="Delete your account, every project and every photo? Shared links stop working. This can't be undone." action={deleteAccount} />
        </div>
      </main>
      <Dock><AddLink /></Dock>
    </>
  );
}
