"use client";
import Link from "next/link";
import { useState } from "react";
import { photoUrl, smallPath } from "@/lib/paths";
import { Icon } from "./icons";

export type Found = { id: string; title: string; idea: boolean; path: string | null; lines: { where: string; text: string; to: string }[] };

/** Marks the words you typed, and cuts long notes down to the part around them. */
function Marked({ text, words }: { text: string; words: string[] }) {
  const at = Math.min(...words.map((w) => text.toLowerCase().indexOf(w)).filter((i) => i >= 0), text.length);
  const from = at > 50 && at < text.length ? text.lastIndexOf(" ", at - 25) + 1 : 0;
  const cut = (from ? "…" : "") + text.slice(from, from + 140) + (text.length > from + 140 ? "…" : "");
  const pattern = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return cut.split(pattern).map((s, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-[#cfe8dc] px-0.5 font-bold text-ink">{s}</mark> : s));
}

export function SearchView({ start, projects }: { start: string; projects: Found[] }) {
  const [query, setQuery] = useState(start);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (text: string) => words.some((w) => text.toLowerCase().includes(w));
  const found = words.length ? projects.flatMap((p) => {
    const everything = [p.title, ...p.lines.map((l) => l.text)].join(" ").toLowerCase();
    return words.every((w) => everything.includes(w)) ? [{ ...p, lines: p.lines.filter((l) => has(l.text)).slice(0, 4) }] : [];
  }) : [];
  return (
    <main className="page pb-16 pt-3.5">
      <div className="max-w-2xl">
        <div className="flex items-center gap-1">
          <label className="relative flex-1"><span className="sr-only">Search your projects</span>
            <Icon name="search" size={22} className="pointer-events-none absolute left-4 top-4.5 text-soft" />
            <input type="search" className="field !pl-12" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus autoComplete="off" enterKeyHint="search" placeholder="servo, code, blue box" />
          </label>
          <Link href="/" className="act px-3 lg:!hidden">Close</Link>
        </div>
        <h1 className="mt-5 !text-[1.0625rem] !font-normal !tracking-normal text-soft" role="status">
          {!words.length ? "Search looks through names, logs, plans, parts and links." : found.length ? `Found in ${found.length} ${found.length === 1 ? "project" : "projects"}` : <>Nothing matches &ldquo;{query.trim()}&rdquo;. Try fewer words.</>}
        </h1>
        <ul>
          {found.map((p) => (
            <li key={p.id} className="flex gap-3.5 border-b border-line py-4.5">
              {p.path ? <img src={photoUrl(smallPath(p.path))} alt="" className="photo !w-24 flex-none self-start" /> : <span className="planned small flex h-18 w-24 flex-none items-center justify-center">{p.idea ? "Idea" : "No photo"}</span>}
              <div className="min-w-0 leading-snug">
                <Link href={`/projects/${p.id}`} className="block break-words text-[1.1875rem] font-bold hover:underline"><Marked text={p.title} words={words} /></Link>
                {p.lines.map((l, i) => <Link key={i} href={`/projects/${p.id}${l.to}`} className="block break-words py-1.5 text-[1.0625rem] hover:underline"><span className="text-soft">{l.where}:</span> <Marked text={l.text} words={words} /></Link>)}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
