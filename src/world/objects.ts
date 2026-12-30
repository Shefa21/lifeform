// The small picture of what an entry became, for Today. No graphics here: only which picture, and how large.
import { sizeOf, type PlaceId } from "./town";

/** The colours of the library's books, twelve kinds of cloth. */
export const CLOTHS = 12;
export const clothOf = (piece: number) => (piece * 7 + Math.floor(piece / 5) * 3) % CLOTHS;
/** How many different ones there are of each. Which one an entry gets follows from its piece, as in the World. */
export const VARIANTS = { cloth: CLOTHS, book: 7, chair: 5, boat: 5, poster: 4, plant: 3, sapling: 2, stone: 1, plank: 1, window: 1, candle: 1, path: 1, step: 1, lantern: 1, block: 1 } as const;
export type Picture = keyof typeof VARIANTS;

/** The same sums the World paints with: every piece has its own shade, from .82 to 1.18, and the colour follows from the shade. */
export const tintOf = (piece: number) => 0.82 + ((piece * 0.618) % 1) * 0.36;
const share = (piece: number) => (tintOf(piece) * 7.31) % 1;
/** A shade that lands in the middle of colour `i` out of `n`, for the photographer. */
export const tintFor = (i: number, n: number) => (6 + (i + 0.5) / n) / 7.31;

const steps = (v: number, ends: number[]) => ends.filter((e) => v >= e).length;
export function pictureOf(place: PlaceId | null, piece: number | null): string {
  if (!place || piece === null) return "sapling-0"; // its day's tree
  const id = share(piece), of = (name: Picture, i = 0) => `${name}-${i}`, leafy = (n: number) => Math.floor(((piece * 0.618) % 1) * n * 0.999);
  switch (place) {
    case "library": return of("cloth", clothOf(piece));
    case "reading": return of("book", Math.min(6, Math.floor(id / 0.14)));
    case "table": return of("chair", steps((id * 5) % 1, [0.2, 0.38, 0.58, 0.74]));
    case "boats": return of("boat", steps((id * 5) % 1, [0.2, 0.38, 0.58, 0.74]));
    case "cinema": return of("poster", Math.floor(id * 4));
    case "garden": return of("plant", leafy(3));
    case "orchard": return of("sapling", leafy(2));
    case "house": return of(piece < 10 ? "window" : "candle");
    case "bridge": return of("stone");
    case "workshop": return of("plank");
    case "path": return of("path");
    case "steps": return of("step");
    case "lakeside": return of("lantern");
    case "tower": return of("block");
  }
}
/** From 0.62 for an entry without minutes to 1 for three hours or more. */
export const scaleOf = (minutes: number | null) => 0.62 + 0.38 * sizeOf(minutes);
