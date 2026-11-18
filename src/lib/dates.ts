// All clinical calendar days are Indian Standard Time (UTC+05:30).
const IST_OFFSET_MS = 330 * 60 * 1000;

/** The IST calendar date for `d`, as a UTC-midnight Date (matches Postgres DATE columns). */
export function istDay(d: Date = new Date()): Date {
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

export function ageFromDob(dob: Date | null | undefined, now = new Date()): number | null {
  if (!dob) return null;
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

const fmtDay = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtDayShort = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtTime = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
const fmtWeekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

/** Format a DATE column value (UTC midnight). */
export const formatDay = (d: Date) => fmtDay.format(d);
export const formatDayShort = (d: Date) => fmtDayShort.format(d);
/** Format a timestamp in IST. */
export const formatTime = (d: Date) => fmtTime.format(d);
export const formatToday = (d = new Date()) => fmtWeekday.format(d);

export function relativeDays(day: Date, today = istDay()): string {
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return `In ${diff} days`;
  if (diff < 0 && diff > -7) return `${-diff} days ago`;
  return formatDayShort(day);
}
