// Where everything stands in the valley, in metres, planned for all places at once so that it looks right empty,
// half-built and full. Pure numbers: entry number in, position out.
import { height, rng, shoreDistance } from "./terrain";
import type { PlaceId } from "./town";

export type V3 = [number, number, number];
export type Shape = "block" | "slab" | "book" | "chair" | "lamp" | "cord" | "post" | "candle" | "pane" | "sash" | "poster" | "plant" | "sapling" | "lantern" | "boat" | "plank";
/** `bent`: drawn as a bent plank on a boat, see `strake` in places.ts. */
export type Part = { bent?: true; shape: Shape; p: V3; s: V3; turn?: number; tilt?: number; roll?: number };
/** `focus` is what you tap, `eye` is where you stand to look at it. */
export type Spot = { focus: V3; eye: V3; via?: V3[]; parts: Part[] };
export type Pose = { eye: V3; look: V3 };
/** A wall in the place's own frame: centre and half size. */
export type Wall = [x: number, y: number, z: number, hx: number, hy: number, hz: number];
export type Place = {
  at: V3; turn: number;
  tap: V3; reach: number; // what to tap from afar, and how wide it is
  clear: [x: number, z: number, r: number][]; // no trees here, ever, so nothing disappears when a place arrives
  pose: Pose; via: V3[]; // the view of the place, and points on the way there
  inside?: { pose: Pose; via: V3[] };
  walls: Wall[];
  spot: (n: number, size: number) => Spot;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ground = (x: number, z: number) => Math.max(0, height(x, z));
export const toWorld = (at: V3, turn: number, [x, y, z]: V3): V3 => [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] + y, at[2] - x * Math.sin(turn) + z * Math.cos(turn)];
export const toLocal = (at: V3, turn: number, [x, y, z]: V3): V3 => { const a = x - at[0], b = z - at[2]; return [a * Math.cos(turn) - b * Math.sin(turn), y - at[1], a * Math.sin(turn) + b * Math.cos(turn)]; };
const facingHome = (x: number, z: number) => Math.atan2(-x, -z);
const chance = (n: number, k: number) => rng(n * 7919 + k * 104729 + 13)();

export const HOME: V3 = [0, 1.55, 0.2];
const PATH: [number, number][] = [[-4.6, -3.6], [-7.6, -6.4], [-10, -11], [-11.2, -17], [-11.4, -24], [-10.9, -31], [-10.6, -37], [-12.8, -41.5], [-14.4, -46.5], [-15.6, -54], [-18.5, -64], [-24.5, -76], [-31, -90], [-37, -108], [-42.5, -126], [-46.5, -146], [-46.5, -166], [-41.5, -182], [-37, -193]];
const CLIMB: [number, number][] = [[50.5, -112], [56, -112.5], [63.5, -112], [69, -115.5], [66, -119.5], [67.5, -124], [73, -122.5], [78, -126], [75, -130], [69.5, -129.5], [67, -134], [70, -136]];

