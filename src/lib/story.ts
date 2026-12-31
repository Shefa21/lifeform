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
/** What a screen is about, so that the valley can go there. */
export type About = { category: string; less?: true } | { goal: string } | { month: string } | { entry: { text: string; minutes: number; date: string } } | { text: string };
/** The change chosen at the end of the Wrapped before. */
export type Chosen = { category: string; direction: "more" | "less" };
export type Screen = { about?: About } & (
  | { kind: "cover"; title: string; line: string }
  | { kind: "fact"; before: string; big: string; after?: string; note?: string }
  | { kind: "bars"; title: string; bars: Bar[]; note?: string }
  | { kind: "changes"; title: string; rows: { label: string; text: string }[] }
  | { kind: "goal"; name: string; then: string; now: string; target: string | null }
  | { kind: "end"; title: string; lines: string[] }
);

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

/** "6 hours more than in January". Null when there is nothing earlier to compare with. */
function since(w: Wrapped, name: string, previousTitle: string): string | undefined {
  if (!w.previous) return undefined;
  const change = w.previous.categories.find((c) => c.name === name)?.change ?? 0;
  return change === 0 ? `the same as in ${previousTitle}` : `${formatMinutes(Math.abs(change))} ${change > 0 ? "more" : "less"} than in ${previousTitle}`;
}
const bare = (n: number) => (n === 0 ? undefined : `And ${n === 1 ? "once" : times(n)} without minutes.`);

/** Fog, said directly: "Social media took 22 hours, 6 hours more than in January." */
function fogFact(c: Wrapped["categories"][number], w: Wrapped, period: Period): Screen {
  return { kind: "fact", about: { category: c.name, less: true }, before: `${c.name} took`, big: formatMinutes(c.minutes), after: since(w, c.name, period.previousTitle), note: bare(c.without_minutes) };
}

/** What really happened with the change chosen a month earlier. */
export function changeFact(chosen: Chosen, w: Wrapped, period: Period): Screen {
  const c = w.categories.find((x) => x.name === chosen.category), before = `You chose ${chosen.direction} ${chosen.category}. You logged`;
  if (!c) return { kind: "fact", before, big: "none", after: `in ${monthName(period.start)}` };
  if (c.minutes === 0) return { kind: "fact", about: { category: c.name }, before: `You chose ${chosen.direction} ${chosen.category}. You logged it`, big: times(c.times) };
  return { kind: "fact", about: { category: c.name }, before, big: formatMinutes(c.minutes), after: since(w, c.name, period.previousTitle), note: bare(c.without_minutes) };
}

/** "2 hours 1 minute more" in parts, so that a number and its word can share a line: "2 hours", "1 minute", "more". */
export const partsOf = (text: string) => text.match(/[\d,]+ (?:hour|minute)s?(?!\S)|\S+/g) ?? [];

/** A fact as one sentence. A comparison comes after a comma. */
export const sentenceOf = (s: { before: string; big: string; after?: string }) => `${s.before} ${s.big}${s.after ? `${/^(\d|the same)/.test(s.after) ? "," : ""} ${s.after}` : ""}`.trim();

export function categoryFact(c: Wrapped["categories"][number]): Screen {
  const note = c.minutes > 0 && c.without_minutes > 0 ? `And ${c.without_minutes === 1 ? "once" : times(c.without_minutes)} without minutes.` : undefined;
  if (c.minutes === 0) return { kind: "fact", about: { category: c.name }, before: `You logged ${c.name}`, big: times(c.times) };
  const name = c.name.trim().toLowerCase();
  if (name === "walking") {
    return { kind: "fact", about: { category: c.name }, before: "You walked for", big: `${c.minutes.toLocaleString("en-US")} ${c.minutes === 1 ? "minute" : "minutes"}`, note };
  }
  return { kind: "fact", about: { category: c.name }, before: "You spent", big: formatMinutes(c.minutes), after: phrases[name] ?? `on ${c.name}`, note };
}

function bars(items: { label: string; minutes: number; times: number }[]): Bar[] {
  const most = Math.max(1, ...items.map((i) => i.minutes));
  return items.map((i) => ({ label: i.label, size: i.minutes / most, text: i.minutes > 0 ? shortMinutes(i.minutes) : i.times > 0 ? times(i.times) : "Nothing logged" }));
}

const MOST_BARS = 13;

/** `less`: the categories the user wants less of. `chosen`: the change chosen for this month. */
export function buildStory(period: Period, w: Wrapped, { less = [], chosen }: { less?: string[]; chosen?: Chosen } = {}): Screen[] {
  const long = period.kind !== "month";
  const days = w.days === 1 ? "1 day" : `${w.days} days`;
  const screens: Screen[] = [{ kind: "cover", title: period.title, line: `You logged on ${days}.` }];
  if (chosen) screens.push(changeFact(chosen, w, period));
  const without = w.without_minutes === 0 ? undefined
    : w.without_minutes === 1 ? "1 activity had no minutes, so it isn't in this time."
    : `${w.without_minutes.toLocaleString("en-US")} activities had no minutes, so they aren't in this time.`;

  screens.push(w.minutes > 0
    ? { kind: "fact", before: "You logged", big: formatMinutes(w.minutes), note: without }
    : { kind: "fact", before: "You logged", big: countActivities(w.activities) });

  const isFog = (c: Wrapped["categories"][number]) => less.includes(c.name) && c.minutes > 0 && c.name !== chosen?.category;
  screens.push(...w.categories.filter((c) => !isFog(c) && c.name !== chosen?.category).slice(0, long ? 5 : 3).map(categoryFact), ...w.categories.filter(isFog).slice(0, 2).map((c) => fogFact(c, w, period)));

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
      screens.push({ kind: "fact", about: { month: w.fullest_month.month.slice(0, 7) }, before: "The month with the most time logged was", big: monthName(w.fullest_month.month), after: `with ${formatMinutes(w.fullest_month.minutes)}` });
    }
    if (w.top_category) {
      screens.push({
        kind: "bars",
        about: { category: w.top_category },
        title: `${w.top_category}, month by month`,
        bars: bars(w.months.map((m) => ({ label: monthName(m.month), minutes: m.top_category_minutes, times: 0 }))).map((b) => ({ ...b, text: b.size === 0 ? "No time logged" : b.text })),
      });
    }
  }

  const worked = w.goals.filter((g) => g.times > 0);
  if (worked.length > 0) {
    screens.push(worked[0].minutes > 0
      ? { kind: "fact", about: { goal: worked[0].id }, before: "", big: formatMinutes(worked[0].minutes), after: `went toward ${worked[0].name}` }
      : { kind: "fact", about: { goal: worked[0].id }, before: `You worked on ${worked[0].name}`, big: times(worked[0].times) });
  }
  if (worked.length > 1) {
    screens.push({ kind: "bars", title: "Time toward each goal", bars: bars(worked.slice(0, MOST_BARS).map((g) => ({ ...g, label: g.name }))) });
  }
  if (long) {
    screens.push(...w.goals.filter((g) => g.status_now !== null).slice(0, 6).map((g): Screen => ({
      kind: "goal",
      about: { goal: g.id },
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
    screens.push({ kind: "fact", about: { entry: { text: w.longest.text, minutes: w.longest.minutes, date: w.longest.local_date } }, before: "Your longest single activity was", big: formatMinutes(w.longest.minutes), after: `${w.longest.text}, on ${day}` });
  } else if (w.most_frequent) {
    screens.push({ kind: "fact", about: { text: w.most_frequent.text }, before: "What you logged most often", big: w.most_frequent.text, after: times(w.most_frequent.times) });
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
