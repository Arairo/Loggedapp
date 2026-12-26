"use client";
import { useState } from "react";
import { saveFinish } from "@/app/projects/actions";
import { Problem, Saved, saveLabel, useSave } from "./saved";
import { Sheet } from "./sheet";

type Answers = { result: string; lesson: string };

/** Two questions people ask about anything finished, while you still remember. Both can wait. */
export function FinishSheet({ project, title, result, lesson, onClose }: Answers & { project: string; title: string; onClose: () => void }) {
  const [worked, setWorked] = useState(result);
  const [change, setChange] = useState(lesson);
  const save = useSave("finish");
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); save.run(() => saveFinish(project, worked, change), onClose); }}>
        <label className="font-semibold">Did it work?<span className="small block font-normal">Add a number if you have one, such as &ldquo;holds 1.2 kg&rdquo; or &ldquo;ran for 6 hours&rdquo;</span><textarea className="field mt-1.5 font-normal" rows={3} maxLength={1000} value={worked} onChange={(e) => setWorked(e.target.value)} /></label>
        <label className="font-semibold">What would you do differently?<textarea className="field mt-1.5 font-normal" rows={3} maxLength={1000} value={change} onChange={(e) => setChange(e.target.value)} /></label>
        <Problem save={save} />
        <button className="btn btn-main btn-big" disabled={save.busy || (worked === result && change === lesson)}>{saveLabel(save)}</button>
        {!result && !lesson && <button type="button" className="act justify-self-center" onClick={onClose}>Not now</button>}
      </form>
    </Sheet>
  );
}

/** On a finished project, where the next step used to be. */
export function HowItWent({ project, result, lesson }: Answers & { project: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mb-8">
      {result || lesson ? (
        <>
          <div className="flex min-h-12 items-center justify-between"><h2>How it went</h2><Saved at="finish" className="ml-auto mr-4" /><button type="button" className="act" onClick={() => setOpen(true)}>Change<span className="sr-only"> how it went</span></button></div>
          {result && <p className="max-w-[65ch] whitespace-pre-wrap break-words"><b>Did it work?</b> {result}</p>}
          {lesson && <p className="mt-2 max-w-[65ch] whitespace-pre-wrap break-words"><b>What I&rsquo;d do differently:</b> {lesson}</p>}
        </>
      ) : (
        <button type="button" className="planned block w-full px-4 py-3.5 leading-snug hover:border-ink" onClick={() => setOpen(true)}><b className="block text-mat">How did it go?</b><span className="text-soft">Two short questions, while you still remember</span></button>
      )}
      {open && <FinishSheet project={project} title="How did it go?" result={result} lesson={lesson} onClose={() => setOpen(false)} />}
    </section>
  );
}
