"use client";
import { useState, useTransition } from "react";
import { saveStatus, type Result } from "@/app/projects/actions";
import type { Status } from "@/lib/types";
import { Icon } from "./icons";
import { Sheet } from "./sheet";

const choices: [Status, string, string][] = [
  ["idea", "Idea", "Not started yet"], ["building", "Building", "Working on it now"],
  ["paused", "Paused", "Set aside, coming back later"], ["done", "Done", "Finished"],
];

export function StatusButton({ project, status, text }: { project: string; status: Status; text: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  return (
    <>
      <button className="act gap-1.5 !font-normal !text-soft" onClick={() => setOpen(true)}>{text}<Icon name="down" size={18} /><span className="sr-only">Change</span></button>
      {open && (
        <Sheet title="Where is it now?" onClose={() => setOpen(false)}>
          <div className="rows mt-2">
            {choices.map(([value, name, hint]) => (
              <button key={value} className="flex w-full items-center justify-between gap-4 py-3 leading-tight" aria-pressed={value === status} disabled={busy}
                onClick={() => start(async () => { const e = await saveStatus(project, value); setError(e); if (!e) setOpen(false); })}>
                <span><span className="block font-bold">{name}</span><span className="small">{hint}</span></span>
                {value === status && <Icon name="check" width={3} className="text-mat" />}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-3 font-semibold text-fault">{error}</p>}
        </Sheet>
      )}
    </>
  );
}
export function StartButton({ project }: { project: string }) {
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  return (
    <div className="grid">
      {error && <p role="alert" className="mb-2 font-semibold text-fault">{error}</p>}
      <button className="btn btn-main" disabled={busy} onClick={() => start(async () => setError(await saveStatus(project, "building")))}>{busy ? "Starting" : "Start building"}</button>
    </div>
  );
}
