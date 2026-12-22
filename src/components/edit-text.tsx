"use client";
import { useState, useTransition } from "react";
import { saveText, type Result } from "@/app/projects/actions";

type Props = {
  project: string; field: Parameters<typeof saveText>[1]; value: string; label: string; empty: string;
  long?: boolean; max: number; className?: string; as?: "h1" | "p";
};

export function EditText({ project, field, value, label, empty, long, max, className = "", as: Tag = "p" }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();

  if (draft === null) {
    return (
      <div className={long ? "" : "flex items-baseline gap-4"}>
        {value && <Tag className={`min-w-0 whitespace-pre-wrap break-words ${className}`}>{value}</Tag>}
        <button className="quiet shrink-0" onClick={() => setDraft(value)}>
          {value ? <>Edit<span className="sr-only"> {label.toLowerCase()}</span></> : empty}
        </button>
      </div>
    );
  }
  const save = () => start(async () => {
    const problem = await saveText(project, field, draft);
    setError(problem);
    if (!problem) setDraft(null);
  });
  const shared = { className: "field", "aria-label": label, value: draft, maxLength: max, autoFocus: true };
  return (
    <form action={save} className="grid gap-2">
      {long ? <textarea {...shared} rows={7} onChange={(e) => setDraft(e.target.value)} /> : <input {...shared} onChange={(e) => setDraft(e.target.value)} />}
      <div className="flex gap-2">
        <button className="btn btn-main" disabled={busy}>{busy ? "Saving" : "Save"}</button>
        <button type="button" className="btn" onClick={() => { setDraft(null); setError(null); }}>Cancel</button>
      </div>
      {error && <p role="alert" className="font-medium text-fault">{error}</p>}
    </form>
  );
}
