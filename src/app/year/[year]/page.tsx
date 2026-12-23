import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddLink, Dock, Header } from "@/components/header";
import { YearPicture } from "@/components/year-picture";
import { all, getMe, span } from "@/lib/data";
import { shortMonth } from "@/lib/dates";
import { photoSizes, photoUrl } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { Entry, Media, Project } from "@/lib/types";

type Props = { params: Promise<{ year: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: (await params).year }; }

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export default async function Page({ params }: Props) {
  const { year } = await params;
  if (!/^20\d\d$/.test(year)) notFound();
  const db = await serverClient();
  const [projects, entries, me] = await Promise.all([
    all<Project>(db, "projects", "id,title,status,cover_media_id,created_at"),
    all<Entry>(db, "entries", "project_id,author_id,kind,happened_on"),
    getMe(),
  ]);
  const covers = projects.flatMap((p) => p.cover_media_id ?? []);
  const media = covers.length ? (must(await db.from("media").select("id,path").in("id", covers)) as Pick<Media, "id" | "path">[]) : [];

  const rows = projects.filter((p) => p.status !== "idea").flatMap((p) => {
    const days = entries.filter((e) => e.project_id === p.id && e.happened_on.startsWith(year));
    const { created, last } = span(p, entries);
    if (!days.length && !(created.startsWith(year) && last === created)) return [];
    const finished = p.status === "done" && last.startsWith(year);
    return [{ ...p, finished, fixed: days.filter((e) => e.kind === "fix" && e.author_id === me).length, last: days.map((e) => e.happened_on).sort().at(-1) ?? created,
      word: finished ? "Finished" : p.status === "paused" ? "Paused" : p.status === "done" ? "Finished later" : "Still building", path: media.find((m) => m.id === p.cover_media_id)?.path ?? null }];
  }).sort((a, b) => b.last.localeCompare(a.last));

  const finished = rows.filter((r) => r.finished).length;
  const fixed = rows.reduce((n, r) => n + r.fixed, 0);
  const sentence = !rows.length ? "Nothing logged this year."
    : `You ${finished ? `finished ${many(finished, "project")}` : `worked on ${many(rows.length, "project")}`}${fixed ? ` and fixed ${many(fixed, "problem")} along the way` : ""}.`;
  const years = [...new Set([...entries.map((e) => e.happened_on.slice(0, 4))])].filter((y) => y !== year).sort().reverse();

  return (
    <>
      <Header />
      <main className="page pb-32 pt-4 lg:pb-16">
        <div className="max-w-2xl">
          <h1 className="!text-[5.75rem] !leading-[.9] !tracking-[-.05em]">{year}</h1>
          <p className="mt-4 text-2xl font-medium leading-snug">{sentence}</p>
          <ol className="mt-6 border-b border-line">
            {rows.map((r, i) => (
              <li key={r.id} className={`grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 py-4 ${i && shortMonth(r.last) === shortMonth(rows[i - 1].last) ? "!pt-0" : "border-t border-line"}`}>
                <span className="font-bold">{i && shortMonth(r.last) === shortMonth(rows[i - 1].last) ? "" : shortMonth(r.last)}</span>
                <Link href={`/projects/${r.id}`} className="flex gap-3.5 leading-snug active:opacity-70">
                  <span className="w-30 flex-none">{r.path ? <img {...photoSizes(r.path)} sizes="120px" alt="" loading="lazy" className="photo" /> : <span className="planned small flex aspect-[4/3] items-center justify-center">No photo</span>}</span>
                  <span className="min-w-0"><span className="block break-words font-bold">{r.title}</span><span className="small">{r.word}{r.fixed > 0 && `. ${many(r.fixed, "problem")} fixed`}</span></span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-2 flex flex-wrap justify-between gap-x-6">
            {rows.length > 0 && <YearPicture year={year} sentence={sentence} photos={rows.filter((r) => r.path).slice(0, 6).map((r) => ({ src: photoUrl(r.path!), name: r.title }))} />}
            {years.map((y) => <Link key={y} href={`/year/${y}`} className="act">See {y}</Link>)}
          </div>
        </div>
      </main>
      <Dock><AddLink /></Dock>
    </>
  );
}
