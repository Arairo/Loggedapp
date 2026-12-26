"use client";
import { startTransition, useRef, useState } from "react";
import { addStep, claimStep, removeItem, savePlan, setNext, tickStep } from "@/app/projects/actions";
import type { Step, Team } from "@/lib/types";
import { ConfirmButton } from "./confirm-button";
import { Tick } from "./icons";
import { Problem, Saved, saveLabel, told, useSave } from "./saved";
import { Sheet } from "./sheet";

export function PlanText({ project, field, title, value, max, empty }: { project: string; field: "summary" | "plan"; title: string; value: string; max: number; empty: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = useSave(`plan-${field}`);
  return (
    <section>
      <div className="flex min-h-12 items-center justify-between"><h2>{title}</h2><Saved at={`plan-${field}`} className="ml-auto mr-4" /><button className="act" onClick={() => setDraft(value)}>{value ? "Change" : "Write it"}<span className="sr-only"> {title}</span></button></div>
      <p className="whitespace-pre-wrap break-words">{value || <span className="text-soft">{empty}</span>}</p>
      {draft !== null && (
        <Sheet title={title} onClose={() => { setDraft(null); save.setError(null); }}>
          <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); save.run(() => savePlan(project, field, draft, value), () => setDraft(null)); }}>
            <textarea className="field" rows={field === "plan" ? 10 : 4} maxLength={max} aria-label={title} value={draft} onChange={(e) => setDraft(e.target.value)} />
            <button className="btn btn-main btn-big" disabled={save.busy}>{saveLabel(save)}</button>
            <Problem save={save} className="-order-1" />
          </form>
        </Sheet>
      )}
    </section>
  );
}

export function Steps({ project, steps, next, team }: { project: string; steps: Step[]; next: string; team: Team }) {
  const together = team.people.length > 1;
  const by = (s: Step) => !together || !s.claimed_by || isDone(s) ? "" : s.claimed_by === team.me ? "You're doing this" : `${team.people.find((p) => p.user_id === s.claimed_by)?.name || "A teammate"} is doing this`;
  const [open, setOpen] = useState<Step | null>(null);
  const [flip, setFlip] = useState<Record<string, boolean>>({}); // shows a tick at once, before the save comes back
  const save = useSave("steps");
  const { busy, run } = save;
  const form = useRef<HTMLFormElement>(null);
  const isDone = (s: Step) => flip[s.id] ?? s.done;
  const toggle = (s: Step) => {
    const done = !isDone(s);
    setFlip((f) => ({ ...f, [s.id]: done }));
    // Whatever happens, the tick ends up showing what is really kept. In a transition, so it lets go together with the fresh page and never flicks back.
    run(async () => { try { return await tickStep(project, s.id, done); } finally { startTransition(() => setFlip(({ [s.id]: _, ...rest }) => rest)); } }, undefined, { key: s.id });
  };
  return (
    <section className="xl:row-span-2">
      <div className="flex min-h-12 items-center justify-between"><h2>Steps</h2><Saved at="steps" className="ml-auto mr-4" />{steps.length > 0 && <span className="small">{steps.filter(isDone).length} of {steps.length} built</span>}</div>
      <ul className="rows">
        {steps.map((s) => {
          const isNext = !isDone(s) && s.name === next;
          return (
            <li key={s.id} className="flex">
              <button role="checkbox" aria-checked={isDone(s)} aria-label={s.name} className="flex-none py-3.5 pr-3.5" onClick={() => toggle(s)}><Tick done={isDone(s)} /></button>
              <button className={`min-w-0 flex-1 break-words py-3.5 text-left leading-snug ${isNext ? "font-bold" : ""}`} onClick={() => setOpen(s)}>{s.name}{isNext && <span className="block text-base font-semibold text-mat">Next</span>}{by(s) && <span className="small block font-normal">{by(s)}</span>}<span className="sr-only">, options</span></button>
            </li>
          );
        })}
      </ul>
      <form ref={form} className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); run(() => addStep(project, data), () => form.current?.reset()); }}>
        <input name="name" className="field next !rounded-photo !shadow-none" required maxLength={500} aria-label="Add a step" placeholder={steps.length ? "Add a step" : "First step, such as print the body"} autoComplete="off" />
        <button className="btn !min-h-14 flex-none" disabled={busy}>Add</button>
      </form>
      <Problem save={save} tap className="mt-3" />
      {open && (
        <Sheet title={open.name} onClose={() => setOpen(null)}>
          <div className="mt-3 grid gap-2.5">
            {!open.done && open.name !== next && <button className="btn btn-main btn-big" disabled={busy} onClick={() => run(() => setNext(project, open.name), () => setOpen(null))}>Do this next</button>}
            {together && !open.done && (open.claimed_by === team.me
              ? <button className="btn" disabled={busy} onClick={() => run(() => claimStep(project, open.id, false), () => setOpen(null))}>Take my name off</button>
              : <button className="btn" disabled={busy} onClick={() => run(() => claimStep(project, open.id, true), () => setOpen(null))}>{open.claimed_by ? "I'll do this instead" : "I'll do this"}</button>)}
            <ConfirmButton label="Remove this step" question="Remove this step? This can't be undone." onDone={() => setOpen(null)} action={told("steps", "Removed", async () => (await removeItem(project, "steps", open.id)) ?? (open.name === next ? setNext(project, "") : null))} />
            <Problem save={save} tap />
          </div>
        </Sheet>
      )}
    </section>
  );
}
