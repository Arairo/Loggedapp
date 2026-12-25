"use client";
import Link from "next/link";
import { useActionState } from "react";
import { joinProject, type Result } from "@/app/projects/actions";
import { Alert, tried } from "./saved";

export function JoinForm({ token, askName }: { token: string; askName: boolean }) {
  const [error, action, busy] = useActionState((_: Result, f: FormData) => tried(() => joinProject(token, f)), null);
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="mt-5 grid gap-3">
      {askName && <label className="font-semibold">Your name <span className="small font-normal">So your team knows who wrote what</span><input name="name" className="field mt-1.5 font-normal" maxLength={80} autoComplete="name" required /></label>}
      <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Joining" : "Join"}</button>
      <Link href="/" className="act justify-self-center px-3">Not now</Link>
      <Alert text={error} />
    </form>
  );
}
