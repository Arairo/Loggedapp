"use client";
import { useState } from "react";
import { removeItem, saveLink, savePart } from "@/app/projects/actions";
import type { Link, Part } from "@/lib/types";
import { ConfirmButton } from "./confirm-button";
import { Icon } from "./icons";
import { PartRow } from "./part-row";
import { Problem, Saved, saveLabel, told, useSave } from "./saved";
import { Sheet } from "./sheet";

export function Parts({ project, parts, team }: { project: string; parts: Part[]; team: boolean }) {
  const [open, setOpen] = useState<Part | "new" | null>(null);
  return (
    <section>
      <div className="flex min-h-12 items-center justify-between"><h2>Parts</h2><Saved at="parts" className="ml-auto mr-4" /><button className="act" onClick={() => setOpen("new")}>Add a part</button></div>
      {parts.length
        ? <ul className="rows">{parts.map((p) => <li key={p.id}><button className="w-full py-3" onClick={() => setOpen(p)}><PartRow part={p} /></button></li>)}</ul>
        : <p className="text-soft">What you used, and what you still need to buy.</p>}
      {open && <PartSheet project={project} team={team} part={open === "new" ? null : open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function PartSheet({ project, team, part, onClose }: { project: string; team: boolean; part: Part | null; onClose: () => void }) {
  const save = useSave("parts");
  return (
    <Sheet title={part ? "Change part" : "Add a part"} onClose={onClose}>
      <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.run(() => savePart(project, part?.id ?? null, f), onClose); }}>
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
        <label className="font-semibold">Shop, price or spec <span className="small font-normal">{team ? "Your team can see this. It never shows on a shared page" : "Never shows on a shared page"}</span><input name="note" className="field mt-1.5 font-normal" maxLength={500} defaultValue={part?.note} autoComplete="off" /></label>
        <label className="font-semibold">Link <span className="small font-normal">If you have one</span><input name="url" inputMode="url" className="field mt-1.5 font-normal" maxLength={1900} defaultValue={part?.url ?? ""} autoComplete="off" /></label>
        <Problem save={save} />
        <button className="btn btn-main btn-big" disabled={save.busy}>{saveLabel(save, "Save part")}</button>
      </form>
      {part && <div className="mt-1 flex flex-wrap items-start justify-between gap-x-4"><ConfirmButton label="Remove part" question="Remove this part? This can't be undone." action={told("parts", "Removed", () => removeItem(project, "parts", part.id))} onDone={onClose} />{part.url && <a className="act" href={part.url} target="_blank" rel="noreferrer">Open its link</a>}</div>}
    </Sheet>
  );
}

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

export function Links({ project, links }: { project: string; links: Link[] }) {
  const [open, setOpen] = useState<Link | "new" | null>(null);
  return (
    <section>
      <div className="flex min-h-12 items-center justify-between"><h2>Links</h2><Saved at="links" className="ml-auto mr-4" /><button className="act" onClick={() => setOpen("new")}>Add a link</button></div>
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
  const save = useSave("links");
  return (
    <Sheet title={link ? "Change link" : "Add a link"} onClose={onClose}>
      <form className="mt-2 grid gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); save.run(() => saveLink(project, link?.id ?? null, f), onClose); }}>
        <label className="font-semibold">Name<input name="name" className="field mt-1.5 font-normal" required maxLength={120} defaultValue={link?.label} autoComplete="off" /></label>
        <label className="font-semibold">Web address<input name="url" inputMode="url" className="field mt-1.5 font-normal" required maxLength={1900} defaultValue={link?.url} autoComplete="off" /></label>
        <Problem save={save} />
        <button className="btn btn-main btn-big" disabled={save.busy}>{saveLabel(save, "Save link")}</button>
      </form>
      {link && <div className="mt-1"><ConfirmButton label="Remove link" question="Remove this link? This can't be undone." action={told("links", "Removed", () => removeItem(project, "links", link.id))} onDone={onClose} /></div>}
    </Sheet>
  );
}
