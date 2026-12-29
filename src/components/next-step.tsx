"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { finishNext, setNext, undoEntries } from "@/app/projects/actions";
import { ConfirmButton } from "./confirm-button";
import { Icon, Tick } from "./icons";
import { Problem, Saved, SavedAloud, SavedOr, saveLabel, useSave } from "./saved";
import { Sheet } from "./sheet";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function NextForm({ project, start = "", reword = "", waiting, label, big, onDone }: {
  project: string; start?: string; reword?: string; waiting: string[]; label: string; big?: boolean; onDone?: () => void;
}) {
  const [value, setValue] = useState(start);
  const saver = useSave("next"), { busy } = saver;
  const save = (text: string) => { setValue(text); saver.run(() => setNext(project, text, reword), onDone); }; // a chip you tapped lands in the box, so Try again sends it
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
      {(big || value !== start) && <button className={`btn btn-main mt-3 ${big ? "btn-big" : ""}`} disabled={busy || (!value.trim() && !start)}>{saveLabel(saver, "Save next step")}</button>}
      <Problem save={saver} className="mt-3" />
    </form>
  );
}

/** The top of the log: what you'll do next. Tick it and it turns solid. */
export function NextStep({ project, next, waiting, first, doer }: { project: string; next: string; waiting: string[]; first: boolean; doer: string }) {
  const [editing, setEditing] = useState(false);
  const [ticked, setTicked] = useState(false);
  const save = useSave("next");
  const finish = () => {
    setTicked(true);
    save.run(async () => {
      await wait(450); // long enough to see it turn solid
      try { return await finishNext(project, next); } finally { setTicked(false); }
    });
  };
  return (
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] gap-4">
      <span className="relative" aria-hidden="true"><span className="absolute bottom-0 left-[7px] top-6 border-l-2 border-dashed border-dash" /></span>
      <div className="pb-6">
        {next ? (
          <div className={`next flex items-stretch transition-colors ${ticked ? "!border-solid bg-mat-wash" : ""}`}>
            <button className="min-w-0 flex-1 break-words py-3.5 pl-4 leading-snug" onClick={() => setEditing(true)}><b className="block text-mat">{ticked ? "Done" : <SavedOr at="next">Next</SavedOr>}</b>{next}{doer && <span className="small block">{doer} is doing this</span>}<span className="sr-only">. Change it</span></button>
            <button className="flex w-16 flex-none justify-center pt-4" aria-label={`Done: ${next}`} disabled={ticked} onClick={finish}><Tick done={ticked} /></button>
          </div>
        ) : <div className="relative"><Saved at="next" className="absolute right-0 top-0" /><NextForm project={project} waiting={waiting} label={first ? "What will you do first?" : "What's next?"} /></div>}
        {next && <SavedAloud at="next" />}
        <Problem save={save} tap className="mt-3" />
      </div>
      {editing && <Sheet title="Next step" onClose={() => setEditing(false)}><div className="mt-2"><NextForm big project={project} start={next} reword={next} waiting={[]} label="What will you do next?" onDone={() => setEditing(false)} /></div></Sheet>}
    </div>
  );
}

/** Shown once after saving an entry, so you always know where you left off. */
/** `past` is for older days, where what comes next is already behind you. */
export function SavedSheet({ project, entries, next, waiting, ask: asks, past }: { project: string; entries: string[]; next: string; waiting: string[]; ask: boolean; past: boolean }) {
  const router = useRouter();
  const ask = asks && !past;
  const [ticked, setTicked] = useState(false);
  const save = useSave(), { busy } = save;
  const close = () => router.replace(`/projects/${project}`, { scroll: false });
  const run = (work: () => Promise<string | null>) => save.run(work, close);
  return (
    <Sheet title={past && entries.length > 1 ? `Saved ${entries.length} entries` : "Saved"} onClose={close}>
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
      {past && <button className="btn mt-2.5 w-full gap-2.5" onClick={() => router.push(`/add/past?project=${project}`)}>Add past days</button>}
      <button className="btn mt-2.5 w-full gap-2.5" disabled={busy} onClick={() => ticked ? save.run(() => finishNext(project, next), () => router.push("/")) : router.push("/")}><Icon name="home" size={20} />See all projects</button>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-x-4">
        <ConfirmButton plain label={entries.length > 1 ? `Undo these ${entries.length} entries` : "Undo this entry"} question={entries.length > 1 ? "Take these entries out again? Their words and photos go too." : "Take this entry out again? Its words and photos go too."} action={() => undoEntries(project, entries)} onDone={close} />
        {ask && (!next || ticked) && <button className="act" disabled={busy} onClick={() => ticked ? run(() => finishNext(project, next)) : close()}>Skip</button>}
      </div>
      <Problem save={save} tap />
    </Sheet>
  );
}

function AfterFinish({ project, finished, waiting, onDone }: { project: string; finished: string; waiting: string[]; onDone: () => void }) {
  const [value, setValue] = useState("");
  const saver = useSave("next"), { busy } = saver;
  const save = (text: string) => { setValue(text); saver.run(async () => (finished && (await finishNext(project, finished))) || (await setNext(project, text)), onDone); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) save(value); }}>
      <label className="block font-bold text-mat">What&rsquo;s next?
        <input className="field next mt-2 !rounded-photo !text-ink !shadow-none font-normal" maxLength={500} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" enterKeyHint="done" />
      </label>
      {waiting.length > 0 && !value && <div className="mt-2 flex flex-wrap gap-2">{waiting.slice(0, 3).map((w) => <button key={w} type="button" className="btn text-[1.0625rem]" disabled={busy} onClick={() => save(w)}>{w}</button>)}</div>}
      <button className="btn btn-main btn-big mt-3.5" disabled={busy || !value.trim()}>{saveLabel(saver, "Save next step")}</button>
      <Problem save={saver} className="mt-3" />
    </form>
  );
}
