// The rules that turn entries into the valley. No graphics and no guessing: the category decides the place,
// minutes decide the size, and each entry keeps its own numbered spot for good.

export const PLACES = {
  library: { name: "Library", piece: "A book", note: "One book for each entry" },
  reading: { name: "Reading room", piece: "A book by the fireplace", note: "A book by the fireplace" },
  bridge: { name: "Bridge", piece: "A stone in the bridge", note: "Another stone in the bridge" },
  workshop: { name: "Workshop", piece: "A part of the boat", note: "A part of what you are building" },
  table: { name: "Friends' table", piece: "A chair and a lamp", note: "A chair and a lamp" },
  house: { name: "Family house", piece: "A lit window", note: "A lit window or a candle" },
  path: { name: "Walking path", piece: "A stretch of path", note: "A new stretch with a marker" },
  steps: { name: "Mountain steps", piece: "A step", note: "Another step up the hill" },
  cinema: { name: "Outdoor cinema", piece: "A film poster", note: "A film poster" },
  garden: { name: "Garden", piece: "A tended plant", note: "A tended plant" },
  lakeside: { name: "Lakeside", piece: "A floating lantern", note: "A floating lantern" },
  // For categories you add yourself
  orchard: { name: "Orchard", piece: "A young tree", note: "A young tree" },
  boats: { name: "Boats", piece: "A small boat", note: "A small boat on the water" },
  tower: { name: "Hill tower", piece: "A stone in the tower", note: "Another stone in the tower" },
} as const;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
export const isPlace = (v: unknown): v is PlaceId => typeof v === "string" && v in PLACES;

export type Kind = "more" | "less" | "notice";
/** What the twelve starting categories begin with. All of it can be changed. */
export const STARTING: Record<string, { place: PlaceId | null; kind: Kind }> = {
  Studying: { place: "library", kind: "notice" }, Reading: { place: "reading", kind: "notice" }, Work: { place: "bridge", kind: "notice" }, Projects: { place: "workshop", kind: "notice" },
  Friends: { place: "table", kind: "notice" }, Family: { place: "house", kind: "notice" }, Walking: { place: "path", kind: "notice" }, Exercise: { place: "steps", kind: "notice" },
  Entertainment: { place: "cinema", kind: "notice" }, Chores: { place: "garden", kind: "notice" }, Rest: { place: "lakeside", kind: "notice" }, "Social media": { place: null, kind: "less" },
};

export type Category = { id: string; name: string; place: PlaceId | null; kind: Kind; weeklyTarget: number | null };
/** `piece` is given once, when the entry first arrives at a place, and is never handed to another entry. */
export type Entry = { id: string; date: string; text: string; minutes: number | null; categoryId: string; goal: string | null; /** Which goal, as names can be the same. */ goalId?: string | null; piece: number | null };
export type Built = { reach: number; pieces: Entry[] };
/** `days`: every date with an entry, oldest first. Each grows a grove, and each month among them raises a mountain. */
export type Town = { places: Partial<Record<PlaceId, Built>>; fog: number; days: Map<string, Entry[]> };
/** How many days of each month ("2027-01") have an entry. */
export function monthsOf(days: Iterable<string>) { const out = new Map<string, number>(); for (const d of days) out.set(d.slice(0, 7), (out.get(d.slice(0, 7)) ?? 0) + 1); return out; }

/** 0 to 1. No minutes is the smallest piece, and three hours or more is the largest. */
export const sizeOf = (minutes: number | null) => (minutes === null ? 0 : Math.min(1, 0.12 + 0.88 * Math.sqrt(Math.max(0, minutes) / 180)));

/** One "Less" category this month, up to today. Counted by the database (`world_data`), never here. */
export type LessMonth = { minutes: number; withoutMinutes: number; weeklyTarget: number | null };

/**
 * This month's fog, 0 to 1, from the minutes in every "Less" category.
 * With a weekly target, half of the fog means exactly the target. Without one, half means 30 minutes a day.
 * A day without entries adds nothing. An entry without minutes adds one thin wisp, not a guessed time.
 */
export function fogOf(months: LessMonth[], today: string) {
  const days = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 0)).getUTCDate();
  let clear = 1;
  for (const m of months) clear *= Math.pow(0.5, m.minutes / Math.max(1, ((m.weeklyTarget ?? 210) * days) / 7)) * Math.pow(0.995, m.withoutMinutes);
  return 1 - clear;
}

/** `reach`: how many spots each place has ever given out. It decides how large the building is, so deleting an entry never shrinks it. */
export function build(entries: Entry[], categories: Category[], reach: Partial<Record<PlaceId, number>>, fog: number): Town {
  const places: Town["places"] = {}, days: Town["days"] = new Map(), placeOf = new Map(categories.map((c) => [c.id, c.place]));
  for (const e of [...entries].sort((a, b) => a.date.localeCompare(b.date))) days.set(e.date, [...(days.get(e.date) ?? []), e]);
  for (const e of entries) {
    const id = placeOf.get(e.categoryId);
    if (!id || e.piece === null) continue;
    const p = (places[id] ??= { reach: reach[id] ?? 0, pieces: [] });
    p.pieces.push(e);
    p.reach = Math.max(p.reach, e.piece + 1);
  }
  for (const p of Object.values(places)) p.pieces.sort((a, b) => a.piece! - b.piece!);
  return { places, fog, days };
}

type Data = { entries: Entry[]; categories: Category[]; reach: Partial<Record<PlaceId, number>>; fog: LessMonth[] };
export const townOf = (w: Data, today: string): Town => build(w.entries, w.categories, w.reach, fogOf(w.fog, today));

// Metres above the floor: how high the walls stand with the first entry, how high the finished roof is, and how many entries that takes
const RISING: Partial<Record<PlaceId, [from: number, to: number, entries: number]>> = { library: [1.7, 19.6, 30], reading: [1.5, 6.6, 12], workshop: [0.9, 5.4, 12], house: [2.5, 11.2, 16], cinema: [2.4, 5.4, 6] };
/** A building begins as a floor and low walls, and rises a little with every entry. Null once it is finished, or if it has no walls. */
export function wallsOf(id: PlaceId, reach: number) { const r = RISING[id]; return !r || reach >= r[2] ? null : r[0] + (r[1] - r[0]) * ((reach - 1) / (r[2] - 1)); }

/** From how many entries each place grows larger: wings, a second table, boards for more posters, more beds. */
const STAGES: Partial<Record<PlaceId, number[]>> = { library: [1, 90, 220, 380], table: [1, 23], cinema: [1, 22, 43, 64, 85, 106], workshop: [1, 65, 129], garden: [1, 161], bridge: [1, 151] };
/** Which size a building has grown to. */
export const stageOf = (id: PlaceId, reach: number) => (STAGES[id] ?? [1]).filter((from) => reach >= from).length;

/** What a new entry became, in one line. The day's tree stands for entries whose category has no place. Fog belongs to the current month only. */
export function newPieceText(c: { name: string; place: string | null; kind: string }, thisMonth: boolean) {
  if (isPlace(c.place)) return `${PLACES[c.place].piece}, new in your valley.`;
  return c.kind === "less" && thisMonth ? `${c.name} is part of this month's fog. The day has its tree.` : "The day has its tree in your valley.";
}
