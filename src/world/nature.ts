// What days and months grow: one grove for each day with an entry, one mountain for each month with one.
// Every spot is planned for all 366 days and 12 months from the start. Dates go in, places come out, and nothing moves later.
import { HOME, isClear, PATH_LINE, PLACE_ROUTES, PLAN, SHADE, TABLE, toLocal, type V3 } from "./plan";
import { clamp, FAN, height, noise2, rng, shoreDistance, smooth } from "./terrain";

// ---- Dates ----
export const LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const FIRST = LENGTHS.map((_, m) => LENGTHS.slice(0, m).reduce((a, b) => a + b, 0));
/** 0 to 365. February 29 always has its place, also in years without one. */
export const dayIndex = (date: string) => FIRST[+date.slice(5, 7) - 1] + +date.slice(8, 10) - 1;
export const monthOfIndex = (i: number) => { let m = 11; while (FIRST[m] > i) m--; return m; };
/** 2027 is the first year. The date alone decides, so an older entry added later moves nothing. */
export const yearIndex = (date: string) => { const y = +date.slice(0, 4) - 2027; return ((y % 4) + 4) % 4; };
const daysIn = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
/** How far a month's mountain has risen, 0 to 1. One day already lifts the land; a full month lifts all of it. */
export const riseOf = (days: number, month: string) => (days ? 0.13 + 0.87 * Math.pow(Math.min(1, days / daysIn(month)), 0.85) : 0);

// ---- Mountains ----
// Where each month's mountain stands, seen from the shore: degrees to the right, and metres away.
// Neighbouring months stand far apart, so that the range looks balanced however far the year has come.
export const PEAKS: { at: number; far: number; summit: number }[] = [
  { at: 5, far: 3640, summit: 1110 }, { at: 21, far: 1370, summit: 480 }, { at: -31, far: 720, summit: 350 }, { at: -1.5, far: 3130, summit: 1050 }, { at: 37, far: 590, summit: 370 }, { at: -21.5, far: 1450, summit: 565 },
  { at: 13, far: 1000, summit: 245 }, { at: -50, far: 600, summit: 170 }, { at: 29.5, far: 1410, summit: 690 }, { at: -16, far: 3290, summit: 1290 }, { at: 50, far: 540, summit: 290 }, { at: -9.5, far: 3290, summit: 1500 },
];
const CENTRES = PEAKS.map((p) => [(p.at * Math.PI) / 180, Math.log(p.far)]);
/** How much of the land in this direction and distance belongs to each month. Adds up to 1. */
export function shares(angle: number, far: number, out: Float32Array = new Float32Array(12)) {
  const l = Math.log(far); let sum = 0;
  for (let m = 0; m < 12; m++) { const a = (angle - CENTRES[m][0]) / 0.105, b = (l - CENTRES[m][1]) / 0.36; sum += out[m] = Math.exp(-(a * a + b * b) * 0.9) + 1e-9 / (1 + a * a + b * b); }
  for (let m = 0; m < 12; m++) out[m] /= sum;
  return out;
}
/** Second-year mountains are a higher range behind the first: the same rock seen in mirror, further away. */
export const BEHIND = { away: 1.55, taller: 1.72 };
/** How far each of the 12 mountains has risen, for the first range and the one behind it. */
export type Rise = [Float32Array, Float32Array];
export function risen(months: Iterable<[string, number]>): Rise {
  const out: Rise = [new Float32Array(12), new Float32Array(12)];
  for (const [month, days] of months) { const range = out[yearIndex(month) % 2], m = +month.slice(5, 7) - 1; range[m] = Math.max(range[m], riseOf(days, month)); }
  return out;
}

// ---- Groves ----
export type Grove = { x: number; z: number; y: number; tall: number; wide: number; turn: number; kind: "leaf" | "fir"; year: number; index: number };
type Seed = { x: number; z: number; tall: number; kind: Grove["kind"] };
const hash = (n: number, k: number) => rng(n * 7919 + k * 104729 + 71)();

