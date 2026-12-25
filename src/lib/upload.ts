import type { ReadyPhoto } from "./photos";
import { clipPath, smallPath } from "./paths";
import { browserClient } from "./supabase/browser";

/** Sends photos three at a time. `sent` remembers what arrived, so trying again only sends the rest. */
export async function uploadPhotos(project: string, photos: ReadyPhoto[], sent: Set<string>, progress?: (done: number) => void) {
  const db = browserClient();
  const queue = photos.flatMap((p) => {
    const path = `${project}/${p.id}.jpg`;
    return [...(p.clip ? [{ to: clipPath(path), blob: p.clip }] : []), { to: path, blob: p.big }, { to: smallPath(path), blob: p.small }];
  }).filter((f) => !sent.has(f.to));
  const total = photos.reduce((n, p) => n + (p.clip ? 3 : 2), 0);
  let failed = false;
  const work = async () => {
    for (let f = queue.shift(); f && !failed; f = queue.shift()) {
      const { error } = await db.storage.from("project-photos").upload(f.to, f.blob, { contentType: f.blob.type, cacheControl: "31536000" });
      // "Already exists" means it arrived last time but the answer got lost.
      if (error && !/already exists|duplicate/i.test(error.message)) { failed = true; return; }
      sent.add(f.to);
      progress?.(Math.floor(((total - queue.length) / total) * photos.length));
    }
  };
  await Promise.all([work(), work(), work()]);
  return !failed;
}
