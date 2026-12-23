"use client";
import Link from "next/link";
import { useActionState } from "react";
import { joinProject } from "@/app/projects/actions";

export function JoinForm({ token, askName }: { token: string; askName: boolean }) {
  const [error, action, busy] = useActionState(joinProject.bind(null, token), null);
  return (
    <form action={action} className="mt-5 grid gap-3">
      {askName && <label className="font-semibold">Your name <span className="small font-normal">So your team knows who wrote what</span><input name="name" className="field mt-1.5 font-normal" maxLength={80} autoComplete="name" required /></label>}
      <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Joining" : "Join"}</button>
      <Link href="/" className="act justify-self-center px-3">Not now</Link>
      {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
    </form>
  );
}
