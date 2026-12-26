"use client";
import Link from "next/link";
import { useState } from "react";
import { addPhotos, deleteEntry, removePhoto, replacePhoto, saveEntry, useAsCover } from "@/app/projects/actions";
import { showLong, toDay } from "@/lib/dates";
import { photoSizes, photoUrl } from "@/lib/paths";
import type { LogEntry, Team } from "@/lib/types";
import { Ago } from "./ago";
import { Clip, PlayBadge } from "./clip";
import { ConfirmButton } from "./confirm-button";
import { Icon } from "./icons";
import { useLastSeen } from "./seen";
import { PickPhoto } from "./pick-photo";
import { Reasons } from "./reasons";
import { Problem, Saved, saveLabel, told, useSave } from "./saved";
import { Sheet } from "./sheet";

export function Log({ project, entries, cover, started, team, videos }: { project: string; entries: LogEntry[]; cover: string | null; started: string | null; team: Team; videos: boolean }) {
  const isNew = useLastSeen(project);
  const together = team.people.length > 1 || entries.some((e) => !e.author_id); // names only show once there is more than one person
  const nameOf = (id: string | null) => id === team.me ? "You" : team.people.find((p) => p.user_id === id)?.name || (id ? "A teammate" : "Former teammate");
  const [open, setOpen] = useState<string | null>(null);
  const fixOf = new Map(entries.filter((e) => e.solves_id).map((e) => [e.solves_id, e]));
  const byId = new Map(entries.map((e) => [e.id, e]));
  const editing = entries.find((e) => e.id === open);
  return (
    <>
      <ol>
        {entries.map((e, i) => {
          const fix = fixOf.get(e.id);
          const solves = byId.get(e.solves_id ?? "");
          return (
            <Point key={e.id} id={`entry-${e.id}`} last={!started && i === entries.length - 1} color={e.kind === "problem" ? "bg-fault" : e.kind === "fix" ? "bg-mat" : "bg-ink"}>
              <div className="flex min-h-7 items-center gap-2 text-base text-soft">
                <span>{together && <b className="font-semibold text-ink">{nameOf(e.author_id)}, </b>}<Ago day={e.happened_on} long /></span>
                {e.author_id !== team.me && isNew(e.created_at) && <b className="rounded-small bg-mark px-1.5 text-[.9375rem] text-ink">New</b>}
                {e.kind === "problem" && <b className="text-fault">Went wrong</b>}
                {e.kind === "fix" && <b className="text-mat">Fixed</b>}
                {e.kind === "choice" && <b className="text-ink">Made a choice</b>}
                <Saved at={`entry-${e.id}`} />
                {e.is_private && <span className="ml-auto flex items-center gap-1"><Icon name="lock" size={17} />Only me</span>}
                {(e.author_id === team.me || team.mine) && <button className={`icon -my-3 -mr-3 text-soft ${e.is_private ? "" : "ml-auto"}`} aria-label={`Change entry from ${showLong(e.happened_on)}`} onClick={() => setOpen(e.id)}><Icon name="more" width={3} /></button>}
              </div>
              {solves && <p className="small mt-0.5">For: <a className="underline underline-offset-2" href={`#entry-${solves.id}`}>{solves.body || "a problem"}</a></p>}
              {e.body && <p className="mt-1 max-w-[65ch] whitespace-pre-wrap break-words">{e.body}</p>}
              <Reasons why={e.why} other={e.other} />
              {e.photos.length > 0 && (
                <ul className={`mt-2.5 grid gap-1.5 ${e.photos.length > 1 ? "grid-cols-2" : ""} ${e.photos.length > 4 ? "sm:grid-cols-3" : ""}`}>
                  {e.photos.map((p, n) => (
                    <li key={p.id}>{p.seconds ? <Clip src={photoUrl(p.path)} label={`Video from ${showLong(e.happened_on)}, ${p.seconds} seconds`} /> : <a href={photoUrl(p.path)} target="_blank" rel="noreferrer"><img {...photoSizes(p.path)} sizes={e.photos.length > 1 ? "(min-width: 64rem) 300px, 45vw" : "(min-width: 64rem) 600px, 90vw"} loading="lazy" alt={`Photo ${n + 1} from ${showLong(e.happened_on)}`} className="photo" /></a>}</li>
                  ))}
                </ul>
              )}
              {e.kind === "problem" && !fix && <Link href={`/add?project=${project}&fix=${e.id}`} className="btn mt-3">I fixed it</Link>}
            </Point>
          );
        })}
        {started && <Point last color="bg-ink"><p className="min-h-7 text-base text-soft"><Ago day={started} long /></p><p>Started.</p></Point>}
      </ol>
      {editing && <EntrySheet key={editing.id} project={project} entry={editing} cover={cover} own={editing.author_id === team.me} writer={nameOf(editing.author_id)} together={together} videos={videos} onClose={() => setOpen(null)} />}
    </>
  );
}

