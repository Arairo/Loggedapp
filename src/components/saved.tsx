"use client";
import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import type { Result } from "@/app/projects/actions";
import { Icon } from "./icons";

export const LOST = "Not saved yet. Check your connection and try again.";

/** Runs something that needs the internet. A lost signal becomes a message, so the page and your words stay where they are. */
export async function tried(work: () => Promise<Result | void>, lost = LOST): Promise<Result> {
  try { return (await work()) ?? null; } catch (e) { unstable_rethrow(e); return lost; }
}

// The one place in the app that says "Saved" right now. It outlives a sheet closing, so the word can show where the change is.
let said = { at: "", word: "" };
let clock: ReturnType<typeof setTimeout>;
const watching = new Set<() => void>();
export function say(at: string, word: string) {
  clearTimeout(clock);
  said = { at, word };
  if (word && word !== "Saving") clock = setTimeout(() => say(at, ""), 4000);
  watching.forEach((f) => f());
}
const watch = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
export const useSaid = (at: string) => useSyncExternalStore(watch, () => (said.at === at ? said.word : ""), () => "");

const Word = ({ word }: { word: string }) => <span aria-hidden="true" className="inline-flex h-[1.35em] items-center gap-1.5 align-top font-semibold leading-none text-mat">{word !== "Saving" && <Icon name="check" size={18} width={3} />}{word}</span>;
/** For people who listen to the page. It has to be there before the word is, or nothing is read out. */
const Aloud = ({ word }: { word: string }) => <span role="status" className="sr-only">{word === "Saving" ? "" : word}</span>;

/** Says Saved beside the thing you changed. */
export function Saved({ at, className = "" }: { at: string; className?: string }) {
  const word = useSaid(at);
  return <span className={`text-base ${className}`}>{word && <Word word={word} />}<Aloud word={word} /></span>;
}
/** Says Saved for a moment in place of a label, so nothing on the page moves. */
export function SavedOr({ at, children }: { at: string; children: React.ReactNode }) {
  const word = useSaid(at);
  return <><span className={word ? "sr-only" : "contents"}>{children}</span>{word && <Word word={word} />}</>;
}
export const SavedAloud = ({ at }: { at: string }) => <Aloud word={useSaid(at)} />;

/** Does something, then says so at `at`. */
export const told = (at: string, word: string, work: () => Promise<Result>) => async () => { const e = await work(); if (!e) say(at, word); return e; };

/** Every form and tap that saves goes through here. `key` tells taps apart, so one that worked never hides one that didn't. */
export function useSave(at = "") {
  const [error, setError] = useState<Result>(null);
  const [busy, start] = useTransition();
  const failed = useRef<{ key: string; go: () => void } | null>(null);
  const run = (work: () => Promise<Result | void>, after?: () => void, { key = "", word = "Saved" } = {}) => {
    const go = () => start(async () => {
      if (at) say(at, "Saving");
      const e = await tried(work);
      if (at) say(at, e ? "" : word);
      if (e) { failed.current = { key, go }; setError(e); }
      else {
        if (!failed.current || failed.current.key === key) { failed.current = null; setError(null); }
        after?.();
      }
    });
    go();
  };
  return { error, setError, busy, lost: error === LOST, run, again: () => failed.current?.go() };
}
export type Saver = ReturnType<typeof useSave>;

const box = "rounded-photo bg-fault-wash px-4 py-3 leading-snug";
/** What went wrong, and that your words are safe. In a form that isn't cleared until it's saved. */
export const Alert = ({ text, className = "" }: { text: Result; className?: string }) => text && (
  <div role="alert" className={`${box} ${className}`}><p className="font-semibold text-fault">{text}</p>{text === LOST && <p>What you wrote is still here.</p>}</div>
);
/** The same for `useSave`. A form keeps its own button to try again. A tap gets one here. */
export function Problem({ save, tap = false, className = "" }: { save: Saver; tap?: boolean; className?: string }) {
  if (!tap || !save.error) return <Alert text={save.error} className={className} />;
  return (
    <div role="alert" className={`${box} ${className}`}>
      <p className="font-semibold text-fault">{save.error}</p>
      {save.lost && <button type="button" className="btn mt-2 bg-page" disabled={save.busy} onClick={save.again}>Try again</button>}
    </div>
  );
}
/** The words on a form's button. */
export const saveLabel = (save: Saver, label = "Save") => save.busy ? "Saving" : save.lost ? "Try again" : label;
