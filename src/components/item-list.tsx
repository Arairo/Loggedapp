"use client";
import { useRef, useState, useTransition } from "react";
import { addLink, addPart, removeItem, type Result } from "@/app/projects/actions";

type Item = { id: string; name: string; note?: string; url: string | null };

export function ItemList({ project, kind, items }: { project: string; kind: "parts" | "links"; items: Item[] }) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const parts = kind === "parts";

  const add = (data: FormData) => start(async () => {
    const problem = await (parts ? addPart : addLink)(project, data);
    setError(problem);
    if (!problem) form.current?.reset();
    form.current?.querySelector("input")?.focus();
  });

  return (
    <>
      <ul className="divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              {i.url ? <a href={i.url} className="link" target="_blank" rel="noreferrer">{i.name}</a> : <span className="break-words">{i.name}</span>}
              {i.note && <p className="text-sm text-soft">{i.note}</p>}
            </div>
            <button className="shrink-0 text-sm text-soft underline underline-offset-2 hover:text-fault" disabled={busy}
              onClick={() => start(async () => setError(await removeItem(project, kind, i.id)))}>
              Remove<span className="sr-only"> {i.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {adding ? (
        <form ref={form} className="mt-3 grid gap-2" onSubmit={(e) => { e.preventDefault(); add(new FormData(e.currentTarget)); }}>
          <input name="name" className="field" required autoFocus maxLength={parts ? 200 : 120} aria-label={parts ? "Part" : "Name"} placeholder={parts ? "Part, such as MG90S servo x4" : "Name, such as Code"} />
          {parts && <input name="note" className="field" maxLength={500} aria-label="Note" placeholder="Price, shop or spec (stays private)" />}
          <input name="url" className="field" inputMode="url" required={!parts} maxLength={1900} aria-label="Web address" placeholder={parts ? "Shop link, if you have it" : "Web address"} />
          <div className="flex gap-2">
            <button className="btn btn-main" disabled={busy}>{busy ? "Adding" : "Add"}</button>
            <button type="button" className="btn" onClick={() => { setAdding(false); setError(null); }}>Close</button>
          </div>
        </form>
      ) : <button className="quiet" onClick={() => setAdding(true)}>{parts ? "Add a part" : "Add a link"}</button>}
      {error && <p role="alert" className="mt-2 font-medium text-fault">{error}</p>}
    </>
  );
}
