// How a newly saved piece comes to its spot once the visitor is there: carried in, floated out, or grown.
import type { Spot, V3 } from "./plan";
import type { PlaceId, Town } from "./town";

/** Seconds from standing there until the piece is in its place. A book is first held up to be read. */
export const SETTLES = (place: PlaceId) => (place === "library" ? 2.6 : 2.2);
const FLOATS: PlaceId[] = ["lakeside", "boats"];

/** Where a piece is on its way, as metres from its own spot, and how much of its size it has. `t` runs from 0 to 1, and at 1 it is exactly in place. */
export function arrival(place: PlaceId, spot: Spot, t: number): { off: V3; size: number } {
  if (t >= 1) return { off: [0, 0, 0], size: 1 };
  const k = Math.max(0, t), e = 1 - (1 - k) ** 3;
  if (spot.parts.some((p) => p.shape === "plant" || p.shape === "sapling")) return { off: [0, 0, 0], size: 0.04 + 0.96 * e };
  const d = [0, 1, 2].map((i) => spot.eye[i] - spot.focus[i]) as V3, far = Math.hypot(...d);
  // Out from under your feet, and flat on the water all the way
  if (FLOATS.includes(place)) return { off: [d[0] * (1 - e), 0, d[2] * (1 - e)], size: 1 };
  // From your hands, up and over, then down and in: a curve with one bend
  const s = k * k * (3 - 2 * k), a = (1 - s) ** 2, b = 2 * s * (1 - s), over = place === "table" ? 1.8 : 0; // a chair is lifted over the table
  return { off: [0, 1, 2].map((i) => d[i] * (0.8 * a + 0.34 * b) + (i === 1 ? far * (0.14 * b - 0.24 * a) + over * b : 0)) as V3, size: 1 };
}

/** The same valley with one spot still empty. The building keeps its size. */
export function without(town: Town, id: string): Town {
  const at = (Object.keys(town.places) as PlaceId[]).find((p) => town.places[p]!.pieces.some((e) => e.id === id));
  if (!at) return town;
  const p = town.places[at]!;
  return { ...town, places: { ...town.places, [at]: { ...p, pieces: p.pieces.filter((e) => e.id !== id) } } };
}
