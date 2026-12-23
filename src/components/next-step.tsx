"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { finishNext, setNext, undoEntries, type Result } from "@/app/projects/actions";
import { Icon, Tick } from "./icons";
import { Sheet } from "./sheet";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function NextForm({ project, start = "", reword = "", waiting, label, big, onDone }: {
  project: string; start?: string; reword?: string; waiting: string[]; label: string; big?: boolean; onDone?: () => void;
}) {
  const [value, setValue] = useState(start);
  const [error, setError] = useState<Result>(null);
  const [busy, run] = useTransition();
  const save = (text: string) => run(async () => {
    const e = await setNext(project, text, reword);
    setError(e);
    if (!e) onDone?.();
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (value.trim() || start) save(value); }}>
      <label className="block font-bold text-mat">{label}
        <input className="field next mt-2 !rounded-photo !text-ink !shadow-none font-normal" maxLength={500} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" enterKeyHint="done" placeholder={label.includes("first") ? "Print the base" : undefined} />
      </label>
      {!reword && waiting.length > 0 && !value && (
        <div className="mt-2 flex flex-wrap gap-2">
          {waiting.slice(0, 3).map((w) => <button key={w} type="button" className="btn text-[1.0625rem]" disabled={busy} onClick={() => save(w)}>{w}</button>)}
        </div>
      )}
      {(big || value !== start) && <button className={`btn btn-main mt-3 ${big ? "btn-big" : ""}`} disabled={busy || (!value.trim() && !start)}>{busy ? "Saving" : "Save next step"}</button>}
      {error && <p role="alert" className="mt-2 font-semibold text-fault">{error}</p>}
    </form>
  );
}

/** The top of the log: what you'll do next. Tick it and it turns solid. */
export function NextStep({ project, next, waiting, first, doer }: { project: string; next: string; waiting: string[]; first: boolean; doer: string }) {
  const [editing, setEditing] = useState(false);
  const [ticked, setTicked] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [, start] = useTransition();
  const finish = async () => {
    setTicked(true);
    await wait(450); // long enough to see it turn solid
    start(async () => { setError(await finishNext(project, next)); setTicked(false); });
  };
  return (
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] gap-4">
      <span className="relative" aria-hidden="true"><span className="absolute bottom-0 left-[7px] top-6 border-l-2 border-dashed border-dash" /></span>
      <div className="pb-6">
        {next ? (
          <div className={`next flex items-stretch transition-colors ${ticked ? "!border-solid bg-mat-wash" : ""}`}>
            <button className="min-w-0 flex-1 break-words py-3.5 pl-4 leading-snug" onClick={() => setEditing(true)}><b className="block text-mat">{ticked ? "Done" : "Next"}</b>{next}{doer && <span className="small block">{doer} is doing this</span>}<span className="sr-only">. Change it</span></button>
            <button className="flex w-16 flex-none justify-center pt-4" aria-label={`Done: ${next}`} disabled={ticked} onClick={() => void finish()}><Tick done={ticked} /></button>
          </div>
        ) : <NextForm project={project} waiting={waiting} label={first ? "What will you do first?" : "What's next?"} />}
        {error && <p role="alert" className="mt-2 font-semibold text-fault">{error}</p>}
      </div>
      {editing && <Sheet title="Next step" onClose={() => setEditing(false)}><div className="mt-2"><NextForm big project={project} start={next} reword={next} waiting={[]} label="What will you do next?" onDone={() => setEditing(false)} /></div></Sheet>}
    </div>
  );
}

/** Shown once after saving an entry, so you always know where you left off. */
export function SavedSheet({ project, entries, next, waiting, ask }: { project: string; entries: string[]; next: string; waiting: string[]; ask: boolean }) {
  const router = useRouter();
  const [ticked, setTicked] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  const close = () => router.replace(`/projects/${project}`, { scroll: false });
  const run = (work: () => Promise<Result>) => start(async () => { const e = await work(); setError(e); if (!e) close(); });
  return (
    <Sheet title="Saved" onClose={close}>
      {ask && next && !ticked && (
        <>
          <p className="mt-1 text-soft">Did you finish this one?</p>
          <button className="next mt-3 flex w-full items-center gap-3.5 px-4 py-3.5 leading-snug" onClick={() => setTicked(true)}><Tick done={false} /><span>{next}</span></button>
          <button className="btn btn-main btn-big mt-4" onClick={close}>Not yet, keep it next</button>
        </>
      )}
      {ask && (!next || ticked) && (
        <div className="mt-1">
          <p className="mb-4 text-soft">Write down what&rsquo;s next, so you know where you left off when you come back.</p>
          <AfterFinish project={project} finished={ticked ? next : ""} waiting={waiting.filter((w) => w !== next)} onDone={close} />
        </div>
      )}
      {!ask && <button className="btn btn-main btn-big mt-3" onClick={close}>Done</button>}
      <button className="btn mt-2.5 w-full gap-2.5" disabled={busy} onClick={() => ticked ? start(async () => { const e = await finishNext(project, next); setError(e); if (!e) router.push("/"); }) : router.push("/")}><Icon name="home" size={20} />See all projects</button>
      <div className="mt-1 flex justify-between">
        <button className="act" disabled={busy} onClick={() => run(() => undoEntries(project, entries))}>{busy ? "Undoing" : "Undo this entry"}</button>
        {ask && (!next || ticked) && <button className="act" disabled={busy} onClick={() => ticked ? run(() => finishNext(project, next)) : close()}>Skip</button>}
      </div>
      {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
    </Sheet>
  );
}

function AfterFinish({ project, finished, waiting, onDone }: { project: string; finished: string; waiting: string[]; onDone: () => void }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  const save = (text: string) => start(async () => {
    const e = (finished && (await finishNext(project, finished))) || (await setNext(project, text));
    setError(e || null);
    if (!e) onDone();
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) save(value); }}>
      <label className="block font-bold text-mat">What&rsquo;s next?
        <input className="field next mt-2 !rounded-photo !text-ink !shadow-none font-normal" maxLength={500} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" enterKeyHint="done" />
      </label>
      {waiting.length > 0 && !value && <div className="mt-2 flex flex-wrap gap-2">{waiting.slice(0, 3).map((w) => <button key={w} type="button" className="btn text-[1.0625rem]" disabled={busy} onClick={() => save(w)}>{w}</button>)}</div>}
      <button className="btn btn-main btn-big mt-3.5" disabled={busy || !value.trim()}>{busy ? "Saving" : "Save next step"}</button>
      {error && <p role="alert" className="mt-2 font-semibold text-fault">{error}</p>}
    </form>
  );
}