// Around these points each month's groves gather, near ones first
const AROUND: [number, number][] = [[-7, -37], [35, -122], [-25, -62], [24, -156], [77, -106], [-38, -88], [36, -178], [-55, -128], [58, -152], [-55, -172], [92, -88], [-22, -20]];
// A few are chosen by hand: the first week, so that each of its trees can be seen from the shore, and old firs that shape the view
const CHOSEN: Record<number, Seed> = {
  0: { x: -6.5, z: -38.4, tall: 9.5, kind: "leaf" }, 1: { x: -3.1, z: -50.6, tall: 7.4, kind: "leaf" }, 2: { x: -22.5, z: -57.5, tall: 12, kind: "fir" }, 3: { x: -12.2, z: -61.6, tall: 10.5, kind: "leaf" }, 5: { x: 48, z: -141, tall: 19, kind: "fir" }, 6: { x: -30, z: -60, tall: 10, kind: "leaf" }, 4: { x: 62, z: -134, tall: 13, kind: "fir" },
  41: { x: 38, z: -146, tall: 27, kind: "fir" }, 66: { x: -22, z: -66, tall: 25, kind: "fir" }, 104: { x: 33, z: -156, tall: 23, kind: "fir" }, 158: { x: -28, z: -78, tall: 19, kind: "fir" }, 131: { x: 84, z: -118, tall: 14, kind: "fir" },
};
const fromLine = (x: number, z: number, a: readonly number[], b: readonly number[]) => { const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)); return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); };

// Where the camera stands to look at single pieces
const KEEP: [number, number, number][] = [[-12, -48.5, 9], [-15, -39, 3.5], [-25, -28, 5], [-29.5, -31, 3], [-13, -61, 3], [-6.4, -42, 3], [-8.8, -57.8, 4], [-16.5, -61, 2.5], [49.5, -119, 2.5], [70.5, -126, 2.5]];
/** May a tree stand here? Never in a place, on the path, in the way of the camera, or in front of a building. */
function free(x: number, z: number) {
  const far = Math.hypot(x, z);
  if (far > 214 || far < 9 || Math.abs(Math.atan2(x, -z)) > 1.12) return false;
  const off = shoreDistance(x, z);
  if (off < 1.6 || height(x, z) < 0.3 || height(x, z) > 26) return false;
  if (Object.entries(PLAN).some(([id, p]) => p.clear.some(([a, b, r]) => Math.hypot(x - a, z - b) < (id === "path" ? 2.7 : r)))) return false;
  if (Math.hypot(x - TABLE.x, z - TABLE.z) < 6.4 || SHADE.some(([a, b]) => Math.hypot(x - a, z - b) < 5)) return false;
  for (let i = 1; i < PATH_LINE.length; i++) if (fromLine(x, z, PATH_LINE[i - 1], PATH_LINE[i]) < 3.8) return false;
  if (KEEP.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) return false;
  for (const { tap, pose, way } of PLACE_ROUTES) {
    if (fromLine(x, z, [HOME[0], HOME[2]], [tap[0], tap[2]]) < 2.2) return false;
    if (fromLine(x, z, [pose.eye[0], pose.eye[2]], [pose.look[0], pose.look[2]]) < 2.4) return false;
    for (let i = 1; i < way.length; i++) if (fromLine(x, z, way[i - 1], way[i]) < 1.9) return false;
  }
  return true;
}

