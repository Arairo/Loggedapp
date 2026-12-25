"use client";
import { useRef, useState } from "react";
import { saveLeftovers } from "@/app/projects/actions";
import { photoSizes } from "@/lib/paths";
import type { ReadyPhoto } from "@/lib/photos";
import { LOST, Saved, say } from "./saved";
import { Sheet } from "./sheet";

/** One photo and one line for the whole project, so nobody has to log where every part went. */
export function Leftovers({ project, text, path }: { project: string; text: string; path: string | null }) {
  const [open, setOpen] = useState(false);
  const any = !!(text || path);
  return (
    <section>
      <div className="flex min-h-12 items-center justify-between"><h2>Where the leftovers are</h2><Saved at="leftovers" className="ml-auto mr-4" /><button className="act" onClick={() => setOpen(true)}>{any ? "Change" : "Add"}<span className="sr-only"> where the leftovers are</span></button></div>
      {any ? (
        <div className="flex items-start gap-3.5">
          {path && <img {...photoSizes(path)} sizes="132px" alt="Where the leftovers are" className="photo !w-33 flex-none" />}
          <p className="min-w-0 break-words">{text}</p>
        </div>
      ) : <p className="text-soft">One photo or one line, so you can find the spare parts again.</p>}
      {open && <LeftoversSheet project={project} text={text} path={path} onClose={() => setOpen(false)} />}
    </section>
  );
}

function LeftoversSheet({ project, text, path, onClose }: { project: string; text: string; path: string | null; onClose: () => void }) {
  const [line, setLine] = useState(text);
  const [photo, setPhoto] = useState<ReadyPhoto | null>(null);
  const [keep, setKeep] = useState(!!path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sent = useRef(new Set<string>());

  async function pick(file?: File) {
    if (!file) return;
    setError("");
    try { setPhoto(await (await import("@/lib/photos")).preparePhoto(file)); } catch { setError("That photo couldn't be opened. Use JPEG, PNG or WebP."); }
  }
  async function save() {
    setBusy(true); setError("");
    try {
      if (photo && !(await (await import("@/lib/upload")).uploadPhotos(project, [photo], sent.current))) return setError(LOST);
      const problem = await saveLeftovers(project, line, photo ? `${project}/${photo.id}.jpg` : keep ? path : null);
      if (problem) return setError(problem);
      say("leftovers", "Saved");
      onClose();
    } catch { setError(LOST); }
    finally { setBusy(false); }
  }
  return (
    <Sheet title="Where are the leftovers?" onClose={onClose} changed={!!photo || keep !== !!path}>
      <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <input className="field" maxLength={300} aria-label="Where the leftovers are" placeholder="Blue box, second shelf" value={line} onChange={(e) => setLine(e.target.value)} autoComplete="off" />
        {(photo || (keep && path)) && <img {...(photo ? { src: photo.preview } : photoSizes(path!))} sizes="430px" alt="" className="photo" />}
        <div className="flex gap-2.5">
          <label className="btn flex-1 has-focus-visible:outline-3 has-focus-visible:outline-mat">{photo || keep ? "Change photo" : "Add a photo"}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files?.[0])} /></label>
          {(photo || keep) && <button type="button" className="btn" onClick={() => { setPhoto(null); setKeep(false); }}>Remove photo</button>}
        </div>
        <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Saving" : error === LOST ? "Try again" : "Save"}</button>
        {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
      </form>
    </Sheet>
  );
}
