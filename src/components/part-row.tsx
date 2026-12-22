import type { Part } from "@/lib/types";

/** A solid number is a part you have. A dashed one is still to buy. */
export function PartRow({ part: p }: { part: Part }) {
  return (
    <span className="flex items-start gap-3.5 leading-snug">
      <span className={`flex h-8.5 min-w-10 flex-none items-center justify-center rounded-photo border-2 px-1 text-[1.0625rem] font-bold ${p.have ? "border-ink" : "border-dashed border-dash"}`}>{p.quantity}</span>
      <span className="min-w-0 break-words">{p.name}<span className="small block">{[!p.have && "Still to buy", p.note].filter(Boolean).join(". ")}</span></span>
    </span>
  );
}
