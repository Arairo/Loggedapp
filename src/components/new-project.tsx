"use client";
import { useActionState } from "react";
import { createProject, type Result } from "@/app/projects/actions";
import type { Status } from "@/lib/types";
import { Alert, tried } from "./saved";

const choices: { value: Status; name: string; hint: string; box: string }[] = [
  { value: "idea", name: "Just an idea", hint: "Keep it for later", box: "border-2 border-dashed border-dash" },
  { value: "building", name: "Building it", hint: "Start the log today", box: "border-2 border-mat bg-linear-to-r from-mat from-50% to-page to-50%" },
  { value: "done", name: "Already finished", hint: "Add its photos and fill in the story", box: "bg-mat" },
];

export function NewProject({ title, status }: { title: string; status: Status }) {
  const [error, action, busy] = useActionState((_: Result, f: FormData) => tried(() => createProject(f)), null);
  return (
    <form action={action} onReset={(e) => e.preventDefault()}>
      <h1 className="text-[2rem] text-nowrap"><label htmlFor="title">What are you building?</label></h1>
      <input id="title" name="title" className="field mt-5" maxLength={120} required autoFocus defaultValue={title} autoComplete="off" />
      <fieldset className="mt-8">
        <legend className="text-xl font-bold">How far along is it?</legend>
        <div className="rows mt-3">
          {choices.map((c) => (
            <label key={c.value} className="flex items-center gap-4 py-3.5">
              <span className={`h-8 w-11 flex-none rounded-small ${c.box}`} aria-hidden="true" />
              <span className="flex-1 leading-tight"><span className="block font-bold">{c.name}</span><span className="small">{c.hint}</span></span>
              <input type="radio" name="status" value={c.value} defaultChecked={c.value === status} className="size-6 accent-mat" />
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-5 text-soft">That is all it needs. The plan, parts and links can come later.</p>
      <Alert text={error} className="mt-4" />
      <div className="bar sm:static sm:mt-6 sm:border-0 sm:p-0">
        <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Creating" : "Create project"}</button>
      </div>
    </form>
  );
}
