"use client";
import { useState } from "react";
import { saveStatus } from "@/app/projects/actions";
import type { Status } from "@/lib/types";
import { FinishSheet } from "./finish";
import { Icon } from "./icons";
import { Problem, Saved, SavedAloud, SavedOr, useSave } from "./saved";
import { Sheet } from "./sheet";

const choices: [Status, string, string][] = [
  ["idea", "Idea", "Not started yet"], ["building", "Building", "Working on it now"],
  ["paused", "Paused", "Set aside, coming back later"], ["done", "Done", "Finished"],
];

/** `ask` opens the two finishing questions once you press Done. `text` is a line under the name. Without it, this is the Stage box among the project's facts. */
export function StatusButton({ project, status, text, ask }: { project: string; status: Status; text?: string; ask: boolean }) {
  const [open, setOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const save = useSave("stage");
  const name = choices.find(([value]) => value === status)![1];
  return (
    <>
      {text ? <span className="flex items-center gap-4"><button className="act gap-1.5 !font-normal !text-soft" onClick={() => setOpen(true)}>{text}<Icon name="down" size={18} /><span className="sr-only">Change</span></button><Saved at="stage" /></span> : (
        <><button className="block min-h-12 w-full active:opacity-60" onClick={() => setOpen(true)}><span className="small block"><SavedOr at="stage">Stage</SavedOr></span><span className="flex items-center gap-1 text-[1.1875rem] font-bold leading-tight text-mat">{name}<Icon name="down" size={18} /></span><span className="sr-only">Change</span></button><SavedAloud at="stage" /></>
      )}
      {open && (
        <Sheet title="Where is it now?" onClose={() => setOpen(false)}>
          <div className="rows mt-2">
            {choices.map(([value, name, hint]) => (
              <button key={value} className="flex w-full items-center justify-between gap-4 py-3 leading-tight" aria-pressed={value === status} disabled={save.busy}
                onClick={() => save.run(() => saveStatus(project, value), () => { setOpen(false); setFinished(value === "done" && status !== "done" && ask); })}>
                <span><span className="block font-bold">{name}</span><span className="small">{hint}</span></span>
                {value === status && <Icon name="check" width={3} className="text-mat" />}
              </button>
            ))}
          </div>
          <Problem save={save} tap className="mt-3" />
        </Sheet>
      )}
      {finished && <FinishSheet project={project} title="Finished. How did it go?" result="" lesson="" onClose={() => setFinished(false)} />}
    </>
  );
}
export function StartButton({ project }: { project: string }) {
  const save = useSave("stage");
  return (
    <div className="grid">
      <Problem save={save} className="mb-3" tap />
      <button className="btn btn-main" disabled={save.busy} onClick={() => save.run(() => saveStatus(project, "building"))}>{save.busy ? "Starting" : "Start building"}</button>
    </div>
  );
}
