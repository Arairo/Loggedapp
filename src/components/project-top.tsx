import Link from "next/link";
import { ViewTransition } from "react";
import { getBin, type getProject } from "@/lib/data";
import { showDay, showMonth, showShort } from "@/lib/dates";
import { photoSizes, photoUrl, smallPath } from "@/lib/paths";
import type { LogEntry } from "@/lib/types";
import { must, serverClient } from "@/lib/supabase/server";
import { Ago } from "./ago";
import { EditButton } from "./edit-button";
import { Icon } from "./icons";
import { ShareButton } from "./share-button";
import { TeamButton } from "./team";
import { StatusButton } from "./status-button";
import { Wait } from "./wait";

type Loaded = Awaited<ReturnType<typeof getProject>>;

/** The project's main photo. The small copy sits behind it, so there is never an empty box while the sharp one loads. */
export function Cover({ loaded: { cover, project: p }, edge = false }: { loaded: Loaded; edge?: boolean }) {
  return cover && (
    <ViewTransition name={`photo-${p.id}`} share="photo-move" default="none">
      <img {...photoSizes(cover.path)} sizes="(min-width: 64rem) 50vw, 100vw" fetchPriority="high" alt={`${p.title}, cover photo`}
        className={`photo bg-cover bg-center ${edge ? "max-h-[62dvh] !rounded-none !outline-0 lg:max-h-[calc(100dvh-4.75rem)]" : ""}`}
        // Edge to edge, it keeps close to its own shape: never a thin strip, never taller than the screen.
        style={{ backgroundImage: `url("${photoUrl(smallPath(cover.path))}")`, ...(edge ? { aspectRatio: Math.min(1.1, Math.max(.8, cover.width / cover.height)) } : {}) }} />
    </ViewTransition>
  );
}

/** The way back on a phone, then Share and Edit. */
export async function ProjectBar({ loaded, className = "page" }: { loaded: Loaded; className?: string }) {
  const { project: p, team, entries } = loaded;
  const db = await serverClient();
  const [profile] = must(await db.from("profiles").select("display_name")) as { display_name: string }[];
  return (
    <div className={`flex h-14 items-center justify-end gap-5 lg:h-16 ${className}`}>
      <Link href="/" className="icon relative -ml-3 mr-auto lg:!hidden" aria-label="Back to all projects"><Icon name="back" /><Wait /></Link>
      <TeamButton project={p.id} title={p.title} team={team} />
      {team.mine && <ShareButton project={p.id} title={p.title} slug={p.shared ? p.slug : null} outOfDate={!!p.shared_at && p.updated_at > p.shared_at}
        hidden={entries.filter((e) => e.is_private).length} name={profile?.display_name ?? ""} />}
      {team.mine && <EditButton project={{ id: p.id, title: p.title, summary: p.summary, my_part: p.my_part, team_part: p.team_part }} team={team.people.some((x) => x.user_id !== team.me && x.role !== "left")} kept={(await getBin()) !== null} />}
    </div>
  );
}

const tabs = [["Log", ""], ["Plan", "/plan"], ["Parts and links", "/parts"]] as const;

/** As big as the name allows, so a long word never gets cut in half on a phone. */
const nameSize = (title: string) => {
  const word = Math.max(...title.split(/\s+/).map((w) => w.length));
  return word <= 10 && title.length <= 24 ? "text-[3.25rem] lg:text-[3.75rem] 2xl:text-[4.75rem]" : word <= 13 && title.length <= 40 ? "text-[2.375rem] lg:text-[3rem]" : "text-[1.875rem] lg:text-[2.5rem]";
};

/** The name, status and tabs shared by a project's pages. The log's page also has `facts`, which hold the status. */
export function ProjectHead({ loaded, tab, facts }: { loaded: Loaded; tab: (typeof tabs)[number][0] | null; facts?: React.ReactNode }) {
  const { project: p, first, last, created } = loaded;
  const when = { idea: `An idea since ${showDay(created)}`, building: `Building since ${showDay(first)}`, paused: `Paused, last touched ${showDay(last)}`, done: `Finished ${showMonth(last)}` }[p.status];
  return (
    <>
      <h1 className={`break-words ${facts ? `!leading-[.98] ${nameSize(p.title)}` : "text-[2.375rem] lg:text-[3.25rem]"}`}>{p.title}</h1>
      {facts || <StatusButton project={p.id} status={p.status} text={when} ask={p.result === "" && p.lesson === ""} />}
      {tab && (
        <nav aria-label="Parts of this project" className={`border-b ${facts ? "mt-4" : "mt-1"} border-line`}>
          <ul className="-mx-2 flex gap-2.5">
            {tabs.map(([name, path]) => (
              <li key={name}>
                <Link href={`/projects/${p.id}${path}`} aria-current={name === tab ? "page" : undefined} scroll={false}
                  className="group relative flex h-13 items-center px-2 font-semibold text-soft hover:text-ink aria-[current]:text-ink"><span className="flex h-full items-center whitespace-nowrap border-b-[3px] border-transparent pt-0.5 group-aria-[current]:border-ink">{name}</span><Wait /></Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

/** What the project is, in numbers, then where it started beside where it is now. */
export function Facts({ loaded, log, parts }: { loaded: Loaded; log: LogEntry[]; parts: number }) {
  const { project: p, first, last } = loaded;
  const wrong = log.filter((e) => e.kind === "problem"), fixes = new Set(log.map((e) => e.solves_id));
  const facts: [string, React.ReactNode][] = [
    ["Started", showShort(first)], ["Last worked", <Ago key="last" day={last} short />], ["Entries", log.length], ["Parts", parts],
    wrong.length ? ["Fixed", `${wrong.filter((e) => fixes.has(e.id)).length} of ${wrong.length}`] : ["Photos", log.reduce((n, e) => n + e.photos.length, 0)],
  ];
  const seen = log.filter((e) => e.photos.length && !e.is_private); // newest first
  const pair = seen.length > 1 && seen[0].happened_on !== seen.at(-1)!.happened_on ? ([["First photo", seen.at(-1)!, 0], ["Latest photo", seen[0], -1]] as const) : [];
  return (
    <>
      {p.summary && <p className="mt-3 max-w-[60ch] break-words text-soft">{p.summary}</p>}
      <dl className="facts mt-5">
        <div><dt className="sr-only">Stage</dt><dd><StatusButton project={p.id} status={p.status} ask={p.result === "" && p.lesson === ""} /></dd></div>
        {facts.map(([name, value]) => <div key={name}><dt className="small">{name}</dt><dd className="text-[1.1875rem] font-bold leading-tight">{value}</dd></div>)}
      </dl>
      {pair.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-1.5 max-lg:-mx-5 lg:gap-3">
          {pair.map(([name, e, at]) => (
            <a key={name} href={`#entry-${e.id}`} className="block leading-snug active:opacity-75">
              <img {...photoSizes(e.photos.at(at)!.path)} sizes="(min-width: 64rem) 25vw, 50vw" loading="lazy" alt="" className="photo max-lg:!rounded-none" />
              <span className={`mt-2 block ${name === "First photo" ? "pl-5 lg:pl-0" : "max-lg:pl-1"}`}><b className="block">{name}</b><span className="small"><Ago day={e.happened_on} /></span></span>
            </a>
          ))}
        </div>
      )}
    </>
  );
}
