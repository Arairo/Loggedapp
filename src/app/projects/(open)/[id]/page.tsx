import type { Metadata } from "next";
import Link from "next/link";
import { Dock } from "@/components/header";
import { Icon, Tick } from "@/components/icons";
import { HowItWent } from "@/components/finish";
import { Log } from "@/components/log";
import { NextStep, SavedSheet } from "@/components/next-step";
import { PartRow } from "@/components/part-row";
import { ChangeCover } from "@/components/change-cover";
import { Cover, Facts, ProjectBar, ProjectHead } from "@/components/project-top";
import { StartButton } from "@/components/status-button";
import { Wait } from "@/components/wait";
import { canAddVideos, getProject } from "@/lib/data";
import { must, serverClient } from "@/lib/supabase/server";
import type { LogEntry, Part, Step } from "@/lib/types";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; joined?: string; past?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getProject((await params).id)).project.title };
}

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const loaded = await getProject(id);
  const { project: p, team, entries, media, cover, created, first } = loaded;
  const db = await serverClient();
  const [steps, parts] = (await Promise.all([
    db.from("steps").select("*").eq("project_id", id).order("created_at").then(must),
    db.from("parts").select("*").eq("project_id", id).order("created_at").then(must),
  ])) as [Step[], Part[]];
  const log: LogEntry[] = entries.map((e) => ({ ...e, photos: media.filter((m) => m.entry_id === e.id) }));
  // An Only me photo never becomes the cover, because nobody else could see it.
  const choices = log.filter((e) => !e.is_private).flatMap((e) => e.photos);
  const changeCover = <ChangeCover project={id} photos={choices} cover={p.cover_media_id} />;
  const waiting = steps.filter((s) => !s.done).map((s) => s.name);
  const saved = ((await searchParams).saved ?? "").split(",").filter((x) => entries.some((e) => e.id === x));
  const list = <Log project={id} entries={log} cover={p.cover_media_id} started={p.status !== "idea" && created <= first ? created : null} team={team} videos={await canAddVideos()} />;

  // When a teammate has the next step, don't ask you whether it's finished.
  const doing = steps.find((s) => !s.done && s.name === p.next_step && s.claimed_by)?.claimed_by;
  const doer = doing && doing !== team.me ? team.people.find((x) => x.user_id === doing)?.name || "A teammate" : "";
  const welcome = (await searchParams).joined === "1" && !team.mine && <p role="status" className="mb-5 rounded-photo bg-mat-wash px-4 py-3 leading-snug"><b>You&rsquo;re in.</b> Add your first photo or note whenever you like.</p>;

  const addPast = <Link href={`/add/past?project=${id}`} className="act relative">Add past days<Wait /></Link>;

  if (p.status === "idea") {
    return (
      <>
        <ProjectBar loaded={loaded} />
        <main className="page pb-32">
          <div className="max-w-xl">
            {welcome}
            <ProjectHead loaded={loaded} tab={null} />
            <div className="mt-4">
              {cover ? <div className="relative"><Cover loaded={loaded} />{changeCover}</div> : (
                <Link href={`/add?project=${id}&sketch=1`} className="planned flex aspect-[4/3] flex-col items-center justify-center gap-2.5 text-center text-soft hover:border-ink">
                  <Icon name="pictures" size={30} /><span>Add a sketch or a photo<br />of something like it</span>
                </Link>
              )}
            </div>
            <h2 className="mt-7">What it should do</h2>
            <p className="mt-2 whitespace-pre-wrap break-words">{p.summary || <span className="text-soft">Nothing written yet.</span>}</p>
            <Link href={`/projects/${id}/plan`} className="act">{p.summary ? "Open the plan" : "Write the plan"}</Link>
            {log.length > 0 && <div className="mt-6">{list}<Link href={`/add?project=${id}&sketch=1`} className="act">Add another sketch</Link></div>}
            <div className="mt-6"><StartButton project={id} /></div>
          </div>
        </main>
        <Dock project={id} sketch />
      </>
    );
  }

  return (
    <>
      {/* On a phone: photo, then everything else. On a laptop: photo, steps and parts on the left, the rest on the right. */}
      <main className={`relative pb-32 lg:grid lg:max-w-[104rem] lg:grid-cols-2 lg:pb-16 ${cover ? "" : "max-lg:pt-14"}`}>
        <div>
          {cover ? <div className="relative"><Cover loaded={loaded} edge />{changeCover}</div> : (
            <div className="px-5 lg:px-10 lg:pt-7">
              {log.length > 0 || p.status === "done" ? changeCover : <Link href={`/add?project=${id}`} className="planned relative flex h-56 flex-col items-center justify-center gap-2.5 text-soft hover:border-ink"><Icon name="camera" size={30} />Your first photo goes here<Wait /></Link>}
            </div>
          )}
          <aside className="hidden content-start gap-8 px-10 pt-8 lg:grid">
            <section>
              <div className="flex min-h-12 items-center justify-between"><h2>Steps</h2>{steps.length > 0 && <span className="small">{steps.filter((s) => s.done).length} of {steps.length} built</span>}</div>
              {steps.length > 0 && <ul className="rows">{steps.slice(0, 7).map((s) => <li key={s.id} className="flex gap-3.5 py-3 leading-snug"><Tick done={s.done} />{s.name}</li>)}</ul>}
              <Link href={`/projects/${id}/plan`} className="act">{steps.length ? "See the whole plan" : "Write the plan"}</Link>
            </section>
            <section>
              <div className="flex min-h-12 items-center"><h2>Parts</h2></div>
              {parts.length > 0 && <ul className="rows">{parts.slice(0, 5).map((x) => <li key={x.id} className="py-3"><PartRow part={x} /></li>)}</ul>}
              <Link href={`/projects/${id}/parts`} className="act">{parts.length ? "See all parts and links" : "Add parts and links"}</Link>
            </section>
          </aside>
        </div>
        <div className="min-w-0 px-5 lg:px-10">
          <ProjectBar loaded={loaded} className={cover ? "over-photo" : "max-lg:absolute max-lg:inset-x-5 max-lg:top-0"} />
          <div className="max-lg:mt-5">
            <ProjectHead loaded={loaded} tab="Log" facts={log.length > 0 && <Facts loaded={loaded} log={log} parts={parts.length} />} />
          </div>
          <div className="mt-6">
            {welcome}
            {p.status === "done" && p.result !== undefined && <HowItWent project={id} result={p.result} lesson={p.lesson ?? ""} />}
            {p.status !== "done" && <NextStep key={p.next_step} project={id} next={p.next_step} doer={doer} waiting={waiting.filter((w) => w !== p.next_step)} first={!log.length && !steps.length} />}
            <div className="grid grid-cols-[1rem_minmax(0,1fr)] gap-4 pb-4">
              <span className="relative" aria-hidden="true"><span className="absolute -bottom-4 left-[7px] top-0 border-l-2 border-dashed border-dash" /></span>
              <div>
                {log.length > 0 && <Link href={`/add?project=${id}`} className="btn btn-main relative w-full overflow-hidden lg:!hidden">Add to log<Wait /></Link>}
                {addPast}
              </div>
            </div>
            {list}
          </div>
        </div>
      </main>
      <Dock project={id} />
      {saved.length > 0 && <SavedSheet project={id} entries={saved} next={p.next_step} waiting={waiting} ask={p.status !== "done" && !doer} past={(await searchParams).past === "1"} />}
    </>
  );
}
