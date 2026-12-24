"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { startTransition, useOptimistic, useState, ViewTransition } from "react";
import { deleteProjects, saveSize, type Result } from "@/app/projects/actions";
import { showMonth } from "@/lib/dates";
import { groups, type Sized } from "@/lib/groups";
import { photoSizes, photoUrl, smallPath } from "@/lib/paths";
import type { Size, Status, Tile } from "@/lib/types";
import { Ago } from "./ago";
import { DeleteSheet } from "./delete-projects";
import { Icon, Tick } from "./icons";
import { NewCount } from "./seen";
import { Wait } from "./wait";

type Group = ReturnType<typeof groups>[number];
/** What you've selected, or null when you aren't selecting. */
type Picking = { ids: string[]; flip: (id: string) => void } | null;
const hint: Record<Status, string> = { building: "Working on these now", paused: "Set aside for later", idea: "Not started yet", done: "Finished" };

/** Your projects. A phone shows one group at a time, a laptop shows them all with the names down the side. */
export function Library({ tiles, startAsList, year }: { tiles: Tile[]; startAsList: boolean; year: string }) {
  const [shown, resize] = useOptimistic(tiles, (all, [id, size]: [string, Size]) => all.map((t) => (t.id === id ? { ...t, size } : t)));
  const [asList, setAsList] = useState(startAsList);
  const [sizing, setSizing] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [asking, setAsking] = useState(false);
  const [gone, setGone] = useState("");
  const all = groups(shown);
  const asked = useSearchParams().get("show");
  const here = all.find((g) => g.status === asked) ?? all[0];
  // The address remembers the group, so Back brings you to where you were.
  const show = (status: Status) => window.history.replaceState(null, "", `/?show=${status}`);

  const picking: Picking = picked && { ids: picked, flip: (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]) };
  const doomed = tiles.filter((t) => t.mine && picked?.includes(t.id)).map((t) => ({ id: t.id, title: t.title, team: t.with.length > 0 }));
  const flip = () => {
    setAsList(!asList); setSizing(false);
    document.cookie = `view=${asList ? "blocks" : "list"}; path=/; max-age=31536000; samesite=lax`;
  };
  const setSize = (id: string, size: Size) => startTransition(async () => { resize([id, size]); setError(await saveSize(id, size)); });
  const tools = (canSize: boolean) => (
    <div className="flex items-center justify-between gap-x-5 lg:justify-end">
      {!asList && canSize && !picked && <button type="button" className="act" aria-pressed={sizing} onClick={() => setSizing(!sizing)}>{sizing ? "Done changing sizes" : "Change sizes"}</button>}
      {!sizing && tiles.some((t) => t.mine) && <button type="button" className="act" aria-pressed={!!picked} onClick={() => { setPicked(picked ? null : []); setGone(""); }}>{picked ? "Stop selecting" : "Select"}</button>}
      <button type="button" className="act gap-2" onClick={flip}><Icon name={asList ? "home" : "list"} size={20} />{asList ? "Show as blocks" : "Show as a list"}</button>
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-10 -mx-5 border-b border-line bg-page px-5 lg:hidden" role="group" aria-label="Show">
        <div className="flex justify-between gap-1">
          {all.map((g) => (
            <button key={g.status} type="button" aria-pressed={g === here} onClick={() => show(g.status)}
              className="head flex h-14 items-baseline gap-1.5 whitespace-nowrap border-b-[3px] border-transparent pt-4 text-[clamp(1.0625rem,4.9vw,1.25rem)] text-soft aria-pressed:border-ink aria-pressed:text-ink">
              {g.name}<span className="font-sans text-[.8em] font-normal tracking-normal text-soft">{g.tiles.length}</span>
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className="mt-4 font-semibold text-fault">{error}</p>}
      {gone && <p role="status" className="mt-4 font-semibold text-mat">{gone}</p>}
      <div className="hidden lg:block">{tools(all.some((g) => g.status !== "idea"))}</div>
      {all.map((g) => (
        <section key={g.status} aria-labelledby={g.status} className={`lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-x-10 lg:border-t lg:border-line lg:pb-16 lg:pt-7 ${g === here ? "" : "max-lg:hidden"}`}>
          <div className="self-start max-lg:flex max-lg:min-h-14 max-lg:items-center max-lg:justify-between lg:sticky lg:top-7">
            <h2 id={g.status} className="max-lg:sr-only lg:!text-[1.75rem] lg:!leading-tight">{g.name}</h2>
            <p className="small lg:mt-1">{hint[g.status]}</p>
            {g.status === "idea" && <Link href="/projects/new?as=idea" className="act lg:mt-1">New idea</Link>}
            {g.status === "done" && <Link href={`/year/${year}`} className="act lg:mt-1">My year</Link>}
          </div>
          {asList ? <ul className="rows">{g.tiles.map((t) => <Row key={t.id} tile={t} picking={picking} />)}</ul>
            : g.status === "idea" ? <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">{g.tiles.map((t) => <Idea key={t.id} tile={t} picking={picking} />)}</ul>
              : <Blocks group={g} sizing={sizing} setSize={setSize} picking={picking} />}
        </section>
      ))}
      <div className="mt-6 border-t border-line pt-1 lg:hidden">{tools(here.status !== "idea")}</div>
      {picked && (
        <div className="bar !z-20" role="group" aria-label="Selected projects">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <button type="button" className="btn" onClick={() => setPicked(null)}>Cancel</button>
            <p className="flex-1 text-center font-semibold" role="status">{doomed.length ? `${doomed.length} selected` : "Tap a project"}</p>
            <button type="button" className="btn enabled:!border-fault enabled:!bg-fault enabled:!text-on" disabled={!doomed.length} onClick={() => setAsking(true)}>Delete</button>
          </div>
        </div>
      )}
      {asking && <DeleteSheet projects={doomed} action={deleteProjects.bind(null, doomed.map((d) => d.id))} onClose={() => setAsking(false)}
        onDone={() => { setGone(doomed.length === 1 ? `${doomed[0].title} is deleted.` : `${doomed.length} projects are deleted.`); setAsking(false); setPicked(null); }} />}
    </>
  );
}

/** While selecting, this covers a project so a tap picks it instead of opening it. */
function Pick({ tile: t, picking, className }: { tile: Tile; picking: Picking; className: string }) {
  if (!picking) return null;
  const on = picking.ids.includes(t.id);
  if (!t.mine) return <span className={`absolute inset-0 flex items-end bg-page/75 p-3 ${className}`}><span className="rounded-small bg-page px-2 py-1 text-base font-semibold leading-tight">Only its owner can delete this</span></span>;
  return (
    <button type="button" aria-pressed={on} aria-label={`Select ${t.title}`} onClick={() => picking.flip(t.id)}
      className={`absolute inset-0 p-2.5 ${className} ${on ? "bg-mat/15 shadow-[inset_0_0_0_3px_var(--color-mat)]" : ""}`}>
      <span className="absolute left-2.5 top-2.5 rounded-small bg-page"><Tick done={on} /></span>
    </button>
  );
}

function Blocks({ group, sizing, setSize, picking }: { group: Group; sizing: boolean; setSize: (id: string, size: Size) => void; picking: Picking }) {
  return (
    <ul className="blocks">
      {group.tiles.map((t) => (
        <li key={t.id} className={`block block-${t.size} relative`}>
          <Link href={`/projects/${t.id}`} inert={!!picking} className="relative"><Photo tile={t} /><Words tile={t} /><Wait /></Link>
          <Pick tile={t} picking={picking} className="rounded-box" />
          {sizing && (
            <div role="group" aria-label={`Size of ${t.title}`} className="absolute left-2 top-2 flex rounded-button bg-raise p-1 shadow-[0_2px_10px_rgb(0_0_0/.25)]">
              {([["S", "Small"], ["M", "Medium"], ["L", "Large"]] as const).map(([size, name]) => (
                <button key={size} type="button" aria-label={name} aria-pressed={t.size === size} onClick={() => setSize(t.id, size)}
                  className="size-12 rounded-[9px] text-center font-bold aria-pressed:bg-mat aria-pressed:text-on max-lg:w-11">{size}</button>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Photo({ tile: t }: { tile: Sized }) {
  const wide = t.size === "L" ? "(min-width: 64rem) 560px, 100vw" : "(min-width: 64rem) 270px, 50vw";
  if (!t.photo) return <span className={`planned small flex items-center justify-center p-2 text-center ${t.size === "L" ? "aspect-[4/3]" : ""}`}>No photo yet</span>;
  return (
    <ViewTransition name={`photo-${t.id}`} share="photo-move" default="none">
      <img {...photoSizes(t.photo)} sizes={wide} alt="" loading={t.size === "L" ? "eager" : "lazy"} fetchPriority={t.size === "L" ? "high" : "auto"} className="photo" />
    </ViewTransition>
  );
}

function Words({ tile: t }: { tile: Sized }) {
  const when = t.status === "done" ? showMonth(t.last) : t.status === "paused" ? <>Since {showMonth(t.last)}</> : <Ago day={t.last} />;
  return (
    <span className={"words block min-w-0"}>
      <span className={`name head break-words ${t.size === "L" ? "block text-[1.125rem] lg:text-[1.5rem]" : t.size === "M" ? "block text-[1.125rem] lg:text-[1.25rem]" : "line-clamp-2 text-[1.0625rem]"}`}>{t.title}</span>
      {t.size !== "S" && t.next_step && t.status !== "done" && <span className="mt-1 line-clamp-3 leading-snug"><span className="font-semibold text-mat">Next</span> {t.next_step}</span>}
      <span className="small mt-0.5 block">{when}{t.news.length > 0 && <>. <NewCount project={t.id} times={t.news} /></>}</span>
      {t.with.length > 0 && <span className="small block truncate">With {t.with.join(", ")}</span>}
    </span>
  );
}

function Idea({ tile: t, picking }: { tile: Tile; picking: Picking }) {
  return (
    <li className="relative">
      <Link href={`/projects/${t.id}`} inert={!!picking} className="planned relative block h-full min-h-32 overflow-clip !rounded-box p-4 hover:border-ink active:opacity-70">
        <span className={`head block break-words text-[1.1875rem] ${picking ? "pt-7" : ""}`}>{t.title}</span><span className="small mt-1.5 line-clamp-3">{t.summary}</span><Wait />
      </Link>
      <Pick tile={t} picking={picking} className="rounded-box" />
    </li>
  );
}

function Row({ tile: t, picking }: { tile: Tile; picking: Picking }) {
  return (
    <li className="relative !px-0">
      <Link href={`/projects/${t.id}`} inert={!!picking} className="relative flex items-center gap-4 px-3 py-3 leading-snug hover:bg-mat-wash active:opacity-75">
        {t.photo ? <img src={photoUrl(smallPath(t.photo))} alt="" loading="lazy" className="photo thumb !w-18 flex-none" /> : <span className="planned thumb h-13.5 w-18 flex-none" aria-hidden="true" />}
        <span className="min-w-0 flex-1"><span className="block truncate font-bold">{t.title}</span><span className="small block truncate">{t.status === "building" || t.status === "paused" ? (t.next_step ? `Next: ${t.next_step}` : "No next step") : t.summary}</span></span>
        <span className="small flex-none max-sm:hidden"><Ago day={t.last} /></span><Wait />
      </Link>
      <Pick tile={t} picking={picking} className="" />
    </li>
  );
}
