"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveDetails, type Result } from "@/app/projects/actions";
import type { Project } from "@/lib/types";

export function DetailsForm({ project: p }: { project: Project }) {
  const router = useRouter();
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  return (
    <form className="mt-5 grid gap-5" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(async () => { const x = await saveDetails(p.id, f); setError(x); if (!x) router.push(`/projects/${p.id}`); }); }}>
      <label className="font-semibold">Name<input name="title" className="field mt-1.5 font-normal" required maxLength={120} defaultValue={p.title} autoComplete="off" /></label>
      <label className="font-semibold">What it should do<textarea name="summary" className="field mt-1.5 font-normal" rows={3} maxLength={300} defaultValue={p.summary} /></label>
      <label className="font-semibold">What I did <span className="small block font-normal">Shown on the shared page, so people know which parts were yours</span><textarea name="my_part" className="field mt-1.5 font-normal" rows={3} maxLength={2000} defaultValue={p.my_part} /></label>
      <label className="font-semibold">Who helped, and with what<textarea name="team_part" className="field mt-1.5 font-normal" rows={2} maxLength={2000} defaultValue={p.team_part} /></label>
      <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Saving" : "Save"}</button>
      {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
    </form>
  );
}
