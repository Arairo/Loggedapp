"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

export function SignIn({ problem }: { problem: string }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(problem);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await browserClient().auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/confirm` } });
    setBusy(false);
    if (error) setError(`The email wasn't sent. ${error.message}`);
    else setSent(true);
  }

  async function check(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    setBusy(true);
    setError("");
    const { error } = await browserClient().auth.verifyOtp({ email, token, type: "email" });
    if (!error) return location.assign("/");
    setBusy(false);
    setError("That code is wrong or has expired. Check the newest email, or send another one.");
  }

  return (
    <div className="mt-9">
      {sent ? (
        <form onSubmit={check} className="grid gap-3.5">
          <h2>Check your email</h2>
          <p>Open the link we sent to <b className="break-words">{email}</b> in this same browser. If the email has a code, type it here instead.</p>
          <label className="font-semibold">Code from the email
            <input name="code" className="field mt-2 !text-2xl tracking-[.3em]" inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          </label>
          <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Checking" : "Sign in"}</button>
          <button type="button" className="act justify-self-start" onClick={() => { setSent(false); setError(""); }}>Use another email or send again</button>
        </form>
      ) : (
        <form onSubmit={send} className="grid gap-3.5">
          <label className="font-semibold">Your email
            <input type="email" className="field mt-2 font-normal" autoComplete="email" placeholder="you@example.com" required value={email} onChange={(e) => setEmail(e.target.value.trim())} />
          </label>
          <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Sending" : "Sign in with email"}</button>
          <p className="small">Free, and there is no password to remember. We email you instead. Your projects stay private until you share one.</p>
        </form>
      )}
      {error && <p role="alert" className="mt-4 font-semibold text-fault">{error}</p>}
    </div>
  );
}
