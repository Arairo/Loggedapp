import Link from "next/link";
import type { getProject } from "@/lib/data";
import { showDay, showMonth } from "@/lib/dates";
import { photoSizes } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import { BackBar, Header } from "./header";
import { ShareButton } from "./share-button";
import { StatusButton } from "./status-button";

type Loaded = Awaited<ReturnType<typeof getProject>>;

export function Cover({ cover, title, className = "" }: { cover: Loaded["cover"]; title: string; className?: string }) {
  return cover && <img {...photoSizes(cover.path)} sizes="(min-width: 64rem) 460px, 100vw" alt={`${title}, cover photo`} className={`photo ${className}`} />;
}

/** The name, status and tabs shared by a project's pages. */
export async function ProjectTop({ loaded, tab }: { loaded: Loaded; tab: "Log" | "Plan" | "Parts and links" | null }) {
  const { project: p, entries, cover, first, last, created } = loaded;
  const db = await serverClient();
  const [profile] = must(await db.from("profiles").select("display_name")) as { display_name: string }[];
  const when = { idea: `An idea since ${showDay(created)}`, building: `Building since ${showDay(first)}`, paused: `Paused, last touched ${showDay(last)}`, done: `Finished ${showMonth(last)}` }[p.status];
  const tabs = [["Log", ""], ["Plan", "/plan"], ["Parts and links", "/parts"]] as const;
  return (
    <>
      <Header wide add={`/add?project=${p.id}`} />
      <BackBar>
        <ShareButton project={p.id} title={p.title} slug={p.shared ? p.slug : null} outOfDate={!!p.shared_at && p.updated_at > p.shared_at}
          hidden={entries.filter((e) => e.is_private).length} name={profile?.display_name ?? ""} />
        <Link href={`/projects/${p.id}/edit`} className="act">Edit</Link>
      </BackBar>
      <div className="page pb-3 pt-1">
        <h1 className="break-words text-[2.875rem] lg:text-[4.25rem]">{p.title}</h1>
        <StatusButton project={p.id} status={p.status} text={when} />
      </div>
      {tab === "Log" && <div className="page max-lg:px-0 lg:hidden"><Cover cover={cover} title={p.title} className="!rounded-none" /></div>}
      {tab && (
        <nav className="page border-b border-line lg:border-0" aria-label="Parts of this project">
          <ul className="flex gap-6.5 border-line lg:border-b">
            {tabs.map(([name, path]) => (
              <li key={name}>
                <Link href={`/projects/${p.id}${path}`} aria-current={name === tab ? "page" : undefined} scroll={false}
                  className="flex h-13 items-center whitespace-nowrap border-b-4 border-transparent pt-1 font-semibold text-soft hover:text-ink aria-[current]:border-ink aria-[current]:text-ink">{name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
