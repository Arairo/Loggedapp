"use client";
import { useState, useTransition } from "react";
import { removeItem, saveLink, savePart, type Result } from "@/app/projects/actions";
import type { Link, Part } from "@/lib/types";
import { Icon } from "./icons";
import { PartRow } from "./part-row";
import { Sheet } from "./sheet";

function useSaver(close: () => void) {
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  return { error, busy, run: (work: () => Promise<Result>) => start(async () => { const p = await work(); setError(p); if (!p) close(); }) };
}

export function Parts({ project, parts }: { project: string; parts: Part[] }) {
  const [open, setOpen] = useState<Part | "new" | null>(null);
  return (
    <section>
      <div className="flex min-h-12 items-center justify-between"><h2>Parts</h2><button className="act" onClick={() => setOpen("new")}>Add a part</button></div>
      {parts.length
        ? <ul className="rows">{parts.map((p) => <li key={p.id}><button className="w-full py-3" onClick={() => setOpen(p)}><PartRow part={p} /></button></li>)}</ul>
        : <p className="text-soft">What you used, and what you still need to buy.</p>}
      {open && <PartSheet project={project} part={open === "new" ? null : open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function PartSheet({ project, part, onClose }: { project: string; part: Part | null; onClose: () => void }) {
  const { error, busy, run } = useSaver(onClose);
  return (
    <Sheet title={part ? "Change part" : "Add a part"} onClose={onClose}>
      <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => savePart(project, part?.id ?? null, f)); }}>
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2.5">
          <label className="font-semibold">Part<input name="name" className="field mt-1.5 font-normal" required maxLength={200} defaultValue={part?.name} autoComplete="off" /></label>
          <label className="font-semibold">How many<input name="quantity" type="number" inputMode="numeric" min={1} max={9999} className="field mt-1.5 font-normal" defaultValue={part?.quantity ?? 1} /></label>
        </div>
        <fieldset className="grid grid-cols-2 gap-2.5">
          <legend className="sr-only">Do you have it?</legend>
          {([["yes", "I have it"], ["no", "Still to buy"]] as const).map(([value, name]) => (
            <label key={value} className="btn has-checked:border-mat has-checked:bg-mat-wash has-focus-visible:outline-3 has-focus-visible:outline-mat"><input type="radio" name="have" value={value} className="sr-only" defaultChecked={(part?.have ?? true) === (value === "yes")} />{name}</label>
          ))}
        </fieldset>
        <label className="font-semibold">Shop, price or spec <span className="small font-normal">Only you see this</span><input name="note" className="field mt-1.5 font-normal" maxLength={500} defaultValue={part?.note} autoComplete="off" /></label>
        <label className="font-semibold">Link <span className="small font-normal">If you have one</span><input name="url" inputMode="url" className="field mt-1.5 font-normal" maxLength={1900} defaultValue={part?.url ?? ""} autoComplete="off" /></label>
        <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Saving" : "Save part"}</button>
      </form>
      {part && <div className="flex justify-between"><button className="act !text-fault" disabled={busy} onClick={() => run(() => removeItem(project, "parts", part.id))}>Remove part</button>{part.url && <a className="act" href={part.url} target="_blank" rel="noreferrer">Open its link</a>}</div>}
      {error && <p role="alert" className="mt-2 font-semibold text-fault">{error}</p>}
    </Sheet>
  );
}

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

export function Links({ project, links }: { project: string; links: Link[] }) {
  const [open, setOpen] = useState<Link | "new" | null>(null);
  return (
    <section>
      <div className="flex min-h-12 items-center justify-between"><h2>Links</h2><button className="act" onClick={() => setOpen("new")}>Add a link</button></div>
      {links.length ? (
        <ul className="rows">
          {links.map((l) => (
            <li key={l.id} className="flex items-center">
              <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 py-2.5 leading-snug"><span className="block break-words font-semibold">{l.label}</span><span className="small">{host(l.url)}</span></a>
              <button className="icon -mr-3 text-soft" aria-label={`Change link ${l.label}`} onClick={() => setOpen(l)}><Icon name="more" width={3} /></button>
            </li>
          ))}
        </ul>
      ) : <p className="text-soft">Code, 3D models, the video you followed.</p>}
      {open && <LinkSheet project={project} link={open === "new" ? null : open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function LinkSheet({ project, link, onClose }: { project: string; link: Link | null; onClose: () => void }) {
  const { error, busy, run } = useSaver(onClose);
  return (
    <Sheet title={link ? "Change link" : "Add a link"} onClose={onClose}>
      <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => saveLink(project, link?.id ?? null, f)); }}>
        <label className="font-semibold">Name<input name="name" className="field mt-1.5 font-normal" required maxLength={120} defaultValue={link?.label} autoComplete="off" /></label>
        <label className="font-semibold">Web address<input name="url" inputMode="url" className="field mt-1.5 font-normal" required maxLength={1900} defaultValue={link?.url} autoComplete="off" /></label>
        <button className="btn btn-main btn-big" disabled={busy}>{busy ? "Saving" : "Save link"}</button>
      </form>
      {link && <button className="act !text-fault" disabled={busy} onClick={() => run(() => removeItem(project, "links", link.id))}>Remove link</button>}
      {error && <p role="alert" className="mt-2 font-semibold text-fault">{error}</p>}
    </Sheet>
  );
}
