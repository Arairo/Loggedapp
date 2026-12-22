"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./icons";

/** Slides up from the bottom on a phone, sits in the middle on a laptop. Back, Escape and a tap outside close it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={box} className="sheet" aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => {
        if (e.target !== box.current) return;
        const r = box.current.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) onClose();
      }}>
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h2 className="text-[1.625rem] font-extrabold tracking-tight">{title}</h2>
        <button type="button" className="icon -mr-3" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  );
}