const SEEDS: Seed[] = (() => {
  const r = rng(366), found: { x: number; z: number; month?: number }[] = [], grid = new Map<string, number[]>(), cell = (v: number) => Math.floor(v / 9);
  const room = (x: number, z: number) => 4.3 + Math.min(3.4, Math.hypot(x, z) * 0.017) * (0.8 + noise2(x * 0.06, z * 0.06) * 0.5);
  const add = (x: number, z: number) => { const k = cell(x) + "," + cell(z); grid.set(k, [...(grid.get(k) ?? []), found.push({ x, z }) - 1]); };
  const near = (x: number, z: number) => { let best = 99; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of grid.get(cell(x) + i + "," + (cell(z) + j)) ?? []) best = Math.min(best, Math.hypot(found[k].x - x, found[k].z - z)); return best; };
  Object.values(CHOSEN).forEach((c) => add(c.x, c.z));
  const kept = found.length;
  for (let i = 0; i < 26000; i++) { const a = (r() - 0.5) * 2.24, d = 9 + Math.sqrt(r()) * 205, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (near(x, z) >= room(x, z) && free(x, z)) add(x, z); }
  const left = found.slice(kept), out: Seed[] = [];
  for (let m = 0; m < 12; m++) {
    const [cx, cz] = AROUND[m];
    // The first month begins where it can be seen
    const order = (p: { x: number; z: number }) => Math.hypot(p.x - cx, p.z - cz) + (m ? 0 : Math.max(0, Math.abs(Math.atan2(p.x, -p.z)) - 0.54) * 90);
    left.sort((p, q) => order(p) - order(q));
    for (let d = 0; d < LENGTHS[m]; d++) {
      const i = FIRST[m] + d;
      if (CHOSEN[i]) { out[i] = CHOSEN[i]; continue; }
      const p = left.shift();
      if (!p) throw new Error("There is no room for all the groves");
      const damp = noise2(p.x * 0.05 + 20, p.z * 0.05), size = hash(i, 1), kind = hash(i, 2) < (Math.hypot(p.x, p.z) < 62 ? 0.7 : 0.42) + damp * 0.2 ? "leaf" : "fir", low = Math.hypot(p.x, p.z) < 30 ? 0.6 : 1;
      out[i] = { x: p.x, z: p.z, kind, tall: (kind === "leaf" ? 5.5 + size * 6 : 8 + size * size * 13) * low };
    }
  }
  return out;
})();

/** The main tree of a day. The same day in a later year grows a younger tree beside the first. */
export function groveAt(index: number, year: number): Grove {
  const s = SEEDS[index], turn = hash(index, 3) * 6.3;
  let { x, z } = s, tall = s.tall;
  if (year) {
    // Beside the older tree, on the side with the most room, and always out of the way of places and the camera
    const start = hash(index, 4) * 6.3, reach = Math.min(2.6, 1.3 + s.tall * 0.1);
    let best = -1;
    for (let k = 0; k < 36; k++) {
      const a = start + year * 2.1 + k * 0.524, r = reach + Math.floor(k / 12) * 1.2, px = s.x + Math.cos(a) * r, pz = s.z + Math.sin(a) * r, score = (free(px, pz) ? 1 : 0) + (shoreDistance(px, pz) > 0.8 && height(px, pz) > 0.25 ? 0.5 : 0) - (Math.hypot(px + 5.1, pz + 50.1) < 1.3 || Math.hypot(px + 4, pz + 39.2) < 1.6 || Math.hypot(px + 3.2, pz + 48.4) < 1.4 ? 0.4 : 0) - k * 0.01;
      if (score > best) { best = score; x = px; z = pz; }
    }
    tall *= [1, 0.72, 0.58, 0.84][year];
  }
  return { x, z, y: height(x, z), tall, wide: 0.92 + hash(index, 5) * 0.26, turn: turn + year * 1.7, kind: hash(index, 6 + year) < 0.8 ? s.kind : s.kind === "leaf" ? "fir" : "leaf", year, index };
}
export const groveOf = (date: string) => groveAt(dayIndex(date), yearIndex(date));

