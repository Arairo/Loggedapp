"use client";
import { useActionState } from "react";
import { createProject } from "@/app/projects/actions";

const choices = [
  { value: "idea", name: "Idea", hint: "Not started yet" },
  { value: "building", name: "Building", hint: "Working on it now" },
  { value: "done", name: "Done", hint: "Finished, add its photos next" },
];

export function NewProject() {
  const [error, action, busy] = useActionState(createProject, null);
  return (
    <form action={action} className="mt-8 grid gap-6">
      <label className="grid gap-1.5 font-medium">
        Name
        <input name="title" className="field" maxLength={120} required autoFocus />
      </label>
      <label className="grid gap-1.5 font-medium">
        What does it do? <span className="font-normal text-soft">One sentence. You can leave this for later.</span>
        <input name="summary" className="field" maxLength={300} />
      </label>
      <fieldset>
        <legend className="font-medium">Where is it now?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {choices.map((c) => (
            <label key={c.value} className="rounded-md border border-line p-3 has-checked:border-mat has-checked:bg-mat-wash has-focus-visible:outline-3 has-focus-visible:outline-mat">
              <input type="radio" name="status" value={c.value} defaultChecked={c.value === "building"} className="mr-2 accent-mat" />
              <span className="font-medium">{c.name}</span>
              <span className="block text-sm text-soft">{c.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="btn btn-main justify-self-start" disabled={busy}>{busy ? "Creating" : "Create project"}</button>
      {error && <p role="alert" className="font-medium text-fault">{error}</p>}
    </form>
  );
}
