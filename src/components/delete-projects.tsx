"use client";
import { startTransition, useState, useTransition } from "react";
import { deleteProject, type Result } from "@/app/projects/actions";
import { tried } from "./saved";
import { Sheet } from "./sheet";

type Doomed = { id: string; title: string; team: boolean };

/** What you type to delete. A long name, or one with symbols a keyboard may not have, becomes "this project". */
const sentence = (projects: Doomed[]) => {
  if (projects.length > 1) return `I want to delete ${projects.length} projects`;
  const { title } = projects[0];
  return `I want to delete ${title.length <= 30 && /^[\p{L}\p{N}\p{P} ]+$/u.test(title) ? title : "this project"}`;
};
// Capitals, extra spaces, a full stop and a phone's curly quotes don't matter.
const plain = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/\s+/g, " ").trim().replace(/\.$/, "");

/** The last step before anything big goes: you type a sentence, so it can't happen by accident. */
export function TypeToDelete({ title, children, words, label, keep, action, onClose, onDone }: { title: string; children: React.ReactNode; words: string; label: string; keep: string; action: () => Promise<Result | void>; onClose: () => void; onDone?: () => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  const right = plain(typed) === plain(words);
  return (
    <Sheet title={title} guard={false} onClose={() => { if (!busy) onClose(); }}>
      {children}
      <form className="mt-4 grid gap-2.5" onSubmit={(e) => { e.preventDefault(); if (right) start(async () => { const x = await tried(action, "Not deleted. Check your connection and try again."); startTransition(() => { setError(x); if (!x) onDone?.(); }); }); }}>
        <label>To delete, type <b className="break-words">{words}</b>
          <input className="field mt-2" value={typed} onChange={(e) => setTyped(e.target.value)} disabled={busy} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} />
        </label>
        <button className="btn btn-big mt-1.5 enabled:!border-fault enabled:!bg-fault enabled:!text-on" disabled={!right || busy}>{busy ? "Deleting" : label}</button>
        <button type="button" className="btn" disabled={busy} onClick={onClose}>{keep}</button>
        {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
      </form>
    </Sheet>
  );
}

/** What is about to go, by name. */
export const Doomed = ({ projects }: { projects: Doomed[] }) => (
  <ul className="rows mt-3 max-h-48 overflow-y-auto">
    {projects.map((p) => <li key={p.id} className="py-2.5 leading-tight"><span className="block break-words font-semibold">{p.title}</span>{p.team && <span className="small">Everyone in the team loses it too</span>}</li>)}
  </ul>
);

/** `kept` is true when deleted projects wait in Recently deleted. */
export function DeleteSheet({ projects, kept, action, onClose, onDone }: { projects: Doomed[]; kept: boolean; action: () => Promise<Result>; onClose: () => void; onDone?: () => void }) {
  const many = projects.length > 1;
  const name = many ? `${projects.length} projects` : "project";
  return (
    <TypeToDelete title={many ? `Delete ${name}?` : "Delete this project?"} words={sentence(projects)} label={`Delete ${name}`} keep={many ? "Keep them" : "Keep it"} action={action} onClose={onClose} onDone={onDone}>
      <Doomed projects={projects} />
      <p className="mt-3">{kept ? <>{many ? "They wait" : "It waits"} in Recently deleted for <b>30 days</b>, where you can bring {many ? "them" : "it"} back. A shared link stops working now.</>
        : <>Every photo, note, plan and part in {many ? "them" : "it"} goes, and a shared link stops working. It can&rsquo;t be undone.</>}</p>
    </TypeToDelete>
  );
}

/** At the end of a project's Edit sheet. */
export function DeleteProject({ project, kept }: { project: Doomed; kept: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="act !text-fault" onClick={() => setOpen(true)}>Delete project</button>
      {open && <DeleteSheet projects={[project]} kept={kept} action={deleteProject.bind(null, project.id)} onClose={() => setOpen(false)} />}
    </>
  );
}
