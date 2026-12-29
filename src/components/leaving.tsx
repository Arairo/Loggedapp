"use client";
import { Sheet } from "./sheet";

/** Asked before closing a page that still holds photos you picked. */
export function Leaving({ words, onStay, onLeave }: { words: string; onStay: () => void; onLeave: () => void }) {
  return (
    <Sheet title="Leave without saving?" onClose={onStay}>
      <p className="mt-1">{words}</p>
      <div className="mt-4 grid gap-2.5"><button type="button" className="btn btn-main btn-big" onClick={onStay}>Keep going</button><button type="button" className="btn" onClick={onLeave}>Leave</button></div>
    </Sheet>
  );
}
