"use client";
import { useRef, useState } from "react";
import type { NewPhoto, Result } from "@/app/projects/actions";
import type { ReadyPhoto } from "@/lib/photos";

/** Picks photos, makes them ready, sends them, then hands them to `save`. One place, so every button behaves the same. */
export function PickPhoto({ project, many = false, disabled, className, children, save, onError }: {
  project: string; many?: boolean; disabled?: boolean; className: string; children: React.ReactNode;
  save: (photos: NewPhoto[], ready: ReadyPhoto[]) => Promise<Result>; onError: (problem: Result) => void;
}) {
  const [busy, setBusy] = useState("");
  const sent = useRef(new Set<string>());
  async function pick(files: File[]) {
    if (!files.length) return;
    onError(null); setBusy("Getting it ready");
    try {
      const { preparePhoto } = await import("@/lib/photos");
      const ready: ReadyPhoto[] = [];
      for (const f of files.slice(0, many ? 15 : 1)) {
        try { ready.push(await preparePhoto(f)); } catch { return onError("That photo couldn't be opened. Use JPEG, PNG or WebP."); }
      }
      setBusy("Saving");
      if (!(await (await import("@/lib/upload")).uploadPhotos(project, ready, sent.current))) return onError("Not saved. The photo didn't upload. Try again.");
      onError(await save(ready.map((p) => ({ path: `${project}/${p.id}.jpg`, width: p.width, height: p.height })), ready));
      for (const p of ready) URL.revokeObjectURL(p.preview);
    } catch { onError("Not saved. Check your connection and try again."); }
    finally { setBusy(""); }
  }
  return (
    <label className={`${className} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-mat has-disabled:opacity-60`} aria-live="polite">
      {busy || children}
      <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" multiple={many} disabled={disabled || !!busy}
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void pick(files); }} />
    </label>
  );
}
