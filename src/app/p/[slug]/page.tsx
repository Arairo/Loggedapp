import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { PrintButton } from "@/components/print-button";
import { showDay } from "@/lib/dates";
import { sharedPath } from "@/lib/paths";
import { supabaseEnv } from "@/lib/supabase/env";
import { statusName, type SharedProject } from "@/lib/types";

// Read fresh each time, so "Stop sharing" works straight away.
export const dynamic = "force-dynamic";

const load = cache(async (slug: string) => {
  const { url, key } = supabaseEnv();
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("get_shared_project", { p_slug: slug });
  // A database fault must not look like a deleted page.
  if (error) throw new Error(error.message);
  return data as SharedProject | null;
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: p.title, description: p.summary, robots: { index: false, follow: false } } : {};
}

export default async function Page({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const src = (id: string) => `${supabaseEnv().url}/storage/v1/object/public/shared-photos/${sharedPath(p.project_id, p.folder, id)}`;
  const photos = p.entries.flatMap((e) => e.photos);
  const cover = photos.find((x) => x.id === p.cover) ?? photos.at(-1);
  const problems = p.entries.filter((e) => e.kind === "problem");
  const fixFor = (id: string) => p.entries.find((e) => e.solves_id === id);
  const first = p.entries[0]?.happened_on;
  const last = p.entries.at(-1)?.happened_on;

  return (
    <main className="mx-auto max-w-4xl px-5 pb-24 pt-10 print:max-w-none print:p-0">
      <header>
        <h1 className="text-4xl sm:text-6xl print:text-3xl">{p.title}</h1>
        {p.summary && <p className="mt-3 max-w-[60ch] text-xl text-soft print:mt-1 print:text-base">{p.summary}</p>}
        <p className="mt-4 print:mt-2">
          {p.author && <>By <span className="font-semibold">{p.author}</span>. </>}
          {p.status === "done" ? "Finished" : p.status === "building" ? "Still being built" : statusName[p.status]}
          {first && last && (first === last ? `, ${showDay(first)}` : `, ${showDay(first)} to ${showDay(last)}`)}.
        </p>
      </header>

      {cover && <img src={src(cover.id)} width={cover.width} height={cover.height} alt={`${p.title}, latest photo`}
        className="mt-8 max-h-[75vh] w-full rounded-md bg-mat-wash object-contain print:mt-4 print:max-h-[80mm]" />}

      {(p.my_part || p.team_part) && (
        <div className="mt-10 grid gap-8 sm:grid-cols-2 print:mt-4 print:grid-cols-2 print:gap-6">
          {p.my_part && <section><h2 className="text-xl print:text-base">What I did</h2><p className="mt-2 whitespace-pre-wrap print:mt-1">{p.my_part}</p></section>}
          {p.team_part && <section><h2 className="text-xl print:text-base">What others did</h2><p className="mt-2 whitespace-pre-wrap print:mt-1">{p.team_part}</p></section>}
        </div>
      )}

      {problems.length > 0 && (
        <section className="mt-12 print:mt-4">
          <h2 className="text-2xl print:text-base">What went wrong</h2>
          <dl className="mt-3 divide-y divide-line border-y border-line print:mt-1">
            {problems.map((e, i) => {
              const fix = fixFor(e.id);
              return (
                <div key={e.id} className={`grid gap-x-8 gap-y-1 py-4 sm:grid-cols-2 print:grid-cols-2 print:break-inside-avoid print:py-1.5 ${i > 3 ? "print:hidden" : ""}`}>
                  <dt className="whitespace-pre-wrap font-semibold">{e.body || "A problem, shown in the photos below"}</dt>
                  <dd className="whitespace-pre-wrap">{fix ? <><span className="font-semibold text-mat">Fixed.</span> {fix.body}</> : <span className="text-fault">Not fixed yet.</span>}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}

      {p.entries.length > 0 && (
        <section className="mt-14 print:hidden">
          <h2 className="text-2xl">Start to finish</h2>
          <ol className="mt-6 grid gap-12">
            {p.entries.map((e) => (
              <li key={e.id} className="grid gap-x-8 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
                <p className="font-semibold">{showDay(e.happened_on)}</p>
                <div>
                  {e.kind !== "update" && <p className={`font-semibold ${e.kind === "problem" ? "text-fault" : "text-mat"}`}>{e.kind === "problem" ? "Problem" : "Fix"}</p>}
                  {e.body && <p className="max-w-[65ch] whitespace-pre-wrap break-words text-lg">{e.body}</p>}
                  {e.photos.length > 0 && (
                    <div className={`mt-3 grid gap-3 ${e.photos.length > 1 ? "grid-cols-2" : ""}`}>
                      {e.photos.map((x, i) => (
                        <img key={x.id} src={src(x.id)} width={x.width} height={x.height} loading="lazy" alt={`Photo ${i + 1} from ${showDay(e.happened_on)}`}
                          className={`w-full rounded-md bg-mat-wash ${e.photos.length > 1 ? "aspect-[4/3] object-cover" : "h-auto"}`} />
                      ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {p.plan && <section className="mt-14 print:hidden"><h2 className="text-2xl">The plan</h2><p className="mt-3 max-w-[70ch] whitespace-pre-wrap break-words">{p.plan}</p></section>}

      {p.parts.length > 0 && (
        <section className="mt-14 print:mt-4">
          <h2 className="text-2xl print:text-base">Parts</h2>
          <ul className="mt-3 columns-1 gap-8 sm:columns-2 print:mt-1 print:columns-3">
            {p.parts.map((x, i) => <li key={i} className="break-inside-avoid py-0.5">{x.url ? <a className="link print:text-ink print:no-underline" href={x.url} rel="noreferrer nofollow">{x.name}</a> : x.name}</li>)}
          </ul>
        </section>
      )}
      {p.next_step && <section className="mt-14 print:mt-4"><h2 className="text-2xl print:text-base">What&rsquo;s next</h2><p className="mt-3 max-w-[65ch] whitespace-pre-wrap print:mt-1">{p.next_step}</p></section>}
      {p.links.length > 0 && (
        <section className="mt-14 print:mt-4">
          <h2 className="text-2xl print:text-base">Links</h2>
          <ul className="mt-3 grid gap-1 print:mt-1">
            {p.links.map((l, i) => <li key={i}><a className="link print:text-ink" href={l.url} rel="noreferrer nofollow">{l.label}</a><span className="hidden print:inline"> {l.url}</span></li>)}
          </ul>
        </section>
      )}

      <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5 text-soft print:mt-5 print:pt-2">
        <p>Shared from Logged on {showDay(p.shared_at.slice(0, 10))}</p>
        <PrintButton />
      </footer>
    </main>
  );
}
