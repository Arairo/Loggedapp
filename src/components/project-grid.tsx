"use client";
import Link from "next/link";
import { useState } from "react";
import type { Status } from "@/lib/types";

export type Tile = { id: string; title: string; summary: string; status: Status; next: string; photo: string | null; find: string };

const groups: { status: Status; name: string }[] = [
  { status: "building", name: "Building" }, { status: "idea", name: "Ideas" }, { status: "done", name: "Done" },
];

export function ProjectGrid({ tiles }: { tiles: Tile[] }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = tiles.filter((t) => words.every((w) => t.find.includes(w)));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">All projects</h1>
        <label className="w-full sm:w-80">
          <span className="sr-only">Search projects and parts</span>
          <input type="search" className="field" placeholder="Search projects and parts" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {!found.length && <p className="mt-12 text-lg text-soft">No project or part matches &ldquo;{query}&rdquo;.</p>}
      {groups.map(({ status, name }) => {
        const list = found.filter((t) => t.status === status);
        if (!list.length) return null;
        return (
          <section key={status} className="mt-12" aria-labelledby={`group-${status}`}>
            <h2 id={`group-${status}`} className="text-xl">{name} <span className="font-normal text-soft">{list.length}</span></h2>
            <ul className={`mt-4 grid gap-x-6 gap-y-8 ${status === "building" ? "sm:grid-cols-2" : "grid-cols-2 lg:grid-cols-3"}`}>
              {list.map((t) => (
                <li key={t.id}>
                  <Link href={`/projects/${t.id}`} className="group block">
                    {status === "idea" && !t.photo ? (
                      // Dashed means planned, the same as hidden lines on an engineering drawing.
                      <span className="flex min-h-32 flex-col justify-between gap-3 rounded-md border-2 border-dashed border-[#9aa8a1] p-4 group-hover:border-mat">
                        <span className="text-lg font-semibold leading-snug">{t.title}</span>
                        <span className="line-clamp-2 text-soft">{t.summary}</span>
                      </span>
                    ) : (
                      <>
                        {t.photo
                          ? <img src={t.photo} alt="" className="aspect-[4/3] w-full rounded-md bg-mat-wash object-cover" />
                          : <span className="flex aspect-[4/3] items-center justify-center rounded-md border border-line bg-mat-wash text-soft">No photos yet</span>}
                        <span className="mt-3 block text-lg font-semibold leading-snug group-hover:underline">{t.title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-soft">
                          {status === "building" && t.next ? <><span className="font-medium text-ink">Next:</span> {t.next}</> : t.summary}
                        </span>
                      </>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
