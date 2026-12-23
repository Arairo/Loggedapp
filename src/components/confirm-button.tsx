"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/projects/actions";

// Asks once more before doing something that can't be undone.
export function ConfirmButton({ label, question, action, plain = false }: { label: string; question: string; plain?: boolean; action: () => Promise<Result | void> }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  if (!asking) return <button type="button" className={`act ${plain ? "" : "!text-fault"}`} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div className="grid justify-items-start gap-3 py-2" role="group" aria-label={question}>
      <p className="font-semibold">{question}</p>
      <div className="flex gap-2">
        <button type="button" className={`btn ${plain ? "btn-main !min-h-12" : "!border-fault !bg-fault !text-on"}`} disabled={busy}
          onClick={() => start(async () => { const e = (await action()) ?? null; setError(e); if (!e) setAsking(false); })}>
          {busy ? "Working" : label}
        </button>
        <button type="button" className="btn" autoFocus onClick={() => setAsking(false)}>{plain ? "Not now" : "Keep it"}</button>
      </div>
      {error && <p role="alert" className="text-fault">{error}</p>}
    </div>
  );
}