/** The day whose grove is nearest, and how far away it is. Grass, flowers and bushes there belong to that day. */
export const nearestGrove = (() => {
  const size = 12, x0 = -240, z0 = -240, n = 42, grid: number[][] = Array.from({ length: n * n }, () => []);
  SEEDS.forEach((s, i) => grid[Math.floor((s.z - z0) / size) * n + Math.floor((s.x - x0) / size)].push(i));
  // The shore at your feet has no trees. Its grass and flowers arrive with a few days of the first month, half of them with the rest of it
  const feet = [4, 6, 9, 12, 17, 22];
  return (x: number, z: number) => {
    if (Math.hypot(x, z) < 12.5) return { index: feet[Math.floor(noise2(x * 0.22 + 3, z * 0.22 + 8) * 2.4 * 6) % 6], far: 8.5 };
    const u = Math.floor((x - x0) / size), v = Math.floor((z - z0) / size); let index = 0, best = 1e9;
    for (let ring = 0; ring < n; ring++) {
      if (best < (ring - 1) * size) break;
      for (let j = Math.max(0, v - ring); j <= Math.min(n - 1, v + ring); j++) for (let i = Math.max(0, u - ring); i <= Math.min(n - 1, u + ring); i++) {
        if (Math.max(Math.abs(i - u), Math.abs(j - v)) !== ring) continue;
        for (const k of grid[j * n + i]) { const d = Math.hypot(SEEDS[k].x - x, SEEDS[k].z - z); if (d < best) { best = d; index = k; } }
      }
    }
    return { index, far: best };
  };
})();

/** Which days of the year have grown, in any year, and how much of each month. */
export type Life = { days: Uint8Array; months: Float32Array };
export function lifeOf(dates: Iterable<string>): Life {
  const days = new Uint8Array(366), months = new Float32Array(12);
  for (const d of dates) days[dayIndex(d)] = 1;
  days.forEach((v, i) => { if (v) months[monthOfIndex(i)] += 1 / (LENGTHS[monthOfIndex(i)] - (monthOfIndex(i) === 1 ? 1 : 0)); });
  return { days, months: months.map((v) => Math.min(1, v)) };
}
/** Does something at this distance from its grove grow yet? Close by with the day itself, further out as the month fills. `rank` is 0 to 1. */
export const alive = (life: Life, index: number, far: number, rank: number) => (far < 7 + rank * 3 ? life.days[index] > 0 : rank < life.months[monthOfIndex(index)]);

