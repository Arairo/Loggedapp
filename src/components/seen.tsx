"use client";
import { useEffect, useState } from "react";

const key = (project: string) => `logged-seen-${project}`;
const read = (project: string) => { try { return localStorage.getItem(key(project)); } catch { return null; } };
const later = (a: string, b: string) => Date.parse(a) > Date.parse(b);

/** When you last opened this project on this device. Opening it counts as seeing everything. */
export function useLastSeen(project: string) {
  const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => {
    setSeen(read(project));
    try { localStorage.setItem(key(project), new Date().toISOString()); } catch { /* storage is off, so nothing is marked new */ }
  }, [project]);
  return (time: string) => seen !== null && later(time, seen);
}

/** "2 new" on a project's block, for entries teammates added since you last opened it. */
export function NewCount({ project, times }: { project: string; times: string[] }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const seen = read(project);
    setCount(seen ? times.filter((t) => later(t, seen)).length : 0);
  }, [project, times]);
  return count > 0 && <b className="text-mat">{count === 20 ? "20 or more" : count} new</b>;
}