function Point({ id, last, color, children }: { id?: string; last: boolean; color: string; children: React.ReactNode }) {
  return (
    <li id={id} className="grid scroll-mt-4 grid-cols-[1rem_minmax(0,1fr)] gap-4">
      <span className="relative" aria-hidden="true">
        <span className={`absolute left-[7px] top-0 w-0.5 bg-ink ${last ? "h-3" : "bottom-0"}`} />
        <span className={`absolute left-px top-[7px] size-3.5 rounded-full ring-4 ring-page ${color}`} />
      </span>
      <div className="min-w-0 pb-8">{children}</div>
    </li>
  );
}

type SheetProps = { project: string; entry: LogEntry; cover: string | null; own: boolean; writer: string; together: boolean; videos: boolean; onClose: () => void };

/** First what you want to change, so each part can end its own way: words with Save, photos with Done. */
function EntrySheet(props: SheetProps) {
  const { project, entry: e, own, writer, videos, onClose } = props;
  const [part, setPart] = useState<"words" | "photos" | null>(null);
  if (part === "words") return <WordsSheet key="words" {...props} />;
  if (part === "photos") return <PhotosSheet key="photos" {...props} />;
  const pick = (name: string, hint: string, to: "words" | "photos") => (
    <button type="button" className="flex w-full items-center justify-between gap-4 py-3 leading-tight" onClick={() => setPart(to)}><span><span className="block font-bold">{name}</span><span className="small">{hint}</span></span><Icon name="down" size={20} className="-rotate-90 text-soft" /></button>
  );
  return (
    <Sheet key="which" title={own ? "Change entry" : `${writer}'s entry`} onClose={onClose}>
      {!own && <p className="mt-1 text-soft">Only the person who wrote it can change the words. As the owner you can use its photos as the cover, or delete it.</p>}
      {(own || e.photos.length > 0) && (
        <div className="rows mt-3">
          {own && pick("Words and date", "And who can see it", "words")}
          {pick(videos ? "Photos and videos" : "Photos", own ? "Add, replace or remove" : "Use one as the cover", "photos")}
        </div>
      )}
      <div className="mt-3"><ConfirmButton label="Delete entry" question="Delete this entry and its photos? This can't be undone." action={() => deleteEntry(project, e.id)} /></div>
    </Sheet>
  );
}

