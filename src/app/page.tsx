import Link from "next/link";
import { Ago } from "@/components/ago";
import { BottomLink, Header } from "@/components/header";
import { Tick } from "@/components/icons";
import { all, span } from "@/lib/data";
import { dayOf, showMonth } from "@/lib/dates";
import { photoSizes } from "@/lib/paths";
import { must, serverClient } from "@/lib/supabase/server";
import type { Entry, Media, Project, Status } from "@/lib/types";

type Tile = Pick<Project, "id" | "title" | "summary" | "status" | "next_step"> & { photo: string | null; first: string; last: string };

export default async function Home() {
  const db = await serverClient();
  const [projects, entries] = await Promise.all([
    db.from("projects").select("id,title,summary,status,next_step,cover_media_id,created_at").order("updated_at", { ascending: false }).then(must) as Promise<Project[]>,
    all<Pick<Entry, "project_id" | "happened_on">>(db, "entries", "project_id,happened_on"),
  ]);
  if (!projects.length) return <FirstTime />;

  const covers = projects.flatMap((p) => p.cover_media_id ?? []);
  const media = covers.length ? (must(await db.from("media").select("id,path").in("id", covers)) as Pick<Media, "id" | "path">[]) : [];
  const path = new Map(media.map((m) => [m.id, m.path]));
  const tiles: Tile[] = projects.map((p) => ({ ...p, ...span(p, entries), photo: path.get(p.cover_media_id ?? "") ?? null }));
  const group = (status: Status) => tiles.filter((t) => t.status === status);
  const [building, paused, ideas] = [group("building"), group("paused"), group("idea")];
  const done = group("done").sort((a, b) => b.last.localeCompare(a.last));

  return (
    <>
      <Header />
      <main className="page pb-36 lg:pb-16">
        <h1 className="sr-only">Your projects</h1>
        {building.length > 0 && (
          <Group name="Building" first>
            {/* The two you touched last are big. Any others stay small, so a long list is still quick to scan. */}
            <ul className="grid gap-x-6 gap-y-8 md:grid-cols-2">{building.slice(0, 2).map((t) => <Big key={t.id} tile={t} />)}</ul>
            {building.length > 2 && <ul className="mt-9 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-6">{building.slice(2).map((t) => <Small key={t.id} tile={t}>{t.next_step ? `Next: ${t.next_step}` : <Ago day={t.last} />}</Small>)}</ul>}
          </Group>
        )}
        <div className="grid gap-x-6 md:grid-cols-2">
          {paused.length > 0 && (
            <Group name="Paused">
              <ul className="grid gap-4">
                {paused.map((t) => (
                  <li key={t.id}>
                    <Link href={`/projects/${t.id}`} className="flex gap-3.5 active:opacity-70">
                      <span className="w-33 flex-none"><Cover tile={t} sizes="132px" /></span>
                      <span className="leading-snug"><span className="block font-bold">{t.title}</span><span className="small line-clamp-3">Since {showMonth(t.last)}.{t.next_step && ` Next: ${t.next_step}`}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Group>
          )}
          <Group name="Ideas" link={<Link href="/projects/new?as=idea" className="act">New idea</Link>}>
            {ideas.length ? (
              <ul className="grid grid-cols-2 gap-3">
                {ideas.map((t) => (
                  <li key={t.id}><Link href={`/projects/${t.id}`} className="planned block h-full min-h-23 p-3.5 hover:border-ink active:opacity-70"><span className="block font-bold leading-tight">{t.title}</span><span className="small mt-1 line-clamp-3">{t.summary}</span></Link></li>
                ))}
              </ul>
            ) : <p className="planned small p-3.5">Ideas you haven&rsquo;t started yet wait here.</p>}
          </Group>
        </div>
        {done.length > 0 && (
          <Group name="Done" link={<Link href={`/year/${dayOf(new Date()).slice(0, 4)}`} className="act">My year</Link>}>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-6">{done.map((t) => <Small key={t.id} tile={t}>{showMonth(t.last)}</Small>)}</ul>
          </Group>
        )}
      </main>
      <BottomLink href="/add">Add to log</BottomLink>
    </>
  );
}

function Group({ name, link, first, children }: { name: string; first?: boolean; link?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={first ? "" : "mt-8"} aria-labelledby={name}>
      <div className="mb-1.5 flex min-h-12 items-center justify-between"><h2 id={name}>{name}</h2>{link}</div>
      {children}
    </section>
  );
}

function Cover({ tile: t, sizes, className = "" }: { tile: Tile; sizes: string; className?: string }) {
  return t.photo
    ? <img {...photoSizes(t.photo)} sizes={sizes} alt="" loading="lazy" className={`photo ${className}`} />
    : <span className={`planned small flex aspect-[4/3] items-center justify-center p-2 text-center ${className}`}>No photo yet</span>;
}

function Big({ tile: t }: { tile: Tile }) {
  return (
    <li>
      <Link href={`/projects/${t.id}`} className="block active:opacity-80">
        <Cover tile={t} sizes="(min-width: 48rem) 560px, 100vw" className={t.photo ? "max-md:-mx-5 max-md:w-screen max-md:max-w-none max-md:rounded-none" : ""} />
        <span className="mt-3.5 flex items-baseline justify-between gap-3">
          <span className="min-w-0 break-words text-[2.125rem] font-extrabold leading-[1.1] tracking-tight">{t.title}</span>
          <span className="small flex-none"><Ago day={t.last} /></span>
        </span>
        {t.next_step && <span className="mt-2 flex gap-2.5 leading-snug"><Tick done={false} /><span><b>Next:</b> {t.next_step}</span></span>}
      </Link>
    </li>
  );
}

function Small({ tile: t, children }: { tile: Tile; children: React.ReactNode }) {
  return (
    <li>
      <Link href={`/projects/${t.id}`} className="block active:opacity-80">
        <Cover tile={t} sizes="(min-width: 48rem) 270px, 50vw" />
        <span className="mt-2 block break-words font-bold leading-tight">{t.title}</span>
        <span className="small mt-0.5 line-clamp-2">{children}</span>
      </Link>
    </li>
  );
}

function FirstTime() {
  return (
    <>
      <Header bare />
      <main className="mx-auto max-w-lg px-5 pb-16 pt-4">
        <p className="planned flex aspect-[4/3] items-center justify-center p-8 text-center text-soft">Your first project goes here. It turns solid once you start building.</p>
        <form action="/projects/new" className="mt-8">
          <h1 className="text-[2rem] text-nowrap"><label htmlFor="title">What are you building?</label></h1>
          <input id="title" name="title" className="field mt-4" maxLength={120} required placeholder="Garden rover" autoComplete="off" />
          <button className="btn btn-main btn-big mt-3.5">Start this project</button>
        </form>
        <section className="mt-7 border-t border-line pt-5">
          <h2 className="!text-lg">Already finished something?</h2>
          <p className="text-soft">Pick its photos and Logged sorts them into a log by date.</p>
          <Link href="/projects/new?as=done" className="act">Add a finished project</Link>
        </section>
      </main>
    </>
  );
}
