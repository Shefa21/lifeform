// Dates are plain "YYYY-MM-DD" strings in the user's own time zone.

/** The database accepts nothing earlier. */
export const FIRST_DAY = "2000-01-01";

const DAY_MS = 86_400_000;

function parts(now: Date, timeZone: string) {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(format.formatToParts(now).map((p) => [p.type, p.value]));
}

export function localDate(now: Date, timeZone: string): string {
  const p = parts(now, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

export function localHour(now: Date, timeZone: string): number {
  return Number(parts(now, timeZone).hour);
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function formatDate(date: string, style: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    ...(style === "long"
      ? { weekday: "long", month: "long", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" }),
  }).format(new Date(`${date}T00:00:00Z`));
}

/** `saved`: an entry that was just added, so that the day can point to its new piece in the World. */
export function dayPath(date: string, today: string, saved?: string): string {
  const query = new URLSearchParams({ ...(date === today ? {} : { d: date }), ...(saved ? { new: saved } : {}) }).toString();
  return query ? `/?${query}` : "/";
}

export function dayName(date: string, today: string): string | null {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return null;
}

/**
 * Between midnight and 4 AM, "today" is ambiguous: ask before saving.
 * An older day the user picked on purpose is never questioned.
 * A form opened as "today" before midnight and saved after it is.
 */
export function needsDayQuestion(input: {
  date: string;
  openedAsToday: boolean;
  now: Date;
  timeZone: string;
}): boolean {
  if (localHour(input.now, input.timeZone) >= 4) return false;
  const today = localDate(input.now, input.timeZone);
  return input.date === today || (input.openedAsToday && input.date === addDays(today, -1));
}

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
