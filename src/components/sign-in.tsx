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
    if (error) setError(`The code wasn't sent. ${error.message}`);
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
    setError("That code is wrong or has expired. Check the newest email, or send another code.");
  }

  return (
    <div className="mt-10">
      {sent ? (
        <form onSubmit={check} className="grid gap-4">
          <label className="grid gap-1.5 font-medium">
            Code sent to {email}
            <input name="code" className="field text-xl tracking-widest" inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          </label>
          <button className="btn btn-main" disabled={busy}>{busy ? "Checking" : "Sign in"}</button>
          <button type="button" className="quiet justify-self-start" onClick={() => { setSent(false); setError(""); }}>Use another email or send again</button>
        </form>
      ) : (
        <form onSubmit={send} className="grid gap-4">
          <label className="grid gap-1.5 font-medium">
            Email
            <input type="email" className="field" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value.trim())} />
          </label>
          <button className="btn btn-main" disabled={busy}>{busy ? "Sending" : "Email me a code"}</button>
        </form>
      )}
      {error && <p role="alert" className="mt-4 font-medium text-fault">{error}</p>}
    </div>
  );
}
