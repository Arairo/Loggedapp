"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

type Field = HTMLInputElement | HTMLTextAreaElement;
const now = (f: Field) => f.type === "checkbox" || f.type === "radio" ? String((f as HTMLInputElement).checked) : f.value;

/**
 * Slides up from the bottom on a phone, sits in the middle on a laptop. Back, Escape and a tap outside close it.
 * If you've typed something, it asks before throwing that away. `changed` is for changes that aren't in a field, such as a photo.
 */
export function Sheet({ title, note, onClose, guard = true, changed = false, children }: { title: string; note?: React.ReactNode; onClose: () => void; guard?: boolean; changed?: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const before = useRef(new Map<Field, string>());
  const [asking, setAsking] = useState(false);
  const [ready, setReady] = useState(false);
  // The second half of a double tap lands on whatever just slid under your thumb, so taps do nothing for the first half second.
  useEffect(() => { const wait = setTimeout(() => setReady(true), 500); return () => clearTimeout(wait); }, []);
  const remember = () => box.current?.querySelectorAll<Field>("input:not([type=file], [readonly]), textarea").forEach((f) => { if (!before.current.has(f)) before.current.set(f, now(f)); });
  useEffect(() => {
    const dialog = box.current;
    if (!dialog || dialog.open) return;
    remember();
    dialog.showModal();
    if (!dialog.contains(document.activeElement) || document.activeElement?.ariaLabel === "Close") dialog.focus(); // no ring on Close until you use the keyboard
  }, []);
  const unsaved = () => guard && (changed || [...before.current].some(([f, was]) => f.isConnected && now(f) !== was));
  const close = () => { if (asking) setAsking(false); else if (unsaved()) setAsking(true); else onClose(); };
  return (
    <dialog ref={box} tabIndex={-1} className={`sheet outline-none ${ready ? "" : "pointer-events-none"}`} aria-label={title} onFocus={remember}
      // Closing a phone's photo picker without choosing sends "cancel" too, from the file field.
      onCancel={(e) => { if (e.target !== box.current) return; e.preventDefault(); close(); }}
      // Android closes it by itself on a second Back, without asking first.
      onClose={(e) => { if (e.target !== box.current) return; if (!asking && unsaved()) { box.current.showModal(); setAsking(true); } else onClose(); }}
      onClick={(e) => {
        if (e.target !== box.current) return;
        const r = box.current.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close();
      }}>
      {asking && (
        <div role="group" aria-label="Keep what you changed?">
          <h2 className="mt-2 text-[1.5rem]">Keep what you changed?</h2>
          <p className="mt-1">It isn&rsquo;t saved yet.</p>
          <div className="mt-4 grid gap-2.5"><button type="button" className="btn btn-main btn-big" autoFocus onClick={() => setAsking(false)}>Keep editing</button><button type="button" className="btn !text-fault" onClick={onClose}>Throw it away</button></div>
        </div>
      )}
      <div hidden={asking}>
        <div className="flex min-h-12 items-center justify-between gap-3">
          <h2 className="text-[1.5rem]">{title}</h2>
          <div className="flex items-center gap-2">{note}<button type="button" className="icon -mr-3" aria-label="Close" onClick={close}><Icon name="close" /></button></div>
        </div>
        {children}
      </div>
    </dialog>
  );
}
