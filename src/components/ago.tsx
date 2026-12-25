"use client";
import { useSyncExternalStore } from "react";
import { showDay, showLong, showShort, toDay } from "@/lib/dates";

const never = () => () => {};

/** Today, Yesterday, 6 days ago, then the date. Uses the phone's own clock. */
export function Ago({ day, long = false, short = false }: { day: string; long?: boolean; short?: boolean }) {
  const date = long ? showLong(day) : short ? showShort(day) : showDay(day);
  return useSyncExternalStore(never, () => {
    const days = Math.round((Date.parse(toDay(new Date())) - Date.parse(day)) / 86400_000);
    return days === 0 ? "Today" : days === 1 ? "Yesterday" : !long && days > 1 && days < 7 ? `${days} days ago` : date;
  }, () => date);
}
