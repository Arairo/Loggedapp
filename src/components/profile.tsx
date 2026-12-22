"use client";
import { useState, useTransition } from "react";
import { saveProfile, type Result } from "@/app/projects/actions";
import { Sheet } from "./sheet";

export function Profile({ name, course }: { name: string; course: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  return (
    <div className="flex min-h-16 items-center justify-between gap-3 py-2">
      <span className="min-w-0 leading-tight"><span className="block break-words font-semibold">{name || "No name yet"}</span><span className="small">{course || "Your name goes on pages you share"}</span></span>
      <button className="act" onClick={() => setOpen(true)}>{name ? "Change" : "Add name"}</button>
      {open && (
        <Sheet title="On pages you share" onClose={() => setOpen(false)}>
          <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(async () => { const p = await saveProfile(f); setError(p); if (!p) setOpen(false); }); }}>
            <label className="font-semibold">Your name<input name="name" className="field mt-1.5 font-normal" maxLength={80} defaultValue={name} autoComplete="name" /></label>
            <label className="font-semibold">Course <span className="small font-normal">If you want it shown</span><input name="course" className="field mt-1.5 font-normal" maxLength={80} defaultValue={course} placeholder="Mechanical, UNITEN" autoComplete="off" /></label>
            <p className="small">Pages you already share keep the old name until you update them.</p>
            <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Saving" : "Save"}</button>
            {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
          </form>
        </Sheet>
      )}
    </div>
  );
}
