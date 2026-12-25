"use client";
import { useState } from "react";
import { saveDetails } from "@/app/projects/actions";
import type { Project } from "@/lib/types";
import { DeleteProject } from "./delete-projects";
import { Problem, SavedAloud, SavedOr, saveLabel, useSave } from "./saved";
import { Sheet } from "./sheet";

/** The name, the words on a shared page, and deleting. Only the owner sees this. */
export function EditButton({ project: p, team, kept }: { project: Pick<Project, "id" | "title" | "summary" | "my_part" | "team_part">; team: boolean; kept: boolean }) {
  const [open, setOpen] = useState(false);
  const save = useSave("project");
  return (
    <>
      <button type="button" className="act -mr-2 px-2" onClick={() => setOpen(true)}><SavedOr at="project">Edit</SavedOr></button><SavedAloud at="project" />
      {open && (
        <Sheet title="Edit project" onClose={() => setOpen(false)}>
          <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.run(() => saveDetails(p.id, f), () => setOpen(false)); }}>
            <label className="font-semibold">Name<input name="title" className="field mt-1.5 font-normal" required maxLength={120} defaultValue={p.title} autoComplete="off" /></label>
            <label className="font-semibold">What it should do<textarea name="summary" className="field mt-1.5 font-normal" rows={3} maxLength={300} defaultValue={p.summary} /></label>
            <label className="font-semibold">What I did <span className="small block font-normal">Shown on the shared page, so people know which parts were yours</span><textarea name="my_part" className="field mt-1.5 font-normal" rows={3} maxLength={2000} defaultValue={p.my_part} /></label>
            <label className="font-semibold">Who helped, and with what<textarea name="team_part" className="field mt-1.5 font-normal" rows={2} maxLength={2000} defaultValue={p.team_part} /></label>
            <div className="sheet-end grid gap-3"><Problem save={save} /><button className="btn btn-main btn-big" disabled={save.busy}>{saveLabel(save)}</button></div>
          </form>
          <DeleteProject project={{ id: p.id, title: p.title, team }} kept={kept} />
        </Sheet>
      )}
    </>
  );
}
