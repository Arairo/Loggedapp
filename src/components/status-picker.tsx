"use client";
import { useState, useTransition } from "react";
import { saveStatus, type Result } from "@/app/projects/actions";
import { statusName, type Status } from "@/lib/types";

export function StatusPicker({ project, status }: { project: string; status: Status }) {
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  return (
    <div>
      <select className="field !w-auto pr-8 font-medium" aria-label="Status" value={status} disabled={busy}
        onChange={(e) => { const next = e.target.value as Status; start(async () => setError(await saveStatus(project, next))); }}>
        {Object.entries(statusName).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select>
      {error && <p role="alert" className="text-fault">{error}</p>}
    </div>
  );
}
