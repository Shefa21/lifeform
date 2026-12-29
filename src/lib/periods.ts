import { addDays } from "./dates";

export type Period = {
  /** "2027-01", "2027-h1" or "2027". Also the web address. */
  key: string;
  kind: "month" | "half" | "year";
  start: string;
  /** The last day, which is also the day it opens. */
  end: string;
  previousStart: string;
  previousEnd: string;
  title: string;
  previousTitle: string;
};

export const monthName = (date: string, style: "long" | "short" = "long") =>
  new Intl.DateTimeFormat("en-US", { month: style, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

const pad = (n: number) => String(n).padStart(2, "0");
const firstOf = (year: number, month: number) => `${year}-${pad(month)}-01`;
const nextMonth = (year: number, month: number) => (month === 12 ? firstOf(year + 1, 1) : firstOf(year, month + 1));

export function parsePeriod(key: string): Period | null {
  const match = /^(20\d{2})(?:-(0[1-9]|1[0-2]|h1))?$/.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  if (match[2] === undefined) {
    return {
      key, kind: "year", start: `${year}-01-01`, end: `${year}-12-31`,
      previousStart: `${year - 1}-01-01`, previousEnd: `${year - 1}-12-31`,
      title: `${year}`, previousTitle: `${year - 1}`,
    };
  }
  if (match[2] === "h1") {
    return {
      key, kind: "half", start: `${year}-01-01`, end: `${year}-06-30`,
      previousStart: `${year - 1}-07-01`, previousEnd: `${year - 1}-12-31`,
      title: `The first half of ${year}`, previousTitle: `the second half of ${year - 1}`,
    };
  }
  const month = Number(match[2]);
  const start = firstOf(year, month);
  const previousEnd = addDays(start, -1);
  const previousStart = `${previousEnd.slice(0, 7)}-01`;
  return {
    key, kind: "month", start, end: addDays(nextMonth(year, month), -1), previousStart, previousEnd,
    title: `${monthName(start)} ${year}`, previousTitle: monthName(previousStart),
  };
}

export const isOpen = (period: Period, today: string) => today >= period.end;

/** Every period that has something in it, newest first. A year comes before the months it covers. */
export function periodsWith(months: string[]): Period[] {
  const keys = new Set<string>();
  for (const date of months) {
    const [year, month] = date.split("-");
    keys.add(`${year}-${month}`).add(year);
    if (Number(month) <= 6) keys.add(`${year}-h1`);
  }
  const size = { year: 0, half: 1, month: 2 };
  return [...keys]
    .map((key) => parsePeriod(key)!)
    .sort((a, b) => b.end.localeCompare(a.end) || size[a.kind] - size[b.kind]);
}
