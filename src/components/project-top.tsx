import Link from "next/link";
import { ViewTransition } from "react";
import type { getProject } from "@/lib/data";
import { showDay, showMonth } from "@/lib/dates";
import { photoSizes, photoUrl, smallPath } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import { Icon } from "./icons";
import { ShareButton } from "./share-button";
import { TeamButton } from "./team";
import { StatusButton } from "./status-button";
import { Wait } from "./wait";

type Loaded = Awaited<ReturnType<typeof getProject>>;

/** The project's main photo. The small copy sits behind it, so there is never an empty box while the sharp one loads. */
export function Cover({ loaded: { cover, project: p }, className = "" }: { loaded: Loaded; className?: string }) {
  return cover && (
    <ViewTransition name={`photo-${p.id}`} share="photo-move" default="none">
      <img {...photoSizes(cover.path)} sizes="(min-width: 64rem) 440px, 100vw" fetchPriority="high" alt={`${p.title}, cover photo`}
        className={`photo bg-cover bg-center ${className}`} style={{ backgroundImage: `url("${photoUrl(smallPath(cover.path))}")` }} />
    </ViewTransition>
  );
}

/** The way back on a phone, then Share and Edit. */
export async function ProjectBar({ loaded }: { loaded: Loaded }) {
  const { project: p, team, entries } = loaded;
  const db = await serverClient();
  const [profile] = must(await db.from("profiles").select("display_name")) as { display_name: string }[];
  return (
    <div className="page flex h-14 items-center justify-end gap-5 lg:h-16">
      <Link href="/" className="icon relative -ml-3 mr-auto lg:!hidden" aria-label="Back to all projects"><Icon name="back" /><Wait /></Link>
      <TeamButton project={p.id} title={p.title} team={team} />
      {team.mine && <ShareButton project={p.id} title={p.title} slug={p.shared ? p.slug : null} outOfDate={!!p.shared_at && p.updated_at > p.shared_at}
        hidden={entries.filter((e) => e.is_private).length} name={profile?.display_name ?? ""} />}
      {team.mine && <Link href={`/projects/${p.id}/edit`} className="act relative -mr-2 px-2">Edit<Wait /></Link>}
    </div>
  );
}

const tabs = [["Log", ""], ["Plan", "/plan"], ["Parts and links", "/parts"]] as const;

/** The name, status and tabs shared by a project's pages. */
export function ProjectHead({ loaded, tab }: { loaded: Loaded; tab: (typeof tabs)[number][0] | null }) {
  const { project: p, first, last, created } = loaded;
  const when = { idea: `An idea since ${showDay(created)}`, building: `Building since ${showDay(first)}`, paused: `Paused, last touched ${showDay(last)}`, done: `Finished ${showMonth(last)}` }[p.status];
  return (
    <>
      <h1 className="break-words text-[2.375rem] lg:text-[3.25rem]">{p.title}</h1>
      <StatusButton project={p.id} status={p.status} text={when} />
      {tab && (
        <nav aria-label="Parts of this project" className="mt-1 border-b border-line">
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
