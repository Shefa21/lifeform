// Made-up entries, for judging the valley empty, half-built and full. None of it is real.
import { shortMinutes } from "../../src/lib/minutes";
import { rng } from "../../src/world/terrain";
import { build, fogOf, STARTING, type Category, type Entry, type PlaceId, type Town } from "../../src/world/town";

export const categories: Category[] = Object.entries(STARTING).map(([name, s], i) => ({ id: `c${i}`, name, ...s, weeklyTarget: name === "Social media" ? 210 : null }));
// name, times a week, usual minutes, sentences
const HABITS: [string, number, number, string[]][] = [
  ["Studying", 5, 80, ["Finished the chapter on cell division", "Past papers, two of them", "পদার্থবিজ্ঞানের তৃতীয় অধ্যায় শেষ করলাম", "Rewrote my notes on supply and demand", "Lecture recording, taking notes by hand"]],
  ["Reading", 4, 35, ["Two chapters before bed", "Read on the bus", "রবীন্দ্রনাথের ছোটগল্প পড়লাম"]],
  ["Work", 4, 240, ["Morning shift", "Answered the backlog", "Meeting about next month"]],
  ["Projects", 2, 90, ["Fixed the login page", "Sanded the shelf and gave it a first coat", "Sketched the second version"]],
  ["Friends", 1.6, 150, ["Dinner with Nadia and Rafi", "Long call with Tania", "বন্ধুদের সাথে চা"]],
  ["Family", 2, 60, ["Cooked with Mum", "Called Grandma", "Helped my brother with maths"]],
  ["Walking", 4, 30, ["Walked home the long way", "Evening walk by the lake", "বিকেলে হাঁটতে বের হলাম"]],
  ["Exercise", 3, 40, ["Leg day", "Ran five kilometres", "Stretching and push-ups"]],
  ["Entertainment", 1.4, 115, ["Watched Pather Panchali", "Two episodes", "Cinema with my cousin"]],
  ["Chores", 2.4, 30, ["Laundry", "Cleaned the kitchen", "Groceries for the week"]],
  ["Rest", 1.6, 45, ["Nap after lunch", "Sat by the window doing nothing"]],
  ["Social media", 4, 45, ["Scrolled for too long", "Instagram before bed"]],
];
const GOALS: Record<string, string> = { Studying: "Pass the biology exam", Exercise: "Run ten kilometres", Projects: "Finish the website", Friends: "বন্ধুদের জন্য সময় রাখা", Walking: "Run ten kilometres", Rest: "Sleep better", "Social media": "Sleep better" };
/** Made-up goals, counted from the made-up entries. In the app these numbers come from the database. */
export const goalsOf = (town: Town) => [...new Set(Object.values(GOALS))].map((name) => { const own = [...town.days.values()].flat().filter((e) => e.goalId === name), m = own.reduce((n, e) => n + (e.minutes ?? 0), 0); return { id: name, name, times: own.length, text: `${shortMinutes(m)} · ${own.length} activities` }; }).filter((g) => g.times);

export function sample(from: string, to: string, times = 1) {
  const r = rng(5), entries: Entry[] = [], reach: Partial<Record<PlaceId, number>> = {}, end = Date.parse(to);
  for (let day = Date.parse(from); day <= end; day += 86400000) for (const [name, week, usual, words] of HABITS) {
    for (let k = 0; k < Math.ceil(times); k++) {
      if (r() > (week / 7) * Math.min(1, times)) continue;
      const c = categories.find((x) => x.name === name)!, piece = c.place ? (reach[c.place] ?? 0) : null;
      if (c.place) reach[c.place] = piece! + 1;
      entries.push({ id: `e${entries.length}`, date: new Date(day).toISOString().slice(0, 10), text: words[Math.floor(r() * words.length)], minutes: r() < 0.14 ? null : Math.max(5, Math.round((usual * (0.4 + r() * 1.3)) / 5) * 5), categoryId: c.id, goal: null, piece });
      const mine = r() < 0.5 ? (GOALS[name] ?? null) : null, last = entries[entries.length - 1]; last.goal = last.goalId = mine;
    }
  }
  const social = entries.filter((e) => e.categoryId === categories.find((c) => c.kind === "less")!.id && e.date.slice(0, 7) === to.slice(0, 7));
  return build(entries, categories, reach, fogOf([{ minutes: social.reduce((n, e) => n + (e.minutes ?? 0), 0), withoutMinutes: social.filter((e) => e.minutes === null).length, weeklyTarget: 210 }], to));
}
/** As if one more made-up entry had just been saved, on the last day shown. */
export function saved(town: Town, name: string) {
  const c = categories.find((x) => x.name === name)!, [, , usual, words] = HABITS.find((h) => h[0] === name)!, all = [...town.days.values()].flat(), n = all.length;
  const reach = Object.fromEntries(Object.entries(town.places).map(([id, p]) => [id, p.reach])) as Partial<Record<PlaceId, number>>, piece = c.place ? (reach[c.place] ?? 0) : null;
  if (c.place) reach[c.place] = piece! + 1;
  const e: Entry = { id: `new${n}`, date: [...town.days.keys()].pop() ?? "2027-01-01", text: words[n % words.length], minutes: usual, categoryId: c.id, goal: GOALS[name] ?? null, piece };
  return { id: e.id, town: build([...all, e], categories, reach, c.kind === "less" ? Math.min(0.9, town.fog + 0.06) : town.fog) };
}
export const WORDS = HABITS.map((h) => h[0]);
// Little fog here, so that the land can be judged
const after = (n: number) => () => ({ ...sample("2027-01-01", new Date(Date.UTC(2027, 0, n)).toISOString().slice(0, 10)), fog: 0.06 });
export const towns = {
  day1: after(1), day4: after(4), day7: after(7), day12: after(12), day18: after(18), day24: after(24), day31: after(31), day180: after(180), day365: after(365), day545: after(545), day730: after(730),
  empty: () => build([], categories, {}, 0),
  one: () => { const c = categories[0]; return build([{ id: "one", date: "2027-01-01", text: "Read the first chapter", minutes: 40, categoryId: c.id, goal: null, piece: 0 }], categories, { library: 1 }, 0); },
  half: () => sample("2027-01-01", "2027-06-30"),
  full: () => sample("2027-01-01", "2027-12-31"),
  // Every place, for the small pictures people choose from
  all: () => { const t = sample("2027-01-01", "2027-12-31"), pieces = (id: string, n: number) => Array.from({ length: n }, (_, i): Entry => ({ id: id + i, date: "2027-05-01", text: "Made up", minutes: 20 + ((i * 37) % 160), categoryId: id, goal: null, piece: i })); return { ...t, places: { ...t.places, orchard: { reach: 26, pieces: pieces("orchard", 26) }, boats: { reach: 16, pieces: pieces("boats", 16) }, tower: { reach: 90, pieces: pieces("tower", 90) } }, fog: 0 }; },
  // A real person's year: about two days in three
  gaps: () => { const t = sample("2027-01-01", "2027-12-31"), kept = [...t.days].filter(([, l], i) => (i * 7 + l.length * 3) % 9 < 6).flatMap(([, l]) => l); return build(kept, categories, {}, 0); },
  heavy: () => sample("2027-01-01", "2027-12-31", 2.6),
};
