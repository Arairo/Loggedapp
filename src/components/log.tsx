"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteEntry, keepPrivate, saveEntry, useAsCover, type Result } from "@/app/projects/actions";
import { showDay, toDay } from "@/lib/dates";
import { smallPath } from "@/lib/paths";
import type { ReadyPhoto } from "@/lib/photos";
import { browserClient } from "@/lib/supabase/browser";
import type { LogEntry } from "@/lib/types";
import { ConfirmButton } from "./confirm-button";

const LIMIT = 15;

export function Log({ project, entries, cover }: { project: string; entries: LogEntry[]; cover: string | null }) {
  const [fixing, setFixing] = useState<LogEntry | null>(null);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const fixOf = new Map(entries.filter((e) => e.solves_id).map((e) => [e.solves_id, e]));
  return (
    <section className="mt-10" aria-labelledby="log">
      <h2 id="log" className="text-xl">Log</h2>
      <Composer project={project} fixing={fixing} stopFixing={() => setFixing(null)} />
      {!entries.length && <p className="mt-6 text-soft">Nothing here yet. Add the photos you already have, or write what you did today.</p>}
      <ol className="mt-8 grid gap-10">
        {entries.map((e) => (
          <EntryRow key={e.id} project={project} entry={e} cover={cover}
            solves={byId.get(e.solves_id ?? "")} fix={fixOf.get(e.id)}
            onFix={() => { setFixing(e); document.getElementById("composer")?.scrollIntoView({ block: "center" }); }} />
        ))}
      </ol>
    </section>
  );
}

