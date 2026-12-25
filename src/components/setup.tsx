"use client";
import { useActionState } from "react";
import { finishSetup, type Result } from "@/app/projects/actions";
import { ThemeChoice } from "./theme";
import { Alert, tried } from "./saved";

/** Shown once, after your first sign-in. */
export function Setup() {
  const [error, action, busy] = useActionState((_: Result, f: FormData) => tried(() => finishSetup(f)), null);
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="mt-7 grid gap-5">
      <label className="font-semibold">Your name <span className="small block font-normal">Shown to your team, to people you invite, and on pages you share</span><input name="name" className="field mt-1.5 font-normal" maxLength={80} autoComplete="name" /></label>
      <label className="font-semibold">Course <span className="small block font-normal">If you want it shown too</span><input name="course" className="field mt-1.5 font-normal" maxLength={80} placeholder="Mechanical, UNITEN" autoComplete="off" /></label>
      <div><p className="mb-2 font-semibold" aria-hidden="true">Light or dark</p><ThemeChoice /></div>
      <button className="btn btn-main btn-big mt-2" disabled={busy}>{busy ? "Saving" : "Save and start"}</button>
      <Alert text={error} />
    </form>
  );
}
