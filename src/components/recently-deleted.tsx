"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { clearExpired, deleteForGood, restoreProject } from "@/app/projects/actions";
import { photoUrl, smallPath } from "@/lib/paths";
import type { Binned } from "@/lib/types";
import { TypeToDelete } from "./delete-projects";
import { Problem, useSave } from "./saved";

/** Tidies away projects whose 30 days are over. Shows nothing. If the signal drops, the next visit does it. */
export function ClearExpired() {
  useEffect(() => { clearExpired().catch(() => {}); }, []);
  return null;
}

export function RecentlyDeleted({ projects }: { projects: (Binned & { when: string })[] }) {
  const [back, setBack] = useState<Binned | null>(null);
  const [doomed, setDoomed] = useState<Binned | null>(null);
  const [gone, setGone] = useState("");
  const save = useSave();
  return (
    <>
      <div role="status">
        {back && <p className="mt-4 font-semibold text-mat">{back.title} is back. <Link className="link" href={`/projects/${back.id}`}>Open it</Link></p>}
        {gone && <p className="mt-4 font-semibold">{gone} is gone for good.</p>}
      </div>
      <Problem save={save} tap className="mt-4" />
      {projects.length ? (
        <ul className="rows mt-5">
          {projects.map((p) => (
            <li key={p.id} className="py-3.5">
              <div className="flex items-center gap-4 leading-snug">
                {p.photo ? <img src={photoUrl(smallPath(p.photo))} alt="" loading="lazy" className="photo thumb !w-18 flex-none" /> : <span className="planned thumb h-13.5 w-18 flex-none" aria-hidden="true" />}
                <span className="min-w-0"><span className="block break-words font-bold">{p.title}</span><span className="small">{p.when}</span></span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1">
                <button type="button" className="btn" disabled={save.busy} onClick={() => { setGone(""); setBack(null); save.run(() => restoreProject(p.id), () => setBack(p), { key: p.id }); }}>Bring it back<span className="sr-only"> {p.title}</span></button>
                <button type="button" className="act !text-fault" disabled={save.busy} onClick={() => setDoomed(p)}>Delete for good<span className="sr-only"> {p.title}</span></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="planned mt-5 p-8 text-center text-soft">Nothing here. Projects you delete wait here for 30 days.</p>}
      {doomed && (
        <TypeToDelete title="Delete it for good?" words="I want to delete this for good" label="Delete for good" keep="Keep it here" action={() => deleteForGood(doomed.id)} onClose={() => setDoomed(null)} onDone={() => { setBack(null); setGone(doomed.title); setDoomed(null); }}>
          <p className="mt-1"><b className="break-words">{doomed.title}</b> goes now, with every photo, note, plan and part in it. Nobody can bring it back after this.</p>
        </TypeToDelete>
      )}
    </>
  );
}
