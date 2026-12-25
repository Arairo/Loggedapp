"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/projects/actions";
import { tried } from "./saved";

/**
 * Asks once more before doing something that can't be undone.
 * A double tap must never answer the question by itself, so the answers ignore taps at first, and the safe one comes first, where your thumb already is.
 */
export function ConfirmButton({ label, question, action, plain = false, onDone }: { label: string; question: string; plain?: boolean; action: () => Promise<Result | void>; onDone?: () => void }) {
  const [asking, setAsking] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  const ask = () => { setError(null); setReady(false); setAsking(true); setTimeout(() => setReady(true), 700); };
  if (!asking) return <button type="button" className={`act justify-self-start ${plain ? "" : "!text-fault"}`} onClick={ask}>{label}</button>;
  return (
    <div className="grid justify-items-start gap-3 py-2" role="group" aria-label={question}>
      <p className="font-semibold">{question}</p>
      <div className={`flex flex-wrap gap-2 ${ready ? "" : "pointer-events-none"}`}>
        <button type="button" className="btn" autoFocus disabled={busy} onClick={() => setAsking(false)}>{plain ? "Not now" : "Keep it"}</button>
        <button type="button" className={`btn ${plain ? "btn-main !min-h-12" : "!border-fault !bg-fault !text-on"}`} disabled={busy}
          onClick={() => start(async () => { const e = await tried(action, "That didn't go through. Check your connection and try again."); setError(e); if (!e) { setAsking(false); onDone?.(); } })}>
          {busy ? "Working" : label}
        </button>
      </div>
      {error && <p role="alert" className="text-fault">{error}</p>}
    </div>
  );
}