function WordsSheet({ project, entry: e, together, onClose }: SheetProps) {
  const [body, setBody] = useState(e.body);
  const [why, setWhy] = useState(e.why ?? "");
  const [other, setOther] = useState(e.other ?? "");
  const [day, setDay] = useState(e.happened_on);
  const [onlyMe, setOnlyMe] = useState(e.is_private);
  const save = useSave(`entry-${e.id}`);
  return (
    <Sheet title="Words and date" onClose={onClose}>
      <form className="mt-2 grid gap-4" onSubmit={(x) => { x.preventDefault(); save.run(() => saveEntry(project, e.id, body, day, onlyMe, e.kind === "choice" ? { why, other } : undefined), onClose); }}>
        {e.kind === "choice" ? (
          <>
            <label className="font-semibold">What did you choose?<textarea className="field mt-1.5 font-normal" rows={2} maxLength={5000} value={body} onChange={(x) => setBody(x.target.value)} /></label>
            <label className="font-semibold">Why?<textarea className="field mt-1.5 font-normal" rows={3} maxLength={2000} value={why} onChange={(x) => setWhy(x.target.value)} /></label>
            <label className="font-semibold">What else did you think about?<textarea className="field mt-1.5 font-normal" rows={2} maxLength={2000} value={other} onChange={(x) => setOther(x.target.value)} /></label>
          </>
        ) : <textarea className="field" rows={5} maxLength={5000} aria-label="What happened?" value={body} onChange={(x) => setBody(x.target.value)} />}
        <label className="flex items-center justify-between gap-4 font-semibold">Date<input type="date" className="field !min-h-12 !w-auto !py-2 font-normal" required max={toDay(new Date())} value={day} onChange={(x) => setDay(x.target.value)} /></label>
        <label className="flex min-h-12 items-center justify-between gap-4 leading-tight"><span><span className="block font-semibold">Only me</span><span className="small">{together ? "Hidden from your team and from the shared page" : "Never shows on a shared page"}</span></span><input type="checkbox" className="size-6 accent-mat" checked={onlyMe} onChange={(x) => setOnlyMe(x.target.checked)} /></label>
        <Problem save={save} />
        <button className="btn btn-main btn-big" disabled={save.busy}>{saveLabel(save)}</button>
      </form>
    </Sheet>
  );
}

function PhotosSheet({ project, entry: e, cover, own, videos, onClose }: SheetProps) {
  const save = useSave("photos");
  return (
    <Sheet title={videos ? "Photos and videos" : "Photos"} note={<Saved at="photos" />} onClose={onClose}>
      <p className="text-soft">Changes here save as you make them.{own && e.photos.length > 0 && " A photo you replace or remove is gone for good."}</p>
      {e.photos.length > 0 && (
        <ul className="rows mt-3">
          {e.photos.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3.5 py-2.5">
              <span className="relative w-24 flex-none"><img {...photoSizes(p.path)} sizes="96px" alt={`Photo ${i + 1}`} className="photo thumb" /><PlayBadge seconds={p.seconds} /></span>
              <div className="flex min-w-0 flex-1 flex-wrap gap-x-5">
                {p.id === cover ? <span className="small flex min-h-12 items-center">Cover photo</span> : !e.is_private && <button type="button" className="act" disabled={save.busy} onClick={() => save.run(() => useAsCover(project, p.id))}>Use as cover</button>}
                {own && <PickPhoto videos={videos} project={project} disabled={save.busy} onError={save.setError} className="act" save={([photo]) => told("photos", "Saved", () => replacePhoto(project, p.id, photo))()}>Replace<span className="sr-only"> photo {i + 1}</span></PickPhoto>}
                {own && <ConfirmButton label="Remove" question={`Remove this ${p.seconds ? "video" : "photo"}? This can't be undone.`} action={told("photos", "Removed", () => removePhoto(project, p.id))} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {own && e.photos.length < 15 && <PickPhoto many videos={videos} project={project} disabled={save.busy} onError={save.setError} className="btn mt-3 w-full" save={(photos) => told("photos", "Saved", () => addPhotos(project, e.id, photos))()}><Icon name="pictures" size={20} />{videos ? "Add photos or videos" : "Add photos"}</PickPhoto>}
      <Problem save={save} tap className="mt-3" />
      <div className="sheet-end mt-1"><button type="button" className="btn btn-main btn-big" onClick={onClose}>Done</button></div>
    </Sheet>
  );
}
