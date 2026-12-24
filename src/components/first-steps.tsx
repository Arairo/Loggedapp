"use client";
import Link from "next/link";
import { useState } from "react";
import { Tick } from "./icons";
import { Wait } from "./wait";

export const steps = [
  { name: "Start a project", why: "Something you're building, finished, or only thinking about.", go: "Start one", to: () => "/projects/new" },
  { name: "Add a photo or a note", why: "A photo of your desk is enough. The date fills itself in.", go: "Add to log", to: (id: string) => `/add?project=${id}` },
  { name: "Write down what's next", why: "Then you know where you left off when you come back.", go: "Open your project", to: (id: string) => `/projects/${id}` },
  { name: "Add a part or a link", why: "So you can find it, or buy the same one again.", go: "Open parts and links", to: (id: string) => `/projects/${id}/parts` },
];

/** The tutorial: one real thing to do at a time, in your own project. It ticks itself off. */
export function FirstSteps({ project, done }: { project: string | null; done: boolean[] }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const now = project ? done.indexOf(false) : 0;
  const step = steps[now];
  const hide = () => { setHidden(true); document.cookie = "first-steps=hidden; path=/; max-age=31536000; samesite=lax"; };
  return (
    <section aria-label="First steps" className="mb-3 mt-1 rounded-box border border-line p-4 lg:mb-6 lg:flex lg:items-center lg:gap-8 lg:px-6">
      <div className="flex items-center gap-3 lg:flex-none">
        <span className="flex gap-1.5">{done.map((d, i) => <Tick key={i} done={d} />)}</span>
        <span className="small">{done.filter(Boolean).length} of {steps.length}<span className="sr-only"> first steps done</span></span>
      </div>
      <div className="mt-3 min-w-0 flex-1 lg:mt-0">
        <h2>{step ? step.name : "That's the basics"}</h2>
        <p className="text-soft">{step ? step.why : "Teams, sharing and the rest are explained when you need them."}</p>
      </div>
      <div className="-mb-2 mt-1 flex items-center gap-6 lg:my-0">
        <Link href={step ? step.to(project ?? "") : "/guide"} className="act relative">{step ? step.go : "How Logged works"}<Wait /></Link>
        <button type="button" className="act !text-soft max-lg:ml-auto" onClick={hide}>{step ? "Hide" : "Done"}</button>
      </div>
    </section>
  );
}
