"use client";
import { useState } from "react";
import { clipPath, photoUrl } from "@/lib/paths";

type Export = { projects: { id: string; title: string; leftovers_path: string | null }[]; entries: { id: string; happened_on: string }[]; media: { project_id: string; entry_id: string; path: string; position: number; seconds?: number | null }[] };

/** Packs your words and photos into one zip, on your own device. */
export function DownloadAll() {
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  async function run() {
    setError(""); setState("Collecting your projects");
    try {
      const { zipSync, strToU8 } = await import("fflate");
      const answer = await fetch("/account/export");
      if (!answer.ok) throw new Error();
      const data = (await answer.json()) as Export;
      const files: Record<string, Uint8Array> = { "projects.json": strToU8(JSON.stringify(data, null, 2)) };
      const day = new Map(data.entries.map((e) => [e.id, e.happened_on]));
      const folder = new Map(data.projects.map((p) => [p.id, `${p.title.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 60) || "project"} ${p.id.slice(0, 4)}`]));
      const photos = [
        ...data.media.map((m) => ({ ...m, path: m.seconds ? clipPath(m.path) : m.path })).map((m) => ({ path: m.path, name: `${folder.get(m.project_id)}/${day.get(m.entry_id)} ${m.path.slice(-12)}` })),
        ...data.projects.flatMap((p) => (p.leftovers_path ? [{ path: p.leftovers_path, name: `${folder.get(p.id)}/leftovers.jpg` }] : [])),
      ];
      let missing = 0;
      for (const [i, p] of photos.entries()) {
        setState(`File ${i + 1} of ${photos.length}`);
        const r = await fetch(photoUrl(p.path));
        if (r.ok) files[p.name] = new Uint8Array(await r.arrayBuffer()); else missing++;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([zipSync(files, { level: 0 }) as Uint8Array<ArrayBuffer>], { type: "application/zip" }));
      a.download = "logged-projects.zip"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      if (missing) setError(`${missing} ${missing === 1 ? "file" : "files"} couldn't be downloaded. Everything else is in the file.`);
    } catch { setError("The download stopped. Check your connection and try again."); }
    setState("");
  }
  return (
    <>
      <button className="act" disabled={!!state} onClick={() => void run()}>{state || "Download everything"}</button>
      {error && <p role="alert" className="font-semibold text-fault">{error}</p>}
    </>
  );
}