function Composer({ project, fixing, stopFixing }: { project: string; fixing: LogEntry | null; stopFixing: () => void }) {
  const router = useRouter();
  const draftKey = `logged-draft-${project}`;
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<ReadyPhoto[]>([]);
  const [day, setDay] = useState("");
  const [dayTouched, setDayTouched] = useState(false);
  const [split, setSplit] = useState(true);
  const [problem, setProblem] = useState(false);
  const [state, setState] = useState<"" | "reading" | "saving">("");
  const [error, setError] = useState("");
  const uploaded = useRef(new Set<string>());
  const note = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDay(toDay(new Date()));
    try { setBody(localStorage.getItem(draftKey) ?? ""); } catch { /* storage is off */ }
  }, [draftKey]);
  useEffect(() => { if (fixing) { setProblem(false); note.current?.focus({ preventScroll: true }); } }, [fixing]);

  const write = (value: string) => {
    setBody(value);
    try { localStorage.setItem(draftKey, value); } catch { /* storage is off */ }
  };

  const days = [...new Set(photos.map((p) => p.day).filter((d) => d !== null))].sort();
  const canSplit = days.length > 1 && !fixing && !problem;

  async function pick(files: File[]) {
    const images = files.filter((f) => f.type.startsWith("image/"));
    const room = LIMIT - photos.length;
    if (!images.length) return;
    setError(images.length > room ? `Up to ${LIMIT} photos at a time. The rest were left out.` : "");
    setState("reading");
    const { preparePhoto } = await import("@/lib/photos");
    const ready: ReadyPhoto[] = [];
    let unread = 0;
    for (const file of images.slice(0, room)) {
      try { ready.push(await preparePhoto(file)); } catch { unread++; }
    }
    const all = [...photos, ...ready].sort((a, b) => (a.day ?? "9999").localeCompare(b.day ?? "9999"));
    setPhotos(all);
    if (!dayTouched && all[0]?.day) setDay(all[0].day);
    if (unread) setError(`${unread} ${unread === 1 ? "photo" : "photos"} couldn't be opened. Use JPEG, PNG or WebP.`);
    setState("");
  }

  async function save() {
    if (!body.trim() && !photos.length) return setError("Add a photo or a note first.");
    setState("saving");
    setError("");
    const db = browserClient();
    const fail = (why: string) => { setState(""); setError(`Not saved yet. ${why} Your note and photos are still here, so you can try again.`); };
    let left = photos;
    try {
      for (const p of photos) {
        const path = `${project}/${p.id}.jpg`;
        for (const [to, blob] of [[path, p.big], [smallPath(path), p.small]] as const) {
          if (uploaded.current.has(to)) continue;
          const { error } = await db.storage.from("project-photos").upload(to, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
          if (error) return fail("A photo didn't upload.");
          uploaded.current.add(to);
        }
      }
      const groups = canSplit && split
        ? [...days, null].map((d) => ({ day: d ?? day, photos: photos.filter((p) => p.day === d) })).filter((g) => g.photos.length)
        : [{ day, photos }];
      for (const [i, g] of groups.entries()) {
        const { error } = await db.rpc("add_entry", {
          p_project: project, p_body: i === 0 ? body : "", p_happened_on: g.day,
          p_kind: fixing ? "fix" : problem ? "problem" : "update", p_solves: fixing?.id ?? null,
          p_photos: g.photos.map((p) => ({ path: `${project}/${p.id}.jpg`, width: p.width, height: p.height })),
        });
        if (error) return fail(error.message + ".");
        // Forget what is saved, so trying again never adds it twice.
        left = left.filter((p) => !g.photos.includes(p));
        setPhotos(left);
        if (i === 0) write("");
      }
    } catch {
      return fail("Check your connection.");
    }
    for (const p of photos) URL.revokeObjectURL(p.preview);
    setProblem(false); setDayTouched(false); setDay(toDay(new Date())); setState("");
    stopFixing();
    router.refresh();
  }

  return (
    <form id="composer" className="mt-3 grid gap-3 rounded-md border border-line p-4"
      onSubmit={(e) => { e.preventDefault(); void save(); }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); void pick([...e.dataTransfer.files]); }}>
      {fixing && (
        <div className="flex items-start justify-between gap-3">
          <p><span className="font-semibold">Fixing:</span> {fixing.body || "a problem with no note"}</p>
          <button type="button" className="quiet" onClick={stopFixing}>Cancel</button>
        </div>
      )}
      <textarea ref={note} className="field" rows={3} maxLength={5000} value={body} onChange={(e) => write(e.target.value)}
        aria-label={fixing ? "How did you fix it?" : "What did you do?"} placeholder={fixing ? "How did you fix it?" : problem ? "What went wrong?" : "What did you do?"} />
      {photos.length > 0 && (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {photos.map((p) => (
            <li key={p.id} className="text-sm">
              <img src={p.preview} alt="" className="aspect-square w-full rounded object-cover" />
              <span className="block text-soft">{p.day ? showDay(p.day) : "No date"}</span>
              <button type="button" className="underline underline-offset-2" disabled={state !== ""} onClick={() => setPhotos(photos.filter((x) => x !== p))}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      {canSplit && (
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1 size-4 accent-mat" checked={split} onChange={(e) => setSplit(e.target.checked)} />
          <span>These photos are from {days.length} days. Make one entry per day{body.trim() && split ? " and put the note on the first one" : ""}.</span>
        </label>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <input ref={picker} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" accept="image/jpeg,image/png,image/webp" multiple
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void pick(files); }} />
        <button type="button" className="btn" disabled={state !== "" || photos.length >= LIMIT} onClick={() => picker.current?.click()}>
          {state === "reading" ? "Reading photos" : "Add photos"}
        </button>
        {!fixing && (
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="size-4 accent-fault" checked={problem} onChange={(e) => setProblem(e.target.checked)} />
            Something went wrong
          </label>
        )}
        {!(canSplit && split) && (
          <label className="flex items-center gap-2">
            Date
            <input type="date" className="field !w-auto" required value={day} onChange={(e) => { setDay(e.target.value); setDayTouched(true); }} />
          </label>
        )}
        <button className="btn btn-main sm:ml-auto" disabled={state !== ""}>{state === "saving" ? "Saving" : "Save to log"}</button>
      </div>
      {error && <p role="alert" className="font-medium text-fault">{error}</p>}
    </form>
  );
}

function EntryRow({ project, entry: e, solves, fix, cover, onFix }: {
  project: string; entry: LogEntry; solves?: LogEntry; fix?: LogEntry; cover: string | null; onFix: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(e.body);
  const [day, setDay] = useState(e.happened_on);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  const run = (work: () => Promise<Result>, after?: () => void) => start(async () => {
    const problem = await work();
    setError(problem);
    if (!problem) after?.();
  });
  // Written up more than two days after it happened.
  const late = Date.parse(e.created_at) - Date.parse(e.happened_on) > 3 * 86400_000;

  return (
    <li id={`entry-${e.id}`} className="scroll-mt-6 border-t border-line pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="font-semibold">
          {showDay(e.happened_on)}
          {late && <span className="font-normal text-soft">, added {showDay(e.created_at.slice(0, 10))}</span>}
        </p>
        {e.is_private && <p className="text-soft">Private, never shared</p>}
      </div>
      {e.kind === "problem" && <p className={`font-semibold ${fix ? "text-mat" : "text-fault"}`}>{fix ? <>Problem, <a className="underline underline-offset-2" href={`#entry-${fix.id}`}>fixed</a></> : "Problem, not fixed yet"}</p>}
      {e.kind === "fix" && <p className="font-semibold text-mat">Fix{solves && <> for <a className="underline underline-offset-2" href={`#entry-${solves.id}`}>{solves.body || "a problem"}</a></>}</p>}

      {editing ? (
        <form className="mt-2 grid gap-2" action={() => run(() => saveEntry(project, e.id, body, day), () => setEditing(false))}>
          <textarea className="field" rows={4} maxLength={5000} aria-label="Note" value={body} onChange={(x) => setBody(x.target.value)} autoFocus />
          <input type="date" className="field !w-auto justify-self-start" aria-label="Date" required value={day} onChange={(x) => setDay(x.target.value)} />
          <div className="flex gap-2">
            <button className="btn btn-main" disabled={busy}>{busy ? "Saving" : "Save"}</button>
            <button type="button" className="btn" onClick={() => { setEditing(false); setBody(e.body); setDay(e.happened_on); setError(null); }}>Cancel</button>
          </div>
        </form>
      ) : e.body && <p className="mt-1 max-w-[70ch] whitespace-pre-wrap break-words text-lg">{e.body}</p>}

      {e.photos.length > 0 && (
        <ul className={`mt-3 grid gap-3 ${e.photos.length === 1 ? "max-w-xl" : "grid-cols-2 sm:grid-cols-3"}`}>
          {e.photos.map((p, i) => (
            <li key={p.id}>
              <a href={p.url} target="_blank" rel="noreferrer">
                <img src={e.photos.length === 1 ? p.url : p.small} width={p.width} height={p.height} loading="lazy"
                  alt={`Photo ${i + 1} from ${showDay(e.happened_on)}`} className={`w-full rounded-md bg-mat-wash ${e.photos.length === 1 ? "h-auto" : "aspect-[4/3] object-cover"}`} />
              </a>
              {editing && (p.id === cover ? <p className="text-sm text-soft">Cover photo</p>
                : <button type="button" className="quiet text-sm" disabled={busy} onClick={() => run(() => useAsCover(project, p.id))}>Use as cover</button>)}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        {e.kind === "problem" && !fix && <button className="btn" onClick={onFix}>Solved it</button>}
        {!editing && <button className="quiet" onClick={() => setEditing(true)}>Edit<span className="sr-only"> entry from {showDay(e.happened_on)}</span></button>}
        <button className="quiet" disabled={busy} onClick={() => run(() => keepPrivate(project, e.id, !e.is_private))}>{e.is_private ? "Allow sharing" : "Keep private"}</button>
        {editing && <ConfirmButton label="Delete entry" question="Delete this entry and its photos?" action={() => deleteEntry(project, e.id)} />}
      </div>
      {error && <p role="alert" className="mt-1 font-medium text-fault">{error}</p>}
    </li>
  );
}
