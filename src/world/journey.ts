// Where Wrapped goes in the valley for each of its screens. No graphics here, so it can be tested.
// It never counts anything: the numbers in the words come from the database.
import type { About, Screen } from "@/lib/story";
import type { WorldData } from "@/lib/world";
import type { Mood } from "./light";
import { build, fogOf, type Category, type Entry, type PlaceId, type Town } from "./town";
import type { Aim } from "./travel";

export type Halt = {
  to: Aim | null;
  /** One piece to stand in front of. */
  entry?: Entry;
  /** Which entries are lit. None: the valley in its own light. */
  lit: ((e: Entry) => boolean) | null;
  light: Mood;
  /** Words the pieces of this place come together to form, then fly back. */
  letters?: { text: string; place: PlaceId; pieces: Entry[] };
};
type Span = { start: string; end: string };

/** The valley as it stood when this time ended. */
export const townThen = (data: WorldData, end: string): Town => build(data.entries.filter((e) => e.date <= end), data.categories, {}, fogOf(data.fog, end));

export function haltFor(screen: Screen, town: Town, categories: Category[], { start, end }: Span): Halt {
  const during = (e: Entry) => e.date >= start && e.date <= end, a: About | undefined = screen.about;
  const some = (f: (e: Entry) => boolean): Halt => ({ to: null, lit: (e) => during(e) && f(e), light: "quiet" });
  // It ends with first light, for the time that comes next
  if (screen.kind === "cover") return { to: null, lit: null, light: "evening" };
  if (screen.kind === "end") return { to: null, lit: null, light: "morning" };
  if (!a) return some(() => true);
  if ("goal" in a) return some((e) => e.goalId === a.goal);
  if ("text" in a) { const same = a.text.toLowerCase(); return some((e) => e.text.trim().toLowerCase() === same); }
  if ("month" in a) return { to: { kind: "month", date: a.month }, lit: null, light: "evening" };
  if ("entry" in a) {
    const one = (town.days.get(a.entry.date) ?? []).find((e) => e.minutes === a.entry.minutes && e.text.trim() === a.entry.text);
    if (!one) return some(() => true);
    const place = placeOf(one, town, categories);
    return { to: place ?? { kind: "day", date: one.date }, entry: place ? one : undefined, lit: (e) => e.id === one.id, light: "quiet" };
  }
  const c = categories.find((x) => x.name === a.category);
  // Fog is shown as fog
  if (!c || a.less) return { to: null, lit: null, light: "evening" };
  const pieces = c.place ? (town.places[c.place]?.pieces ?? []).filter((e) => during(e) && e.categoryId === c.id) : [], here = some((e) => e.categoryId === c.id);
  if (!pieces.length) return here;
  return { ...here, to: c.place, letters: screen.kind === "fact" ? { text: screen.big, place: c.place!, pieces } : undefined };
}
const placeOf = (e: Entry, town: Town, categories: Category[]) => { const p = categories.find((c) => c.id === e.categoryId)?.place; return p && town.places[p]?.pieces.some((x) => x.id === e.id) ? p : null; };

/** "14 hours 20 minutes" stands on two lines, so that it can be large. */
export function linesOf(text: string): string[] {
  const w = text.split(" ");
  return w.length > 3 ? [w.slice(0, 2).join(" "), w.slice(2).join(" ")] : [text];
}
