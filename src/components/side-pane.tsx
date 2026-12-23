"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { photoUrl, smallPath } from "@/lib/paths";
import { groups } from "@/lib/groups";
import type { Tile } from "@/lib/types";
import { Ago } from "./ago";
import { Header } from "./header";
import { Icon } from "./icons";
import { Wait } from "./wait";

/** On a laptop, your projects stay beside the one you opened. You can hide them, and Logged remembers. */
export function SidePane({ tiles, startOpen, children }: { tiles: Tile[]; startOpen: boolean; children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const [open, setOpen] = useState(startOpen);
  const flip = () => {
    setOpen(!open);
    document.cookie = `side=${open ? "hidden" : "shown"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <>
      <div className="z-20 border-line bg-page lg:sticky lg:top-0 lg:border-b">
        <Header wide add={`/add?project=${id}`} left={
          <button type="button" className="icon -ml-3 text-soft hover:text-ink" aria-expanded={open} aria-label={open ? "Hide projects" : "Show projects"} title={open ? "Hide projects" : "Show projects"} onClick={flip}><Icon name="panel" /></button>
        } />
      </div>
      <div className="lg:flex">
        {open && (
          <aside aria-label="Projects" className="sticky top-19 hidden h-[calc(100dvh-4.75rem)] w-77 flex-none self-start overflow-y-auto overscroll-contain bg-side px-4 pb-8 pt-3 [scrollbar-width:thin] lg:block print:hidden">
            <Link href="/" className="act relative gap-2.5 px-2.5"><Icon name="home" size={20} />All projects<Wait /></Link>
            {groups(tiles).map((g) => (
              <section key={g.status} aria-label={g.name}>
                <h2 className="flex items-baseline justify-between px-2.5 pb-1.5 pt-5 !text-[1.0625rem]">{g.name}<span className="font-sans text-[.9375rem] font-normal tracking-normal text-soft">{g.tiles.length}</span></h2>
                <ul>
                  {g.tiles.map((t) => (
                    <li key={t.id}>
                      <Link href={`/projects/${t.id}`} className="side-row relative" aria-current={t.id === id ? "page" : undefined}>
                        {t.photo ? <img src={photoUrl(smallPath(t.photo))} alt="" loading="lazy" className="photo thumb !w-13 flex-none" /> : <span className="planned thumb h-9.75 w-13 flex-none" aria-hidden="true" />}
                        <span className="min-w-0"><span className="block truncate text-base font-semibold">{t.title}</span><span className="block truncate text-[.9375rem] text-soft">{t.status === "building" && t.next_step ? t.next_step : t.status === "idea" ? t.summary || "Not started" : <Ago day={t.last} />}</span></span>
                        <Wait />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </aside>
        )}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