// ---- Looking at them ----
export type Sight = { pose: { eye: V3; look: V3 }; via: V3[] };
const hitsWall = (e: V3) => Object.values(PLAN).some((p) => { const [x, y, z] = toLocal(p.at, p.turn, e); return p.walls.some(([a, b, c, i, j, k]) => Math.abs(x - a) < i + 0.5 && Math.abs(y - b) < j + 0.3 && Math.abs(z - c) < k + 0.5); });
/** Where to stand to see one day's tree: at its height, with the clearest line to it. */
export function groveSight(index: number, year: number): Sight {
  const g = groveAt(index, year), back = 3.2 + g.tall * 1.12, home = Math.atan2(HOME[0] - g.x, HOME[2] - g.z);
  let eye: V3 = [0, 2, 0], best = -1e9;
  for (let i = 0; i < 72; i++) {
    const k = i % 24, step = back * [1, 0.82, 1.2][Math.floor(i / 24)], turn = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26, a = home + turn, x = g.x + Math.sin(a) * step, z = g.z + Math.cos(a) * step, y = Math.max(0.2, height(x, z)) + 1.5 + g.tall * 0.09, e: V3 = [x, Math.max(y, g.y + 1), z];
    let score = -Math.abs(turn) * 0.8 - Math.floor(i / 24) * 0.3;
    if (hitsWall(e)) score -= 50;
    for (let t = 0; t < 1; t += 0.1) { const px = x + (g.x - x) * t, pz = z + (g.z - z) * t, n = nearestGrove(px, pz); if (n.index !== index && n.far < 1.5) score -= t < 0.05 ? 30 : 1.6; if (height(px, pz) > e[1] - 0.4) score -= 3; if (isClear(px, pz)) score -= 0.12; if (hitsWall([px, e[1], pz])) score -= 20; }
    // The last part of the flight comes down from above, and must stay clear of walls
    for (let t = 0.1; t < 1; t += 0.06) if (hitsWall([x * (0.78 + t * 0.22), (e[1] + 9) * (1 - t * t) + e[1] * t * t, z * (0.78 + t * 0.22)])) score -= 8;
    for (const t of [0.8, 0.86, 0.9, 0.93, 0.96, 0.98]) { const f = 0.78 + t * 0.22, n = nearestGrove(x * f, z * f); if (n.far < 1.4) score -= 5; }
    if (score > best) { best = score; eye = e; }
  }
  const far = Math.hypot(eye[0], eye[2]);
  // Fly over the lake and the treetops, then come down in front of the tree
  const over: V3[] = far < 16 ? [] : far < 46 ? [[eye[0] * 0.5 + (eye[0] < 0 ? 3 : 0), 3.4, eye[2] * 0.52]] : [[clamp(eye[0] * 0.3, -6, 14), 6, -30], [eye[0] * 0.78, Math.max(eye[1] + 9, 15), eye[2] * 0.78]];
  return { pose: { eye, look: [g.x, g.y + g.tall * 0.46, g.z] }, via: over };
}
/** A mountain is seen from high above the lake, over the roofs and treetops. */
export function peakSight(month: number, range: number, rise: number): Sight {
  const p = PEAKS[month], a = ((range ? -p.at : p.at) * Math.PI) / 180, far = p.far * (range ? BEHIND.away : 1), top = p.summit * (range ? BEHIND.taller : 1) * rise, eye: V3 = [2, 31, -24];
  return { pose: { eye, look: [Math.sin(a) * far, Math.max(12, top * 0.42), -Math.cos(a) * far] }, via: [[0.8, 9, -4]] };
}

// ---- The land with its mountains, as far as they have risen ----
type Heights = (x: number, z: number) => number;
/** `carved` is the finished range. What has not risen yet is low, bare, open land. */
export function valleyLand(carved: Heights, rise: Rise) {
  const part = new Float32Array(12);
  const up = (range: number, angle: number, far: number) => { shares(angle, far, part); let s = 0; for (let m = 0; m < 12; m++) s += part[m] * rise[range][m]; return s; };
  const mirrored = (a: number) => (Math.abs(a) > FAN.half ? Math.sign(a) * (2 * FAN.half - Math.abs(a)) : a);
  const any = rise[1].some((v) => v > 0);
  /** Height, how far the ground here has risen in each range, and how much the first range stands above the second. */
  return (x: number, z: number, h = carved(x, z)) => {
    const far = Math.hypot(x, z);
    if (far <= FAN.near) return { y: h, a: 1, b: 0, over: 999 };
    const angle = mirrored(Math.atan2(x, -z)), low = h < 3 ? h : 3 + 8 * (1 - Math.exp(-(h - 3) / 50)) + smooth(3, 40, h) * smooth(320, 2200, far) * (noise2(x * 0.0011 + 9, z * 0.0011) * 70 + noise2(x * 0.0041, z * 0.0041) * 22);
    const near = smooth(FAN.near, 275, far), a = 1 + (up(0, angle, far) - 1) * near, first = low + (h - low) * a;
    if (!any || far < 430) return { y: first, a, b: 0, over: 999 };
    const b = up(1, -angle, far / BEHIND.away) * smooth(430, 680, far), h2 = carved(Math.sin(-angle) * (far / BEHIND.away), -Math.cos(angle) * (far / BEHIND.away)) * BEHIND.taller, second = low + (h2 - low) * b;
    return { y: Math.max(first, second), a, b, over: first - second };
  };
}
