"use client";
import { useState } from "react";
import { addCover, useAsCover } from "@/app/projects/actions";
import { toDay } from "@/lib/dates";
import { photoSizes } from "@/lib/paths";
import type { Media } from "@/lib/types";
import { PlayBadge } from "./clip";
import { Icon } from "./icons";
import { PickPhoto } from "./pick-photo";
import { Problem, SavedAloud, SavedOr, told, useSave } from "./saved";
import { Sheet } from "./sheet";

/** Sits on the cover photo, or stands in for it when there isn't one yet. */
export function ChangeCover({ project, photos, cover }: { project: string; photos: Media[]; cover: string | null }) {
  const [open, setOpen] = useState(false);
  const save = useSave("cover");
  return (
    <>
      {cover
        ? <button type="button" className="absolute bottom-2.5 right-2.5 flex min-h-12 items-center gap-2 rounded-button bg-page px-3.5 text-base font-semibold active:opacity-80" onClick={() => setOpen(true)}><Icon name="pictures" size={20} /><SavedOr at="cover">Change cover</SavedOr></button>
        : <button type="button" className="planned flex aspect-[4/3] w-full flex-col items-center justify-center gap-2.5 text-soft hover:border-ink" onClick={() => setOpen(true)}><Icon name="pictures" size={30} />Add a cover photo</button>}
      <SavedAloud at="cover" />
      {open && (
        <Sheet title="Cover photo" onClose={() => setOpen(false)}>
          <p className="mt-1 text-soft">{photos.length ? "Pick one from the log, or add a new one. A new photo goes in the log too." : "It goes in the log too, on the day it was taken."}</p>
          <Problem save={save} tap className="mt-3" />
          <ul className="mt-4 grid grid-cols-3 gap-2">
            <li><PickPhoto project={project} disabled={save.busy} onError={save.setError} className="planned flex aspect-[4/3] items-center justify-center p-1 text-center text-base font-semibold leading-tight text-mat"
              save={async ([photo], [ready]) => { const e = await told("cover", "Saved", () => addCover(project, photo, ready.day ?? toDay(new Date())))(); if (!e) setOpen(false); return e; }}>Add a new photo</PickPhoto></li>
            {photos.map((p, i) => (
              <li key={p.id}>
                <button type="button" className="relative block w-full rounded-photo" disabled={save.busy} aria-pressed={p.id === cover} aria-label={`Use photo ${i + 1} as the cover`}
                  onClick={() => save.run(() => useAsCover(project, p.id), () => setOpen(false))}>
                  <img {...photoSizes(p.path)} sizes="130px" loading="lazy" alt="" className={`photo ${p.id === cover ? "!outline-3 !outline-mat" : ""}`} />
                  <PlayBadge seconds={p.seconds} />
                  {p.id === cover && <span className="absolute right-1.5 top-1.5 rounded-full bg-mat p-1 text-on"><Icon name="check" size={16} width={3} /></span>}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
