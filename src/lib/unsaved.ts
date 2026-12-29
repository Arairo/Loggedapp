import type { ReadyPhoto } from "./photos";

/** Photos picked but not saved, by project, so pressing the phone's Back by accident doesn't lose them. Gone once the app is closed. */
export const picked = new Map<string, { photos: ReadyPhoto[]; sent: Set<string> }>();

/** One past day waiting to be saved. `day` is "" until you pick it. */
export type PastDay = { key: string; day: string; note: string; photos: ReadyPhoto[] };
export const pastDay = (day = "", photos: ReadyPhoto[] = [], note = ""): PastDay => ({ key: crypto.randomUUID(), day, note, photos });

/** Puts photos under their days, oldest first. Ones with no date share a day you have to pick. */
export function sortIntoDays(days: PastDay[], photos: ReadyPhoto[]) {
  const next = days.map((d) => ({ ...d }));
  for (const p of photos) {
    const at = next.find((d) => d.day === (p.day ?? "") && (p.day || d.photos.length > 0));
    if (at) at.photos = [...at.photos, p]; else next.push(pastDay(p.day ?? "", [p]));
  }
  return next.sort((a, b) => (a.day || "9999").localeCompare(b.day || "9999"));
}

const photos = new Map<string, { days: PastDay[]; sent: Set<string> }>();
const key = (project: string) => `logged-past-${project}`;
/** Past days that aren't saved yet. The words also survive closing the app. */
export const past = {
  read(project: string): { days: PastDay[]; sent: Set<string> } {
    const kept = photos.get(project);
    if (kept) return kept;
    try {
      const old = JSON.parse(localStorage.getItem(key(project)) ?? "[]") as { day: string; note: string }[];
      return { days: old.map((d) => pastDay(String(d.day), [], String(d.note))), sent: new Set() };
    } catch { return { days: [], sent: new Set() }; }
  },
  write(project: string, days: PastDay[], sent: Set<string>) {
    if (days.length) photos.set(project, { days, sent }); else photos.delete(project);
    try {
      const words = days.filter((d) => d.note.trim()).map(({ day, note }) => ({ day, note }));
      if (words.length) localStorage.setItem(key(project), JSON.stringify(words)); else localStorage.removeItem(key(project));
    } catch { /* storage is off */ }
  },
};
