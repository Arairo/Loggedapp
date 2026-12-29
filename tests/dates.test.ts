import { expect, test } from "vitest";
import { guessDay } from "../src/lib/dates";
import { pastDay, sortIntoDays } from "../src/lib/unsaved";
import type { ReadyPhoto } from "../src/lib/photos";

const at = (day: string) => new Date(`${day}T12:00:00`).getTime();
const today = "2026-12-29";

test("a photo with no date inside gets one from its name, or from the file", () => {
  for (const name of ["IMG-20261114-WA0003.jpg", "PXL_20261114_123456789.jpg", "20261114_101500.jpg", "Screenshot_2026-11-14-10-15-00.png", "WhatsApp Image 2026-11-14 at 10.15.jpeg"])
    expect(guessDay({ name, lastModified: at("2026-12-01") }, today), name).toBe("2026-11-14");
  expect(guessDay({ name: "1000012345.jpg", lastModified: at("2026-12-01") }, today)).toBe("2026-12-01");
  expect(guessDay({ name: "IMG-20261399-WA0003.jpg", lastModified: at(today) }, today)).toBeNull(); // not a date, and nothing to say about today
  expect(guessDay({ name: "IMG-20270101-WA0003.jpg", lastModified: at(today) }, today)).toBeNull(); // hasn't happened yet
  expect(guessDay({ name: "IMG-20260231-WA0003.jpg", lastModified: at(today) }, today)).toBeNull(); // no 31 February
});

test("photos fall into days, oldest first, next to what you already wrote", () => {
  const photo = (id: string, day: string | null) => ({ id, day }) as ReadyPhoto;
  const days = sortIntoDays([pastDay("2026-11-02", [], "Printed")], [photo("a", "2026-11-15"), photo("b", null), photo("c", "2026-11-02"), photo("d", "2026-11-15"), photo("e", null)]);
  expect(days.map((d) => [d.day, d.note, d.photos.map((p) => p.id).join("")])).toEqual([["2026-11-02", "Printed", "c"], ["2026-11-15", "", "ad"], ["", "", "be"]]);
});