function line(points: [number, number][]) {
  const ends = [0];
  for (let i = 1; i < points.length; i++) ends.push(ends[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return {
    length: ends[ends.length - 1],
    at(s: number): { x: number; z: number; turn: number } {
      let i = 1;
      while (i < points.length - 1 && ends[i] < s) i++;
      const t = (s - ends[i - 1]) / (ends[i] - ends[i - 1]), a = points[i - 1], b = points[i], c = points[Math.max(0, i - 2)], d = points[Math.min(points.length - 1, i + 1)];
      const cr = (k: 0 | 1) => 0.5 * (2 * a[k] + (b[k] - c[k]) * t + (2 * c[k] - 5 * a[k] + 4 * b[k] - d[k]) * t * t + (3 * a[k] - c[k] - 3 * b[k] + d[k]) * t * t * t);
      return { x: cr(0), z: cr(1), turn: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    },
  };
}
const path = line(PATH), climb = line(CLIMB);
const sunflower = (n: number, gap: number): [number, number] => [Math.cos(n * 2.39996) * gap * Math.sqrt(n + 0.4), Math.sin(n * 2.39996) * gap * Math.sqrt(n + 0.4)];
/** The first `count` spots of a sunflower that are fit to use. The list never depends on entries, so spots never move. */
function scattered(x: number, z: number, gap: number, ok: (x: number, z: number) => boolean) {
  const found: [number, number][] = []; let next = 0;
  return (n: number) => { while (found.length <= n && next < 60000) { const [a, b] = sunflower(next++, gap); if (ok(x + a, z + b)) found.push([x + a, z + b]); } const lap = Math.floor(n / found.length), [a, b] = found[n % found.length], [c, d] = lap ? sunflower(lap, gap * 0.42) : [0, 0]; return [a + c, b + d] as [number, number]; };
}

// ---- Library ----
export const LIBRARY = { at: [15, 3.1, -128] as V3, turn: 0.56 };
export const SHELF = { cases: 10, rows: 7, across: 38, rise: 0.385, gap: 0.066, base: 0.86 };
/** Book cases stand between the windows, on both sides of the aisle. The ones by the entrance fill first, eye level first. */
export function bookAt(n: number): { local: V3; side: number; caseX: number; front: number } {
  const per = SHELF.rows * SHELF.across, c = Math.floor(n / per) % SHELF.cases, front = Math.floor(n / per / SHELF.cases) % 2 ? -1 : 1, k = n % per, row = [2, 3, 1, 4, 0, 5, 6][Math.floor(k / SHELF.across)], col = k % SHELF.across, side = c % 2 ? 1 : -1;
  // The last pair of cases stands beside the entrance. When every front is full, the backs of the cases begin
  const caseX = c > 7 ? -8.34 : -4.17 + Math.floor(c / 2) * 4.17;
  return { local: [caseX - 0.2 * front, SHELF.base + row * SHELF.rise, side * (2.02 + col * SHELF.gap)], side, caseX, front };
}

// ---- Bridge: courses of stone from the piers up ----
export const BRIDGE = { at: [-13.5, 0, -196] as V3, turn: 0.1, length: 43, spans: 4, deck: (x: number) => 6.2 + 3.3 * Math.cos((x / 43) * Math.PI) };
export const ARCHES = (() => {
  const pier = 1.9, widths = Array.from({ length: 4 }, (_, i) => 1 + 0.42 * Math.sin(((i + 0.5) / 4) * Math.PI)), sum = widths.reduce((a, b) => a + b, 0), free = 43 - pier * 5;
  let x = -21.5 + pier;
  return widths.map((w) => { const span = (free * w) / sum, a = { mid: x + span / 2, half: span / 2, top: BRIDGE.deck(x + span / 2) - 1.15 }; x += span + pier; return a; });
})();
/** Each stone: [middle x, middle y, width]. Every course fills its pier from side to side, with the joints of one course over the stones of the last, so that nothing ever rests on air. */
export const STONES: V3[] = (() => {
  const list: V3[] = [], W = 1.5, H = 0.93;
  for (let j = 0; j < 11; j++) {
    const y = -0.35 + j * H, high = (y + H * 0.4 - 6.2) / 3.3, end = high > 1 ? 0 : Math.min(27.75, high < -1 ? 27.75 : (Math.acos(high) / Math.PI) * 43);
    let from = -end;
    const gaps = ARCHES.map((a) => { const up = Math.max(0, (y - 0.9) / (a.top - 0.9)), half = a.half * Math.sqrt(Math.max(0, 1.04 - up * up)); return [a.mid - half, a.mid + half]; }).filter(([l, r]) => r > l);
    for (const [l, r] of [...gaps, [end, end]]) {
      const wide = Math.min(l, end) - from, n = Math.round(wide / W), first = n > 1 && j % 2 ? 0.5 : 0;
      if (wide > 0.7) for (let i = 0, k = Math.max(1, n), at = from, one = wide / k; i < k + first * 2; i++) { const w = first && (i === 0 || i === k) ? one / 2 : one; list.push([at + w / 2, y, w - 0.08]); at += w; }
      from = Math.max(from, r);
    }
  }
  return list.map((p, i) => ({ p, i })).sort((a, b) => a.p[1] - b.p[1] || Math.abs(a.p[0]) - Math.abs(b.p[0]) || a.i - b.i).map((q) => q.p);
})();

// ---- Seats: two long tables, then stools under the trees ----
export const TABLE = { x: -6.4, z: -44.6, turn: 0.74, length: 8.4 };
const tableY = height(TABLE.x, TABLE.z);
const lampSpot = scattered(-8, -45, 0.92, (x, z) => Math.hypot(x + 6.5, z + 38.4) > 4.6 && Math.hypot(x - 1.5, z + 38) > 6.5 && Math.hypot(x + 10.6, z + 47.5) > 1 && Math.hypot(x + 17.5, z + 53) > 1 && shoreDistance(x, z) > -1.2 && Math.hypot(x + 8, z + 45) < 15);
/** How far the line from the table to (x, z) passes from the large tree beside it. */
const pastTree = (x: number, z: number) => { const dx = x + 4.6, dz = z + 43.4, t = Math.min(1, Math.max(0, (dx * -6 + dz * -4.1) / (dx * dx + dz * dz))); return Math.hypot(-6 - dx * t, -4.1 - dz * t); };
const stool = scattered(-15.5, -45, 1.05, (x, z) => pastTree(x, z) > 1.9 && z < -41.5 && Math.hypot(x + 13, z + 50) < 7.5 && shoreDistance(x, z) > 1.5 && Math.hypot(x - TABLE.x, z - TABLE.z) > 6 && Math.hypot(x + 10.6, z + 47.5) > 1.3 && Math.hypot(x + 17.5, z + 53) > 1.3 && Math.hypot(x + 12.8, z + 41.5) > 1.6 && Math.hypot(x + 14.4, z + 46.5) > 1.6 && Math.hypot(x + 27, z + 46) > 9 && Math.hypot(x + 24, z + 38) > 6);
const lantern = scattered(9, -37, 1.6, (x, z) => x > -0.5 && shoreDistance(x, z) < -2.6 && Math.hypot(x - 2, z + 13) > 6);
const mooring = scattered(27, -84, 1.95, (x, z) => shoreDistance(x, z) < -3 && z < -34 && z > -103 && x > 13 + (z + 103) * 0.12);
const tree = scattered(60, -98.5, 2.7, (x, z) => shoreDistance(x, z) > 5.5 && height(x, z) < 4 && Math.hypot(x - 52, z + 112) > 5 && x > 50 && Math.hypot(x - 62, z + 98) < 23);

// ---- Boats in the workshop: one under the roof, two beside it ----
export const HULLS: [number, number][] = [[0, 0.2], [9.8, 4.7], [9.8, -2.4]];
/** The skin of a boat: x along the keel from -2.6 to 2.6, `up` 0 at the keel and 1 at the top. Gives height, and distance from the middle. */
export const hullAt = (x: number, up: number): [number, number] => { const t = x / 5.2; return [0.62 + up * 0.92 + t * t * 1.1 * up, (0.09 + 0.89 * Math.sqrt(up)) * Math.max(0.04, 1 - 3.85 * t * t)]; };

const standing = (x: number, z: number, y = ground(x, z)): V3 => [x, y, z];
function place(at: V3, turn: number, p: Omit<Place, "at" | "turn">): Place { return { at, turn, ...p }; }
const home = (x: number, z: number, dy = 0) => ({ at: [x, ground(x, z) + dy, z] as V3, turn: facingHome(x, z) });
const local = (at: V3, turn: number) => (p: V3) => toWorld(at, turn, p);

const lib = local(LIBRARY.at, LIBRARY.turn);
const reading = home(29.5, -114.5, 0.35), r = local(reading.at, reading.turn);
const shop = home(39, -108.5, 0.3), w = local(shop.at, shop.turn);
const house = home(57.5, -123.5, 0.3), h = local(house.at, house.turn);
const cinema = home(-27, -46), c = local(cinema.at, cinema.turn);
const garden = home(-16.5, -30), g = local(garden.at, garden.turn);
/** Each garden bed lies level, just above the highest ground under it: [middle x, middle z, top of the soil], measured from the garden. */
export const BEDS: V3[] = [0, 1, 2, 3, 4, 5].map((i) => {
  const x = i % 2 ? 2.8 : -2.8, z = 1.2 - Math.floor(i / 2) * 2.7;
  return [x, z, Math.max(...[-2.6, 0, 2.6].flatMap((a) => [-1, 0, 1].map((b) => { const q = g([x + a, 0, z + b]); return ground(q[0], q[2]); }))) - garden.at[1] + 0.07];
});
const bridge = local(BRIDGE.at, BRIDGE.turn), summit = standing(73.5, -138);

export const PLAN: Record<PlaceId, Place> = {
  library: place(LIBRARY.at, LIBRARY.turn, {
    tap: lib([-1, 7, 0]), reach: 13, clear: [[18, -132, 33]],
    pose: { eye: lib([-31, 5.5, 12]), look: lib([-4, 6.5, 1]) }, via: [[4.5, 3.4, -50]],
    inside: { pose: { eye: lib([-9.6, 2.75, 0.35]), look: lib([-3.4, 1.95, -1.6]) }, via: [lib([-20, 6.15, 2.2]), lib([-13.6, 6.04, 0.68]), lib([-11.9, 5.6, 0.66])] },
    walls: [[-12, 0, -4.2, 0.6, 14, 1.5], [-12, 0, 4.2, 0.6, 14, 1.5], [-12, -1.6, 0, 0.6, 3.4, 5.7], [-12, 15.2, 0, 0.6, 2.7, 5.7], [0, 3, -5.4, 12.5, 7, 0.5], [0, 3, 5.4, 12.5, 7, 0.5], [0, -1.8, 0, 12.5, 2.2, 5.7], [-1, -1.9, 10.4, 16.6, 1.6, 2.7]],
    spot: (n, size) => {
      const b = bookAt(n), tall = lerp(0.2, 0.31, size), thick = lerp(0.026, 0.058, size), y = b.local[1];
      return { focus: lib([b.local[0], y + tall / 2, b.local[2]]), eye: lib([b.local[0] - 1.05 * b.front, y + 0.25, b.local[2] * 0.82]), parts: [{ shape: "book", p: lib([b.local[0], y + tall / 2, b.local[2]]), s: [lerp(0.15, 0.21, size), tall, thick], turn: LIBRARY.turn + (b.front < 0 ? Math.PI : 0) }] };
    },
  }),
  reading: place(reading.at, reading.turn, {
    tap: r([0, 2.5, 0]), reach: 4.4, clear: [[29.5, -114.5, 9]],
    pose: { eye: r([-1.6, 1.9, 13]), look: r([0, 1.7, 0]) }, via: [[9, 3, -60]],
    walls: [[-3.4, 1.4, 0, 0.2, 2, 3], [3.4, 1.4, 0, 0.2, 2, 3], [0, 1.4, -2.9, 3.4, 2, 0.2]],
    spot: (n, size) => {
      const side = Math.floor(n / 26) % 2 ? 1 : -1, row = [2, 3, 1, 4, 0, 5][Math.floor(n / 52) % 6], col = n % 26, tall = lerp(0.18, 0.29, size), deep = Math.floor(n / 312) * 0.24;
      const p: V3 = [side * (1.35 + col * 0.063), 0.32 + row * 0.36 + tall / 2, -2.42 + deep];
      return { focus: r(p), eye: r([p[0] * 0.86, p[1] + 0.22, p[2] + 1.15]), parts: [{ shape: "book", p: r(p), s: [lerp(0.14, 0.2, size), tall, lerp(0.026, 0.055, size)], turn: reading.turn - Math.PI / 2 }] };
    },
  }),
  bridge: place(BRIDGE.at, BRIDGE.turn, {
    tap: bridge([0, 4, 0]), reach: 18, clear: [[-13.5, -196, 27], [-45, -197, 12], [18, -198, 12]],
    pose: { eye: [-7, 4.2, -153], look: bridge([-1, 4.4, 0]) }, via: [[5, 3.6, -58], [-9, 4.6, -112]], walls: [],
    spot: (n, size) => {
      const rows = STONES.length, over = n - rows, side = over % 2 ? 1 : -1, x = -25.5 + (Math.floor(over / 2) % 46) * 1.14, layer = Math.floor(over / 92);
      const p: V3 = over < 0 ? [STONES[n][0], STONES[n][1], 0] : [x, BRIDGE.deck(x) + 0.3 + layer * 0.5, side * 2.05];
      return { focus: bridge([p[0], p[1], 2.2]), eye: bridge([p[0] * 0.97, Math.max(1.4, p[1] + 0.5), 7.6]), parts: [{ shape: "block", p: bridge(p), s: over < 0 ? [STONES[n][2], 0.87, lerp(3.4, 4.5, size)] : [1.08, 0.46, lerp(0.28, 0.5, size)], turn: BRIDGE.turn }] };
    },
  }),
  workshop: place(shop.at, shop.turn, {
    tap: w([0, 2.6, 0]), reach: 5.4, clear: [[39, -108.5, 10], [48, -101.5, 4.5]],
    pose: { eye: w([-4.6, 2.2, 13.5]), look: w([0, 1.5, 0]) }, via: [[12, 3, -58]],
    walls: [[-4.5, 1.4, 0, 0.2, 2, 3.5], [4.5, 1.4, 0, 0.2, 2, 3.5], [0, 1.4, -3.5, 4.5, 2, 0.2]],
    spot: (n, size) => {
      // Boats, built plank by plank from the keel up. After three, timber for the next ones is stacked at the back
      const hull = Math.floor(n / 64);
      if (hull > 2) { const k = n - 192, row = Math.floor(k / 16), p: V3 = [-3.7 + (k % 16) * 0.48, 0.1 + (row % 9) * 0.13, -2.7 + Math.floor(row / 9) * 0.3]; return { focus: w(p), eye: w([p[0], p[1] + 0.8, p[2] + 2.2]), parts: [{ shape: "plank", p: w(p), s: [0.44, 0.1, lerp(0.5, 1.2, size)], turn: shop.turn }] }; }
      const k = n % 64, strake = Math.floor(k / 8), side = k % 2 ? 1 : -1, along = Math.floor((k % 8) / 2), t = (along + 0.5) / 4 - 0.5, [cx, cz] = HULLS[hull], [y, wide] = hullAt(t * 5.2, (strake + 0.5) / 8), p: V3 = [cx + t * 5.2, y, cz + side * wide];
      return { focus: w(p), eye: w([p[0] * 0.9 + cx * 0.1, p[1] + 0.75, p[2] + (side > 0 ? 2.3 : 3.1)]), parts: [{ bent: true, shape: "plank", p: w(p), s: [1.3, 0.15, lerp(0.02, 0.055, size)], turn: shop.turn }] };
    },
  }),
  table: place([TABLE.x, tableY, TABLE.z], TABLE.turn, {
    tap: [TABLE.x, tableY + 1.6, TABLE.z], reach: 5.5, clear: [],
    pose: { eye: [1.6, 2.2, -36.6], look: [-6.6, 1.9, -45] }, via: [[3.4, 2.2, -20]], walls: [],
    spot: (n, size) => {
      const [lx, lz] = lampSpot(n), top = tableY + 3.1 + chance(n, 1) * 2, bulb = lerp(0.1, 0.26, size), seats = 22, t = Math.floor(n / seats), at: V3 = [TABLE.x + [0, 2.35][Math.min(t, 1)], tableY, TABLE.z + [0, 2.55][Math.min(t, 1)]];
      const parts: Part[] = [{ shape: "lamp", p: [lx, top, lz], s: [bulb, bulb * 0.92, bulb] }, { shape: "cord", p: [lx, top + bulb + 0.45, lz], s: [0.012, 0.9, 0.012] }];
      let seat: V3, turn: number;
      if (t < 2) { const k = n % seats, side = k % 2 ? 1 : -1; seat = toWorld(at, TABLE.turn, [-3.7 + Math.floor(k / 2) * 0.74, 0, side * (0.82 + chance(n, 2) * 0.24)]); turn = TABLE.turn + (side > 0 ? 0 : Math.PI) + (chance(n, 3) - 0.5) * 0.7; seat[1] = ground(seat[0], seat[2]); }
      else { const [x, z] = stool(n - seats * 2); seat = standing(x, z); turn = chance(n, 3) * 6.3; }
      parts.push({ shape: "chair", p: seat, s: [1, lerp(0.86, 1.12, size), 1], turn });
      // The first tree stands on the cape in between, so the way to the far seats goes round behind it, over the table
      return { via: seat[0] < -4.4 ? [[0.6, tableY + 2.3, -41.4], [-4.6, tableY + 2.5, -43.4]] : undefined, focus: [seat[0], seat[1] + 0.6, seat[2]], eye: [lerp(seat[0], 1.6, 0.24) + 0.2, seat[1] + 1.55, lerp(seat[2], -36.6, 0.24) + 0.4], parts };
    },
  }),
  house: place(house.at, house.turn, {
    tap: h([0, 4, 0]), reach: 6, clear: [[57.5, -123.5, 8.5], [51, -112, 7]],
    pose: { eye: h([-3, 4.6, 21]), look: h([0, 3.2, 0]) }, via: [[17, 4, -58]],
    walls: [[0, 3, 0, 4.7, 5, 3.4]],
    spot: (n, size) => {
      if (n < 10) { const p: V3 = [-3.6 + (n % 5) * 1.8, n < 5 ? 1.75 : 4.05, 3.33]; return { focus: h(p), eye: h([p[0], p[1] + 0.2, p[2] + 3.2]), parts: [{ shape: "pane", p: h(p), s: [lerp(0.6, 0.95, size), lerp(0.9, 1.35, size), 0.06], turn: house.turn }] }; }
      const k = n - 10, row = Math.floor(k / 34), x = -5.6 + (k % 34) * 0.34, z = 5.4 + row * 0.62, p = h([x, 0, z]), y = Math.max(ground(p[0], p[2]) + 0.02, 0) + 0.42, tall = lerp(0.08, 0.3, size);
      return { focus: [p[0], y + tall / 2, p[2]], eye: h([x, y - house.at[1] + 0.55, z + 1.7]), parts: [{ shape: "candle", p: [p[0], y + tall / 2, p[2]], s: [0.05 + size * 0.03, tall, 0.05 + size * 0.03] }, { shape: "block", p: [p[0], y - 0.24, p[2]], s: [0.32, 0.46, 0.3], turn: house.turn }] };
    },
  }),
  path: place(standing(-9, -20), 0, {
    tap: [-10.6, 0.9, -19], reach: 3.6, clear: PATH.map(([x, z]) => [x, z, 5]),
    pose: { eye: [-3.6, 2.6, -5.4], look: [-11.4, 0.5, -20] }, via: [], walls: [],
    spot: (n, size) => {
      const step = 0.92, lane = Math.floor((n * step) / path.length), a = path.at((n * step) % path.length + 0.4), nx = Math.cos(a.turn), nz = -Math.sin(a.turn), x = a.x + nx * lane * 1.25, z = a.z + nz * lane * 1.25, y = Math.max(0.12, height(x, z)), side = n % 2 ? 1 : -1, tall = lerp(0.28, 0.95, size), px = x + nx * side * 0.78, pz = z + nz * side * 0.78, py = Math.max(0.05, height(px, pz));
      const via: V3[] = []; for (let s = 14; s < ((n * step) % path.length) - 7; s += 9) { const q = path.at(s); via.push([q.x, Math.max(0.3, height(q.x, q.z)) + 2.3, q.z]); }
      return { via, focus: [px, py + tall * 0.7, pz], eye: [px + 1.3 + (z > -8 ? 0.4 : 0), Math.max(py, 0.4) + 1.35, pz + 1.9], parts: [{ shape: "slab", p: [x, y + 0.02, z], s: [lerp(0.8, 1.2, size), 0.11, step * 0.94], turn: a.turn }, { shape: "post", p: [px, py + tall / 2 - 0.05, pz], s: [0.11 + size * 0.07, tall + 0.1, 0.11 + size * 0.07], turn: a.turn + 0.3 }] };
    },
  }),
  steps: place(standing(66, -122), 0, {
    tap: [67.5, 12, -124], reach: 8, clear: CLIMB.map(([x, z]) => [x, z, 3.4]),
    pose: { eye: [47, 9, -93], look: [66, 11.5, -122] }, via: [[17, 5, -56]], walls: [],
    spot: (n, size) => {
      const step = 0.42, lane = Math.floor((n * step) / climb.length), s = (n * step) % climb.length, a = climb.at(s), wide = lerp(0.95, 1.7, size), x = a.x + Math.cos(a.turn) * lane * 1.6, z = a.z - Math.sin(a.turn) * lane * 1.6, y = height(x, z) + 0.12, lit = n % 6 === 0;
      const parts: Part[] = [{ shape: "slab", p: [x, y, z], s: [wide, 0.34, step * 1.1], turn: a.turn }];
      if (lit) { const lx = x + Math.cos(a.turn) * 1.05, lz = z - Math.sin(a.turn) * 1.05, ly = height(lx, lz); parts.push({ shape: "post", p: [lx, ly + 0.45, lz], s: [0.08, 1, 0.08] }, { shape: "lamp", p: [lx, ly + 1.05, lz], s: [0.13, 0.15, 0.13] }); }
      const hx = x - 57.5, hz = z + 123.5, hd = Math.hypot(hx, hz), by = hd < 13; // near the house, stand on the side away from it
      return { focus: [x, y + 0.15, z], eye: by ? [x + (hx / hd) * 3.2, y + 2.2, z + (hz / hd) * 3.2] : [x - 1.5, y + 2, z + 3], via: z < -113 ? [[60, 23, -107]] : [], parts };
    },
  }),
  cinema: place(cinema.at, cinema.turn, {
    tap: c([0, 2.6, 0]), reach: 5, clear: [[-27, -46, 12], [-24, -38, 6]],
    pose: { eye: c([2.4, 2.1, 14.5]), look: c([-0.4, 2.2, 0]) }, via: [[-3, 3.2, -11], [-9.5, 3.8, -24]],
    walls: [[0, 2.7, 0, 3.5, 2.1, 0.2]],
    spot: (n, size) => {
      const board = Math.floor(n / 21), k = n % 21, side = board % 2 ? 1 : -1, pair = Math.floor(board / 2), x = side * (4.2 + (k % 7) * 0.66), z = pair * 2.1 + (k % 7) * 0.42, y = 0.95 + Math.floor(k / 7) * 0.82, tall = lerp(0.5, 0.74, size), turn = cinema.turn - side * 0.56, q = c([x, 0, z]), p: V3 = [q[0], Math.max(cinema.at[1] - 0.2, ground(q[0], q[2])) + y, q[2]];
      return { focus: p, eye: [p[0] + Math.sin(turn) * 1.9, p[1] + 0.12, p[2] + Math.cos(turn) * 1.9], parts: [{ shape: "poster", p, s: [tall * 0.7, tall, 0.025], turn }] };
    },
  }),
  garden: place(garden.at, garden.turn, {
    tap: g([0, 0.7, 0]), reach: 3.6, clear: [[-16.5, -30, 8]],
    pose: { eye: g([4.4, 2.5, 7.6]), look: g([0, 0.4, -0.6]) }, via: [[-3, 3, -11]], walls: [],
    spot: (n, size) => {
      const bed = Math.floor(n / 40), k = n % 40, col = bed % 2, row = Math.floor(bed / 2), x = (col ? 0.55 : -5.05) + (k % 10) * 0.5 + (chance(n, 1) - 0.5) * 0.1, z = 1.9 - row * 2.7 - Math.floor(k / 10) * 0.46, q = g([x, 0, z]), y = bed < BEDS.length ? garden.at[1] + BEDS[bed][2] : ground(q[0], q[2]), tall = lerp(0.16, 0.85, size);
      return { focus: [q[0], y + tall * 0.6, q[2]], eye: g([x + 0.35, y - garden.at[1] + tall * 0.6 + 0.75, z + 1.6]), parts: [{ shape: "plant", p: [q[0], y, q[2]], s: [tall * 0.62, tall, tall * 0.62], turn: chance(n, 2) * 6.3 }] };
    },
  }),
  lakeside: place([9, 0, -36], 0, {
    tap: [9, 0.6, -36], reach: 4, clear: [],
    pose: { eye: [3.2, 1.7, -15], look: [8.6, 0.3, -36] }, via: [], walls: [],
    spot: (n, size) => { const [x, z] = lantern(n), b = lerp(0.2, 0.46, size); return { focus: [x, b, z], eye: [x - 0.5, 0.85 + b, z + 2.1], parts: [{ shape: "lantern", p: [x, 0.03 + b * 0.62, z], s: [b, b * 1.25, b], turn: chance(n, 1) * 6.3 }] }; },
  }),
  orchard: place(standing(60, -98.5), 0, {
    tap: [60, 3, -99], reach: 6, clear: [[62, -98, 26]],
    pose: { eye: [47, 4.4, -84], look: [60, 2, -99] }, via: [[17, 4, -50]], walls: [],
    spot: (n, size) => { const [x, z] = tree(n), y = ground(x, z), tall = lerp(1.3, 3.9, size); return { focus: [x, y + tall * 0.65, z], eye: [x - 2.6, y + tall * 0.6 + 0.8, z + tall * 0.6 + 2.6], parts: [{ shape: "sapling", p: [x, y, z], s: [tall, tall, tall], turn: chance(n, 1) * 6.3 }] }; },
  }),
  boats: place([25, 0, -86], 0, {
    tap: [26, 0.8, -88], reach: 6, clear: [],
    pose: { eye: [14, 3, -66], look: [26, 0.4, -88] }, via: [[9, 2.6, -36]], walls: [],
    spot: (n, size) => { const [x, z] = mooring(n), L = lerp(1.6, 3.6, size); return { focus: [x, 0.35, z], eye: [x - 2.4, 2, z + 3.6], parts: [{ shape: "boat", p: [x, 0.02, z], s: [L, L, L], turn: chance(n, 1) * 6.3 }] }; },
  }),
  tower: place(summit, 0, {
    tap: [summit[0], summit[1] + 3, summit[2]], reach: 4, clear: [[summit[0], summit[2], 8]],
    pose: { eye: [59, summit[1] + 8, -116], look: [summit[0], summit[1] + 3.4, summit[2]] }, via: [[20, 8, -58]],
    walls: [[0, 7, 0, 2.2, 8, 2.2]],
    spot: (n, size) => { const ring = Math.floor(n / 12), a = ((n % 12) + (ring % 2) / 2) * (Math.PI / 6) - 2.2, R = 2.7 - Math.min(ring, 26) * 0.02, x = summit[0] + Math.cos(a) * R, z = summit[2] + Math.sin(a) * R, y = summit[1] + 1.5 + ring * 0.44, from = 2.16, by = Math.atan2(Math.sin(a - from), Math.cos(a - from)), via = Array.from({ length: Math.floor(Math.abs(by) / 0.6) }, (_, i): V3 => { const b = from + Math.sign(by) * i * 0.6; return [summit[0] + Math.cos(b) * 7, y + 2.4, summit[2] + Math.sin(b) * 7]; }); return { via, focus: [x, y, z], eye: [summit[0] + Math.cos(a) * (R + 3), Math.max(y + 0.6, height(summit[0] + Math.cos(a) * (R + 3), summit[2] + Math.sin(a) * (R + 3)) + 1.2), summit[2] + Math.sin(a) * (R + 3)], parts: [{ shape: "block", p: [x, y, z], s: [1.36, 0.42, lerp(0.4, 0.78, size)], turn: -a - Math.PI / 2 }] }; },
  }),
};

/** The two trees the lamps hang from. They belong to the friends' table and come with it: x, z, height, turn, width. */
export const SHADE: Tree[] = [[-10.6, -47.5, 17, 0.6, 1.08], [-17.5, -53, 12.5, 2.4, 1.05]];
type Tree = [x: number, z: number, tall: number, turn: number, wide: number];

/** Trees keep out of every planned place from the start. */
export const isClear = (x: number, z: number) => Object.values(PLAN).some((p) => p.clear.some(([a, b, q]) => (x - a) * (x - a) + (z - b) * (z - b) < q * q));

/** The floors of the buildings, half as wide and half as deep. No bush ever stands there, and grass gives way when the building comes. */
const FLOORS: [PlaceId, number, number][] = [["reading", 4.4, 4.1], ["workshop", 5.6, 4.5], ["house", 5.6, 4.6]];
export const onFloor = (x: number, z: number, built?: string) => FLOORS.some(([id, a, b]) => { if (built !== undefined && !built.includes(id)) return false; const [u, , v] = toLocal(PLAN[id].at, PLAN[id].turn, [x, 0, z]); return Math.abs(u) < a && Math.abs(v) < b; });

/** What must stay open: the view of each place from the shore, and the way the camera flies to it, as points on the ground. */
/** The walking path as a line on the ground. */
export const PATH_LINE = PATH;
export const PLACE_ROUTES = Object.values(PLAN).map((p) => ({ tap: p.tap, pose: p.pose, way: [[HOME[0], HOME[2]], ...p.via.map((v) => [v[0], v[2]]), [p.pose.eye[0], p.pose.eye[2]]] }));

/** Contact shadows are drawn into one picture: left half for the near shore, right half for the bank by the table. x, z, width, depth. */
export const CONTACT = { near: [-8, -16, 16, 16], table: [-24, -64, 32, 32] } as const;
/** The part of the ground whose green is mapped, one point for each metre. */
export const LIFE = { x: -128, z: -240, w: 256, d: 256 };
