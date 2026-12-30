import { z } from "zod";
import { formatDate } from "./dates";
import { countActivities, formatMinutes, shortMinutes } from "./minutes";
import { monthName, type Period } from "./periods";
import { goalStatuses, goalStatusLabels } from "./schemas";

const count = z.int().nonnegative();
const status = z.enum(goalStatuses).nullable();

/** What the `wrapped` database function returns. */
export const wrappedSchema = z.object({
  activities: count,
  days: count,
  minutes: count,
  without_minutes: count,
  categories: z.array(z.object({ name: z.string(), minutes: count, times: count, without_minutes: count })),
  goals: z.array(z.object({
    id: z.string(), name: z.string(), starting_point: z.string(), target: z.string().nullable(),
    minutes: count, times: count, without_minutes: count, status_then: status, status_now: status,
  })),
  previous: z.object({
    activities: count, minutes: count, change: z.int(),
    categories: z.array(z.object({ name: z.string(), minutes: count, previous_minutes: count, change: z.int() })),
  }).nullable(),
  longest: z.object({ text: z.string(), minutes: count, local_date: z.string() }).nullable(),
  most_frequent: z.object({ text: z.string(), times: count }).nullable(),
  top_category: z.string().nullable(),
  months: z.array(z.object({ month: z.string(), minutes: count, times: count, top_category_minutes: count })),
  fullest_month: z.object({ month: z.string(), minutes: count }).nullable(),
});
export type Wrapped = z.infer<typeof wrappedSchema>;

