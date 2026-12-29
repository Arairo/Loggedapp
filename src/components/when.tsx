"use client";
import { useRef } from "react";
import { showLong, toDay } from "@/lib/dates";
import { Icon } from "./icons";

const before = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return toDay(d); };

/** The whole button opens the calendar, not just a small picture at its end. The date box lies over it, unseen. */
export function PickDay({ day, onPick, name, className, children }: { day: string; onPick: (day: string) => void; name: string; className: string; children: React.ReactNode }) {
  const box = useRef<HTMLInputElement>(null);
  return (
    <label className={`relative cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-mat ${className}`}>
      {children}
      <input ref={box} type="date" aria-label={name} className="absolute inset-0 size-full cursor-pointer opacity-0" max={toDay(new Date())} value={day}
        onClick={() => { try { box.current?.showPicker(); } catch { /* it opens by itself, or you can type */ } }}
        onChange={(e) => { if (e.target.value && e.target.value <= toDay(new Date())) onPick(e.target.value); }} />
    </label>
  );
}

/** When something happened. Always in sight, so it is clear that you can log an older day. */
export function When({ day, onPick, hint }: { day: string; onPick: (day: string) => void; hint?: string }) {
  if (!day) return <div className="mt-5 h-20" />; // the phone knows which day it is, the server doesn't
  const today = before(0), yesterday = before(1), other = day !== today && day !== yesterday;
  const look = (on: boolean) => `btn text-[1.0625rem] ${on ? "!border-mat !bg-mat !text-on" : ""}`;
  return (
    <fieldset className="mt-5">
      <legend className="font-bold">When was this?{hint && <span className="small ml-2 font-normal">{hint}</span>}</legend>
      <div className="mt-2 flex flex-wrap gap-2.5">
        <button type="button" aria-pressed={day === today} className={look(day === today)} onClick={() => onPick(today)}>Today</button>
        <button type="button" aria-pressed={day === yesterday} className={look(day === yesterday)} onClick={() => onPick(yesterday)}>Yesterday</button>
        <PickDay day={day} onPick={onPick} name="Date" className={look(other)}>{other ? <><Icon name="check" size={18} width={3} />{showLong(day)}</> : "Another day"}</PickDay>
      </div>
    </fieldset>
  );
}
