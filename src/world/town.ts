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
export type Entry = { id: string; date: string; text: string; minutes: number | null; categoryId: string; goal: string | null; piece: number | null };
export type Built = { reach: number; pieces: Entry[] };
export type Town = { places: Partial<Record<PlaceId, Built>>; fog: number };

/** 0 to 1. No minutes is the smallest piece, and three hours or more is the largest. */
export const sizeOf = (minutes: number | null) => (minutes === null ? 0 : Math.min(1, 0.12 + 0.88 * Math.sqrt(Math.max(0, minutes) / 180)));

/**
 * This month's fog, 0 to 1, from the minutes in every "Less" category.
 * With a weekly target, half of the fog means exactly the target. Without one, half means 30 minutes a day.
 * A day without entries adds nothing. An entry without minutes adds one thin wisp, not a guessed time.
 */
export function fogOf(entries: Entry[], categories: Category[], today: string) {
  const month = today.slice(0, 7), days = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 0)).getUTCDate();
  let clear = 1;
  for (const c of categories) {
    if (c.kind !== "less") continue;
    const mine = entries.filter((e) => e.categoryId === c.id && e.date.startsWith(month) && e.date <= today);
    const minutes = mine.reduce((sum, e) => sum + (e.minutes ?? 0), 0), wisps = mine.filter((e) => e.minutes === null).length;
    const half = Math.max(1, ((c.weeklyTarget ?? 210) * days) / 7);
    clear *= Math.pow(0.5, minutes / half) * Math.pow(0.995, wisps);
  }
  return 1 - clear;
}

/** `reach`: how many spots each place has ever given out. It decides how large the building is, so deleting an entry never shrinks it. */
export function build(entries: Entry[], categories: Category[], reach: Partial<Record<PlaceId, number>>, today: string): Town {
  const places: Town["places"] = {}, placeOf = new Map(categories.map((c) => [c.id, c.place]));
  for (const e of entries) {
    const id = placeOf.get(e.categoryId);
    if (!id || e.piece === null) continue;
    const p = (places[id] ??= { reach: reach[id] ?? 0, pieces: [] });
    p.pieces.push(e);
    p.reach = Math.max(p.reach, e.piece + 1);
  }
  for (const p of Object.values(places)) p.pieces.sort((a, b) => a.piece! - b.piece!);
  return { places, fog: fogOf(entries, categories, today) };
}

/** Which size a building has grown to. */
export const stageOf = (id: PlaceId, reach: number) => (id === "library" ? [1, 90, 220, 380] : id === "table" ? [1, 23] : [1]).filter((from) => reach >= from).length;