export type Bar = { label: string; text: string; size: number };
export type Screen =
  | { kind: "cover"; title: string; line: string }
  | { kind: "fact"; before: string; big: string; after?: string; note?: string }
  | { kind: "bars"; title: string; bars: Bar[]; note?: string }
  | { kind: "changes"; title: string; rows: { label: string; text: string }[] }
  | { kind: "goal"; name: string; then: string; now: string; target: string | null }
  | { kind: "end"; title: string; lines: string[] };

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n.toLocaleString("en-US")} times`);
const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// The starting categories read as plain sentences. Any other name is quoted as it is.
const phrases: Record<string, string> = {
  studying: "studying",
  work: "working",
  projects: "on projects",
  exercise: "exercising",
  friends: "with friends",
  family: "with family",
  reading: "reading",
  "social media": "on social media",
  entertainment: "on entertainment",
  chores: "on chores",
  rest: "resting",
};

export function categoryFact(c: Wrapped["categories"][number]): Screen {
  const note = c.minutes > 0 && c.without_minutes > 0 ? `And ${c.without_minutes === 1 ? "once" : times(c.without_minutes)} without minutes.` : undefined;
  if (c.minutes === 0) return { kind: "fact", before: `You logged ${c.name}`, big: times(c.times) };
  const name = c.name.trim().toLowerCase();
  if (name === "walking") {
    return { kind: "fact", before: "You walked for", big: `${c.minutes.toLocaleString("en-US")} ${c.minutes === 1 ? "minute" : "minutes"}`, note };
  }
  return { kind: "fact", before: "You spent", big: formatMinutes(c.minutes), after: phrases[name] ?? `on ${c.name}`, note };
}

function bars(items: { label: string; minutes: number; times: number }[]): Bar[] {
  const most = Math.max(1, ...items.map((i) => i.minutes));
  return items.map((i) => ({ label: i.label, size: i.minutes / most, text: i.minutes > 0 ? shortMinutes(i.minutes) : i.times > 0 ? times(i.times) : "Nothing logged" }));
}

const MOST_BARS = 13;

export function buildStory(period: Period, w: Wrapped): Screen[] {
  const long = period.kind !== "month";
  const days = w.days === 1 ? "1 day" : `${w.days} days`;
  const screens: Screen[] = [{ kind: "cover", title: period.title, line: `You logged on ${days}.` }];
  const without = w.without_minutes === 0 ? undefined
    : w.without_minutes === 1 ? "1 activity had no minutes, so it isn't in this time."
    : `${w.without_minutes.toLocaleString("en-US")} activities had no minutes, so they aren't in this time.`;

  screens.push(w.minutes > 0
    ? { kind: "fact", before: "You logged", big: formatMinutes(w.minutes), note: without }
    : { kind: "fact", before: "You logged", big: countActivities(w.activities) });

  screens.push(...w.categories.slice(0, long ? 5 : 3).map(categoryFact));

  if (w.categories.length > 1) {
    const more = w.categories.length - MOST_BARS;
    screens.push({
      kind: "bars",
      title: "Where your time went",
      bars: bars(w.categories.slice(0, MOST_BARS).map((c) => ({ ...c, label: c.name }))),
      note: more > 0 ? `And ${more} more ${more === 1 ? "category" : "categories"}.` : undefined,
    });
  }

  if (long && w.months.filter((m) => m.times > 0).length > 1) {
    screens.push({ kind: "bars", title: "Month by month", bars: bars(w.months.map((m) => ({ ...m, label: monthName(m.month) }))) });
    if (w.fullest_month) {
      screens.push({ kind: "fact", before: "The month with the most time logged was", big: monthName(w.fullest_month.month), after: `with ${formatMinutes(w.fullest_month.minutes)}` });
    }
    if (w.top_category) {
      screens.push({
        kind: "bars",
        title: `${w.top_category}, month by month`,
        bars: bars(w.months.map((m) => ({ label: monthName(m.month), minutes: m.top_category_minutes, times: 0 }))).map((b) => ({ ...b, text: b.size === 0 ? "No time logged" : b.text })),
      });
    }
  }

  const worked = w.goals.filter((g) => g.times > 0);
  if (worked.length > 0) {
    screens.push(worked[0].minutes > 0
      ? { kind: "fact", before: "", big: formatMinutes(worked[0].minutes), after: `went toward ${worked[0].name}` }
      : { kind: "fact", before: `You worked on ${worked[0].name}`, big: times(worked[0].times) });
  }
  if (worked.length > 1) {
    screens.push({ kind: "bars", title: "Time toward each goal", bars: bars(worked.slice(0, MOST_BARS).map((g) => ({ ...g, label: g.name }))) });
  }
  if (long) {
    screens.push(...w.goals.filter((g) => g.status_now !== null).slice(0, 6).map((g): Screen => ({
      kind: "goal",
      name: g.name,
      then: g.starting_point,
      now: `${goalStatusLabels[g.status_now!]}. ${g.times === 0 ? "Nothing logged in this time" : g.minutes > 0 ? `${sentenceCase(formatMinutes(g.minutes))} logged` : `Logged ${times(g.times)}`}.`,
      target: g.target,
    })));
  }

  if (w.previous && w.minutes > 0 && w.previous.minutes > 0) {
    const { change } = w.previous;
    screens.push(change === 0
      ? { kind: "fact", before: "You logged", big: "the same time", after: `as in ${period.previousTitle}` }
      : { kind: "fact", before: "You logged", big: `${formatMinutes(Math.abs(change))} ${change > 0 ? "more" : "less"}`, after: `than in ${period.previousTitle}` });
    if (w.previous.categories.length > 0) {
      screens.push({
        kind: "changes",
        title: `What changed most since ${period.previousTitle}`,
        rows: w.previous.categories.slice(0, 5).map((c) => ({ label: c.name, text: `${shortMinutes(Math.abs(c.change))} ${c.change > 0 ? "more" : "less"}` })),
      });
    }
  }

  if (w.longest) {
    const day = formatDate(w.longest.local_date).replace(/^\w+, /, "");
    screens.push({ kind: "fact", before: "Your longest single activity was", big: formatMinutes(w.longest.minutes), after: `${w.longest.text}, on ${day}` });
  } else if (w.most_frequent) {
    screens.push({ kind: "fact", before: "What you logged most often", big: w.most_frequent.text, after: times(w.most_frequent.times) });
  }

  screens.push({
    kind: "end",
    title: `That was ${period.kind === "half" ? period.title.toLowerCase() : period.title}`,
    lines: [
      ...(w.minutes > 0 ? [`${formatMinutes(w.minutes)} logged`] : []),
      `${countActivities(w.activities)} on ${days}`,
      ...(w.top_category ? [`Most time: ${w.top_category}`] : []),
    ],
  });
  return screens;
}
