"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

// Our own words for what can go wrong, never the raw message.
function why({ code, status }: { code?: string; status?: number }) {
  if (code === "otp_disabled" || code === "signup_disabled") return "There's no account for that email, and new accounts aren't open yet. Check the spelling, or come back soon.";
  if (code === "over_email_send_rate_limit" || status === 429) return "Too many emails were asked for. Wait a few minutes, then try again.";
  if (code === "email_address_invalid" || code === "validation_failed") return "That email address doesn't look right. Check the spelling.";
  return "The email wasn't sent. Check your connection and try again.";
}

export function SignIn({ google, problem }: { google: boolean; problem: string }) {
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
    if (error) setError(why(error));
    else setSent(true);
  }

  async function withGoogle() {
    setBusy(true);
    setError("");
    const { error } = await browserClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/confirm`, queryParams: { prompt: "select_account" } } });
    if (error) { setBusy(false); setError("Google didn't open. Check your connection and try again."); }
  }

  async function check(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    setBusy(true);
    setError("");
    const { error } = await browserClient().auth.verifyOtp({ email, token, type: "email" });
    if (!error) return location.assign("/auth/next");
    setBusy(false);
    setError("That code is wrong or has expired. Check the newest email, or send another one.");
  }

  return (
    <div className="mt-5">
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
          {google && (
            <>
              <button type="button" className="btn btn-big" disabled={busy} onClick={() => void withGoogle()}>Continue with Google</button>
              <p className="flex items-center gap-3 text-soft before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</p>
            </>
          )}
          <label className="font-semibold">Your email
            <input type="email" className="field mt-2 font-normal" autoComplete="email" placeholder="you@example.com" required value={email} onChange={(e) => setEmail(e.target.value.trim())} />
          </label>
          <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Sending" : "Continue with email"}</button>
          <p className="small">There&rsquo;s no password to make or forget. We email you a way in each time. Your projects stay private until you share one.</p>
        </form>
      )}
      {error && <p role="alert" className="mt-4 font-semibold text-fault">{error}</p>}
    </div>
  );
}
