"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addEntry } from "@/app/projects/actions";
import { showLong } from "@/lib/dates";
import type { ReadyPhoto } from "@/lib/photos";
import { past, pastDay, sortIntoDays, type PastDay } from "@/lib/unsaved";
import { PlayBadge } from "./clip";
import { ConfirmButton } from "./confirm-button";
import { Icon } from "./icons";
import { Leaving } from "./leaving";
import { PickDay } from "./when";

const LIMIT = 60; // photos waiting at once, so an older phone doesn't run out of memory
const EACH = 15; // photos in one entry
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Several past days at once: pick the photos, they fall into days, and you add a line to the ones you remember. */
export function PastDays({ project, title, videos }: { project: string; title: string; videos: boolean }) {
  const router = useRouter();
  const [days, showDays] = useState<PastDay[]>([]);
  const [state, setState] = useState<"" | "reading" | "saving">("");
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [check, setCheck] = useState(false); // you pressed Save with a day missing
  const sent = useRef(new Set<string>());
  const saved = useRef<string[]>([]);
  const back = `/projects/${project}`;

  useEffect(() => { const kept = past.read(project); sent.current = kept.sent; showDays(kept.days); }, [project]);
  const setDays = (next: PastDay[]) => { showDays(next); past.write(project, next, sent.current); };
  const change = (key: string, to: Partial<PastDay>) => setDays(days.map((d) => (d.key === key ? { ...d, ...to } : d)));

  const ready = days.filter((d) => d.photos.length || d.note.trim());
  const undated = ready.filter((d) => !d.day);
  const photos = ready.flatMap((d) => d.photos);

  async function pick(files: File[]) {
    const usable = files.filter((f) => f.type.startsWith("image/") || (videos && f.type.startsWith("video/")));
    if (!usable.length) return;
    const room = LIMIT - photos.length, taken = usable.slice(0, room);
    setState("reading"); setError(usable.length > room ? `Up to ${LIMIT} photos at a time. Save these, then add the rest.` : "");
    const { prepareFile, cantOpen } = await import("@/lib/photos");
    const got: ReadyPhoto[] = [], unread: string[] = [];
    for (const [i, f] of taken.entries()) {
      setStep(`Getting photo ${i + 1} of ${taken.length} ready`);
      try { got.push(await prepareFile(f, (part) => setStep(`Making a video smaller, ${Math.round(part * 100)}%. Keep this page open.`))); } catch { unread.push(cantOpen(f)); }
    }
    setDays(sortIntoDays(days, got));
    if (unread.length) setError([...(unread.length > 1 ? [`${unread.length} couldn't be opened.`] : []), ...new Set(unread)].join(" "));
    setState(""); setStep("");
  }

  async function save() {
    if (undated.length) { setCheck(true); document.getElementById(`day-${undated[0].key}`)?.scrollIntoView({ block: "center" }); return; }
    setState("saving"); setError("");
    const fail = (why: string) => { setState(""); setStep(""); setError(`Not all saved yet. ${why} What's left is still here, so you can try again.`); };
    try {
      const { uploadPhotos } = await import("@/lib/upload");
      if (photos.length) setStep(`Sending ${count(photos.length, "photo")}`);
      if (!(await uploadPhotos(project, photos, sent.current, (n) => setStep(`Sending photo ${Math.min(n + 1, photos.length)} of ${photos.length}`)))) return fail("Something didn't upload.");
      let left = [...ready].sort((a, b) => a.day.localeCompare(b.day));
      for (const [i, d] of [...left].entries()) {
        setStep(`Saving day ${i + 1} of ${ready.length}`);
        let rest = d;
        do {
          const now = rest.photos.slice(0, EACH);
          const result = await addEntry(project, {
            body: rest.note, day: d.day, kind: "update", solves: null, onlyMe: false, start: true,
            photos: now.map((p) => ({ path: `${project}/${p.id}.jpg`, width: p.width, height: p.height, seconds: p.seconds })),
          });
          if ("error" in result) return fail(result.error + ".");
          saved.current.push(result.id);
          // Forget what is saved, so trying again never adds it twice.
          rest = { ...rest, note: "", photos: rest.photos.slice(EACH) };
          left = left.flatMap((x) => (x.key !== d.key ? [x] : rest.photos.length ? [rest] : []));
          setDays(left);
        } while (rest.photos.length);
      }
    } catch { return fail("Check your connection."); }
    for (const p of photos) URL.revokeObjectURL(p.preview);
    router.replace(`${back}?saved=${saved.current.join(",")}&past=1`);
  }

  const busy = state !== "";
  const chooser = (
    <label className="flex min-h-18 cursor-pointer items-center justify-center gap-3 rounded-button bg-mat-wash px-4 text-center font-bold text-mat-deep active:opacity-70 has-focus-visible:outline-3 has-focus-visible:outline-mat">
      <Icon name="pictures" size={28} />{days.length ? "Choose more photos" : videos ? "Choose photos or videos" : "Choose photos"}
      <input type="file" className="sr-only" multiple disabled={busy} accept={`image/jpeg,image/png,image/webp${videos ? ",video/*" : ""}`} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void pick(files); }} />
    </label>
  );
  const blankDay = <button type="button" className="btn min-h-14 w-full" disabled={busy} onClick={() => setDays([...days, pastDay()])}>Add a day without photos</button>;

  return (
    <form className="mx-auto max-w-lg" onSubmit={(e) => { e.preventDefault(); if (ready.length && !busy) void save(); }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) void pick([...e.dataTransfer.files]); }}>
      <header className="flex h-17 items-center gap-1 px-2">
        <button type="button" className="icon" aria-label="Close without saving" onClick={() => (photos.length ? setLeaving(true) : router.push(back))}><Icon name="close" /></button>
        <h1 className="!text-[1.375rem] !font-bold !tracking-normal">Add past days</h1>
      </header>
      <main className="px-5 pb-44">
        <p className="break-words text-xl font-bold">{title}</p>
        <p className="mb-5 mt-1 text-soft">Pick all the photos you took and Logged sorts them into days. Then add a line to any day you remember.</p>
        {!days.length && <div className="grid gap-3">{chooser}{blankDay}</div>}

        <ol className="grid gap-6">
          {days.map((d) => (
            <li key={d.key} id={`day-${d.key}`} className="border-t border-line pt-3" aria-label={d.day ? showLong(d.day) : "A day with no date yet"}>
              <PickDay day={d.day} onPick={(day) => change(d.key, { day })} name={d.day ? `Change the date, ${showLong(d.day)}` : "Pick the date"} className="flex min-h-12 items-center justify-between gap-3 rounded-small">
                <span className={`head text-[1.25rem] ${d.day ? "" : check ? "text-fault" : "text-soft"}`}>{d.day ? showLong(d.day) : d.photos.length ? "No date in these photos" : "Which day?"}</span>
                <span className="act flex-none">{d.day ? "Change" : "Pick the date"}</span>
              </PickDay>
              {check && !d.day && (d.photos.length > 0 || d.note.trim()) && <p role="alert" className="mb-2 font-semibold text-fault">Pick the date first. A rough one is fine.</p>}
              {d.photos.some((p) => p.guess) && d.day && <p className="small mb-2">Worked out from the file, so check the date.</p>}
              {d.photos.length > 0 && (
                <ul className="mb-3 mt-1 grid grid-cols-4 gap-1.5">
                  {d.photos.map((p, i) => (
                    <li key={p.id} className="relative">
                      <img src={p.preview} alt={`${p.seconds ? "Video" : "Photo"} ${i + 1}`} className="photo !aspect-square" /><PlayBadge seconds={p.seconds} />
                      <button type="button" className="absolute right-0 top-0 flex size-12 items-start justify-end p-1.5" aria-label={p.seconds ? "Remove video" : "Remove photo"} disabled={busy}
                        onClick={() => setDays(days.flatMap((x) => { if (x.key !== d.key) return [x]; const photos = x.photos.filter((y) => y !== p); return photos.length || x.note.trim() ? [{ ...x, photos }] : []; }))}><span className="rounded-full bg-ink p-1 text-page"><Icon name="close" size={16} width={3} /></span></button>
                    </li>
                  ))}
                </ul>
              )}
              <textarea className="field" rows={2} maxLength={5000} aria-label={`What happened${d.day ? ` on ${showLong(d.day)}` : ""}?`} placeholder={d.photos.length ? "What happened? You can leave this empty" : "What happened?"} value={d.note} disabled={state === "saving"} onChange={(e) => change(d.key, { note: e.target.value })} />
              <ConfirmButton plain label="Leave this day out" question="Leave this day out? What you wrote for it goes too." action={async () => setDays(days.filter((x) => x.key !== d.key))} />
            </li>
          ))}
        </ol>
        {days.length > 0 && <div className="mt-6 grid gap-3 border-t border-line pt-6">{chooser}{blankDay}</div>}
        {photos.some((p) => p.cut) && <p className="small mt-3">Videos keep the first 30 seconds.</p>}
        <p role="status" className="small mt-3">{step}</p>
        {error && <p role="alert" className="mt-3 font-semibold text-fault">{error}</p>}
      </main>
      <div className="bar"><div className="mx-auto max-w-lg sm:px-5">
        <button className="btn btn-main btn-big" disabled={!ready.length || busy}>{state === "saving" ? "Saving" : ready.length ? `Save ${count(ready.length, "day")}` : "Save"}</button>
      </div></div>
      {leaving && <Leaving words="The photos you picked won't be added. What you wrote stays here for next time." onStay={() => setLeaving(false)} onLeave={() => { setDays(days.map((d) => ({ ...d, photos: [] })).filter((d) => d.note.trim())); router.push(back); }} />}
    </form>
  );
}
