"use client";
import { useActionState } from "react";
import { saveName } from "@/app/projects/actions";
export function NameForm({ name }: { name: string }) {
  const [message, action, busy] = useActionState(saveName, null);
  return (
    <form action={action} className="grid gap-3">
      <label className="grid gap-1.5 font-medium">
        Your name <span className="font-normal text-soft">Shown on projects you share. Update a shared page to change it there.</span>
        <input name="name" className="field" maxLength={80} defaultValue={name} autoComplete="name" />
      </label>
      <button className="btn btn-main justify-self-start" disabled={busy}>{busy ? "Saving" : "Save"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
