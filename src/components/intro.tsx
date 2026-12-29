"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const pages = [
  { title: "Take a photo while you build", words: "Add it with a few words, or none at all. The date fills itself in.", picture: <Photo /> },
  { title: "Forgot for a month? That's fine", words: "Pick your old photos and Logged sorts them into days. You can add days without photos too.", picture: <Days /> },
  { title: "Come back and carry on", words: "Your next step waits on each project. When someone asks what you've built, share its page.", picture: <Next /> },
];

/** Three quick screens, shown once to someone with no projects yet. Skipping is always one tap. */
export function Intro({ fresh }: { fresh: boolean }) {
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(0);
  const last = at === pages.length - 1;
  useEffect(() => {
    const dialog = box.current;
    const open = () => { if (dialog && !dialog.open) { dialog.showModal(); dialog.focus(); } };
    // A dialog sits on top of everything, so let the opening finish first.
    const opening = document.querySelector<HTMLElement>(".opening");
    const playing = opening?.getAnimations()[0];
    if (!playing || playing.playState !== "running") return open();
    let on = true;
    void playing.finished.then(() => { if (on) open(); }, () => {});
    return () => { on = false; };
  }, []);
  const seen = () => { document.cookie = "intro=seen; path=/; max-age=31536000; samesite=lax"; };
  const leave = (to = "") => {
    seen();
    box.current?.close();
    if (to) router.push(to); else if (location.search.includes("intro")) router.replace("/");
  };
  const page = pages[at];
  return (
    <dialog ref={box} tabIndex={-1} aria-label="A quick look at Logged" className="intro outline-none" onCancel={(e) => { e.preventDefault(); leave(); }} onClose={seen}>
      <div className="mx-auto flex h-full max-w-md flex-col px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
        <div className="flex min-h-12 items-center justify-between">
          <span className="small">{at + 1} of {pages.length}</span>
          <button type="button" className="act -mr-2 px-2" onClick={() => leave()}>Skip</button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-8" aria-live="polite">
          <div key={at} className="intro-picture mx-auto w-full max-w-72">{page.picture}</div>
          <div className="min-h-40">
            <h2 className="!text-[2rem] !leading-[1.1]">{page.title}</h2>
            <p className="mt-3 text-[1.1875rem] text-soft">{page.words}</p>
          </div>
        </div>
        <div className="grid gap-2">
          <button type="button" className="btn btn-main btn-big" onClick={() => last ? leave(fresh ? "/projects/new" : "") : setAt(at + 1)}>{!last ? "Next" : fresh ? "Start a project" : "Done"}</button>
          <button type="button" className="act min-h-12 justify-self-center !text-ink" onClick={() => last ? leave() : setAt(at - 1)} style={{ visibility: at === 0 || (last && !fresh) ? "hidden" : "visible" }}>{last ? "Look around first" : "Back"}</button>
        </div>
      </div>
    </dialog>
  );
}

const line = { fill: "none", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round", viewBox: "0 0 280 190", "aria-hidden": true, className: "w-full" } as const;
const planned = { stroke: "var(--color-dash)", strokeDasharray: "8 9" };
const built = { stroke: "var(--color-ink)" };

function Photo() {
  return (
    <svg {...line}>
      <g {...built}><rect x="38" y="16" width="204" height="118" rx="14" /><path d="M58 116l44-44 32 32 22-20 38 32" /><circle cx="196" cy="50" r="11" /></g>
      <path stroke="var(--color-mat)" strokeWidth="5" d="M38 160h74" /><path stroke="var(--color-line)" strokeWidth="5" d="M38 178h148" />
    </svg>
  );
}
function Days() {
  return (
    <svg {...line}>
      <path stroke="var(--color-mat)" d="M36 22v146" />
      {[22, 95, 168].map((y, i) => <circle key={y} cx="36" cy={y} r="9" fill={i === 1 ? "var(--color-page)" : "var(--color-mat)"} stroke="var(--color-mat)" strokeDasharray={i === 1 ? "5 6" : undefined} />)}
      <g {...built}><rect x="66" y="6" width="50" height="38" rx="8" /><rect x="126" y="6" width="50" height="38" rx="8" /><rect x="186" y="6" width="50" height="38" rx="8" /><rect x="66" y="149" width="50" height="38" rx="8" /><rect x="126" y="149" width="50" height="38" rx="8" /></g>
      <rect {...planned} x="66" y="76" width="170" height="38" rx="8" />
    </svg>
  );
}
function Next() {
  return (
    <svg {...line}>
      <rect x="20" y="58" width="240" height="70" rx="14" stroke="var(--color-mat)" strokeDasharray="8 9" />
      <rect x="40" y="78" width="30" height="30" rx="8" fill="var(--color-mat)" stroke="var(--color-mat)" /><path stroke="var(--color-on)" strokeWidth="4" d="M48 93l6 6 10-12" />
      <path {...built} strokeWidth="5" d="M90 86h136" /><path stroke="var(--color-line)" strokeWidth="5" d="M90 104h84" />
      <path stroke="var(--color-line)" strokeWidth="5" d="M20 24h110M20 160h170" />
    </svg>
  );
}
