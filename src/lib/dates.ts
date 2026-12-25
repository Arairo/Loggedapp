// Dates are plain "2026-12-22" text, so they never shift with time zones.
export const toDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// The day a database time falls on, for people in Malaysia, where Logged starts.
export const dayOf = (time: string | Date) => new Date(time).toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });

const show = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

const thisYear = (day: string) => day.slice(0, 4) === dayOf(new Date()).slice(0, 4);

/** 14 November, or 14 November 2025 when it was another year */
export const showDay = (day: string) => show(day, { day: "numeric", month: "long", ...(thisYear(day) ? {} : { year: "numeric" }) });
/** 14 Nov, or 14 Nov 2025 when it was another year */
export const showShort = (day: string) => show(day, { day: "numeric", month: "short", ...(thisYear(day) ? {} : { year: "numeric" }) });
/** Saturday 19 December */
export const showLong = (day: string) => show(day, { weekday: "long", day: "numeric", month: "long", ...(thisYear(day) ? {} : { year: "numeric" }) }).replace(",", "");
/** 14 November 2026 */
export const showFull = (day: string) => show(day, { day: "numeric", month: "long", year: "numeric" });
/** October 2026 */
export const showMonth = (day: string) => show(day, { month: "long", year: "numeric" });
/** Oct */
export const shortMonth = (day: string) => show(day, { month: "short" });
