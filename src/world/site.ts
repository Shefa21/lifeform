// Buildings that are still going up. Walls grow course by course with their window holes left open, timber stands before it is
// covered, and scaffolding follows the walls. No glass, lamps or furniture until there is a roof. All in each place's own metres.
import { type BufferGeometry, ConeGeometry, CylinderGeometry } from "three";
import { hewn, Works } from "./built";
import { benches, boatFrame, bookcase, hoards, skin } from "./places";
import { PLAN, toLocal, toWorld } from "./plan";
import { terrace, type V3 } from "./shapes";
import { height, rng } from "./terrain";
import type { PlaceId } from "./town";

type Flat = [x: number, z: number];
/** An opening in a wall: its middle along the wall, its width, and from which height to which. */
type Hole = [at: number, wide: number, from: number, to: number];
const COURSE = 0.3;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Where every stretch of a wall ends when it has been built up to `now`. Masons raise the corners first, then fill in between. */
export function stretches(L: number, now: number, full: (s: number) => number, holes: Hole[], seed: number) {
  const r = rng(seed), cuts = [0, L, ...holes.flatMap(([a, w]) => [a - w / 2, a + w / 2])].sort((a, b) => a - b), out: { from: number; to: number; top: number; hole?: Hole }[] = [];
  let ahead = Math.floor(r() * 2); // courses ahead of the rest, changing by one now and then, as if laid in turns
  for (let c = 0; c < cuts.length - 1; c++) {
    const from = cuts[c], long = cuts[c + 1] - from, hole = holes.find(([a, w]) => Math.abs(from + long / 2 - a) < w / 2), n = hole ? 1 : Math.max(1, Math.round(long / 0.75));
    for (let i = 0; i < n; i++) {
      const a = from + (long * i) / n, b = from + (long * (i + 1)) / n, m = (a + b) / 2, corner = clamp(1 - Math.min(m, L - m) / 2.6), turn = r();
      if (turn < 0.3) ahead = Math.max(0, Math.min(2, ahead + (r() < 0.5 ? 1 : -1)));
      out.push({ from: a, to: b, top: Math.min(full(m), now + Math.max(ahead, Math.floor(corner * 3.4)) * COURSE), hole });
    }
  }
  return out;
}

function wall(k: Works, a: Flat, b: Flat, thick: number, base: number, now: number, full: (s: number) => number, holes: Hole[], seed: number) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), turn = -Math.atan2(dz, dx), r = rng(seed + 9);
  const put = (from: number, to: number, y0: number, y1: number, deep = thick) => { if (y1 > y0 + 0.02) { const m = (from + to) / 2 / L; k.box(to - from, y1 - y0, deep, [a[0] + dx * m, (y0 + y1) / 2, a[1] + dz * m], [0, turn, 0]); } };
  for (const { from, to, top, hole } of stretches(L, now, full, holes, seed)) {
    k.of("rubble");
    if (!hole) { put(from, to, base, top); if (top < full((from + to) / 2) - 0.2 && r() < 0.16) { const w = 0.28 + r() * 0.2, at = from + (to - from - w) * r(); put(at, at + w, top, top + 0.13 + r() * 0.08, thick * 0.7); } continue; }
    const [, , sill, head] = hole;
    put(from, to, base, Math.min(sill, top));
    if (top >= sill) { k.of("stone"); put(from - 0.12, to + 0.12, sill - 0.14, sill, thick + 0.14); }
    if (now > head + 0.3) { put(from - 0.2, to + 0.2, head, head + 0.26, thick + 0.06); k.of("rubble"); put(from, to, head + 0.26, top); }
  }
}

/** Poles, ledgers and planks along a wall, one lift for every 1.9 metres it has reached, with ladders between. `out`: which way is away from the wall. */
function scaffold(k: Works, a: Flat, b: Flat, out: Flat, ground: number, floor: number, now: number) {
  const lifts = Math.floor((now - floor) / 1.9), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), turn = -Math.atan2(dz, dx), n = Math.max(1, Math.round(L / 2.1)), top = floor + lifts * 1.9;
  if (lifts < 1) return;
  const at = (s: number, away: number, y: number): V3 => [a[0] + dx * s + out[0] * away, y, a[1] + dz * s + out[1] * away];
  k.of("timber");
  for (let i = 0; i <= n; i++) for (const away of [0.2, 1.25]) { const high = top + (away > 1 ? 1.25 : 0.35) + ((i * 7) % 3) * 0.12 - ground; k.add(new CylinderGeometry(0.045, 0.06, high, 7), at(i / n, away, ground + high / 2)); }
  for (let l = 1; l <= lifts; l++) {
    const y = floor + l * 1.9;
    for (const away of [0.2, 1.25]) k.box(L + 0.5, 0.09, 0.09, at(0.5, away, y - 0.14), [0, turn, 0]);
    for (let i = 0; i <= n; i++) k.box(0.08, 0.08, 1.35, at(i / n, 0.72, y - 0.06), [0, turn, 0]);
    for (let i = 0; i < n; i++) for (let p = 0; p < 4; p++) k.box(L / n + 0.16, 0.04, 0.225, at((i + 0.5) / n + ((p * 5 + i) % 3 - 1) * 0.012, 0.34 + p * 0.25, y + (i % 2) * 0.03), [0, turn, 0]);
    if (l === lifts) k.box(L + 0.2, 0.07, 0.07, at(0.5, 1.3, y + 0.95), [0, turn, 0]);
    // A ladder up to this lift, on alternate ends
    const s = l % 2 ? 0.12 : 0.88, low = l === 1 ? Math.max(ground, floor - 1.2) : y - 1.9, rise = y + 0.8 - low;
    for (const e of [-0.2, 0.2]) { const q = at(s, 1.72, low + rise / 2); k.box(0.06, Math.hypot(rise, 0.6), 0.05, [q[0] + (dx / L) * e, q[1], q[2] + (dz / L) * e], [Math.atan2(out[1] * 0.6, rise) * -1, 0, Math.atan2(out[0] * 0.6, rise)]); }
    for (let i = 1; i < rise / 0.32; i++) { const h = (i * 0.32) / rise; k.box(0.42, 0.035, 0.035, at(s, 2.02 - h * 0.6, low + i * 0.32), [0, turn, 0]); }
  }
  for (let i = 0; i < n; i += 2) { const q = at((i + 0.5) / n, 1.32, (floor + top) / 2), wide = L / n, high = top - floor; k.box(Math.hypot(wide, high), 0.06, 0.05, q, [0, turn, Math.atan2(high, wide)]); }
}

/** Rafters go up pair by pair once the walls are ready, then the battens the slates will hang on. `along`: the ridge runs along x, otherwise along z. */
function rafters(k: Works, along: boolean, L: number, W: number, eave: number, ridge: number, part: number) {
  const n = Math.max(3, Math.round(L / 1.5)), up = Math.ceil(clamp(part * 1.5) * (n + 1)), run = Math.hypot(W / 2 + 0.3, ridge - eave), tilt = Math.atan2(ridge - eave, W / 2), at = (x: number, y: number, z: number): V3 => (along ? [x, y, z] : [z, y, x]);
  if (part <= 0) return;
  k.of("sawn");
  for (let i = 0; i < up; i++) {
    const x = -L / 2 + 0.25 + (i * (L - 0.5)) / n;
    for (const s of [1, -1]) { const p = at(x, (eave + ridge) / 2, (s * W) / 4); if (along) k.box(0.13, 0.2, run, p, [s * tilt, 0, 0]); else k.box(run, 0.2, 0.13, p, [0, 0, -s * tilt]); }
    if (i % 2 === 0) { const p = at(x, eave + 0.02, 0); if (along) k.box(0.16, 0.24, W, p); else k.box(W, 0.24, 0.16, p); }
  }
  const covered = clamp((part - 0.6) / 0.4), rows = Math.round(covered * 9), long = L - 0.3;
  if (up > 1) k.box(...(along ? [((up - 1) * (L - 0.5)) / n + 0.2, 0.22, 0.1] : [0.1, 0.22, ((up - 1) * (L - 0.5)) / n + 0.2]) as V3, at(-L / 2 + 0.25 + ((up - 1) * (L - 0.5)) / n / 2, ridge + 0.02, 0));
  for (let i = 0; i < rows; i++) for (const s of [1, -1]) { const t = (i + 0.5) / 9, p = at(0, eave + (ridge - eave) * t + 0.14, (s * W) / 2 * (1 - t)); if (along) k.box(long, 0.045, 0.07, p, [s * tilt, 0, 0]); else k.box(0.07, 0.045, long, p, [0, 0, -s * tilt]); }
}

/** A sheet of canvas on four poles, sagging a little: it keeps the rain off what is already in use. */
function awning(k: Works, x: number, z: number, w: number, d: number, floor: number, h: number, arms = false) {
  const roof = (flip: boolean) => skin((s, t) => [x + (s - 0.5) * w * 1.08, floor + h + (t - 0.5) * -0.36 - Math.sin(s * Math.PI) * Math.sin(t * Math.PI) * 0.17 + (flip ? -0.012 : 0), z + (t - 0.5) * d * 1.08], 10, 8, flip);
  k.of("linen").add(roof(false)).add(roof(true)).of("timber");
  // With `arms` it hangs from two posts behind, so that nothing stands in front of the shelves
  for (const a of arms ? [1] : [-1, 1]) for (const b of [-1, 1]) k.add(new CylinderGeometry(0.035, 0.045, h - b * 0.17, 7), [x + (a * w) / 2, floor + (h - b * 0.17) / 2, z + (b * d) / 2]);
  if (arms) for (const b of [-1, 1]) k.box(w * 1.06, 0.07, 0.06, [x, floor + h - b * 0.17 - 0.05, z + (b * d) / 2]).box(1.1, 0.05, 0.05, [x + w / 2 - 0.4, floor + h - b * 0.17 - 0.42, z + (b * d) / 2], [0, 0, -0.75]);
}

function stonePile(k: Works, at: V3, seed: number) {
  const r = rng(seed); k.of("stone");
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) for (let j = 0; j < 2; j++) k.add(hewn(0.04, 0.08, 0.05), [at[0] + (i - (3 - row) / 2) * 0.56 + r() * 0.06, at[1] + 0.13 + row * 0.27, at[2] + (j - 0.5) * 0.42 + r() * 0.05], [0, (r() - 0.5) * 0.3, 0], [0.52, 0.27, 0.38]);
  for (let i = 0; i < 5; i++) k.add(hewn(0.09, 0.12, 0.1), [at[0] - 1.6 + r() * 3.2, at[1] + 0.08, at[2] + 0.6 + r() * 0.5], [r() * 0.3, r() * 3, 0], [0.3, 0.2, 0.24]);
}
function timberStack(k: Works, at: V3, long: number, turn: number) {
  const pile = new Works(true, 77).of("sawn");
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) pile.box(long - ((i * 3 + row) % 4) * 0.12, 0.16, 0.18, [((i + row) % 3) * 0.05, 0.2 + row * 0.18, (i - (4 - row) / 2) * 0.23]);
  for (const e of [-0.35, 0.35]) pile.box(0.12, 0.1, 1.3, [e * long, 0.06, 0]);
  k.take(pile, at, [0, turn, 0]);
}
/** Two trestles with a plank being cut. */
function trestles(k: Works, at: V3, turn: number) {
  const t = new Works(true, 31).of("timber");
  for (const x of [-0.7, 0.7]) { t.box(0.1, 0.1, 0.8, [x, 0.66, 0]); for (const a of [-1, 1]) for (const b of [-0.32, 0.32]) t.box(0.06, 0.7, 0.06, [x + a * 0.13, 0.33, b], [0, 0, a * 0.33]); }
  t.of("sawn").box(2.5, 0.05, 0.26, [0.1, 0.735, 0.08], [0, 0.03, 0]).of("iron").box(0.55, 0.11, 0.008, [-0.5, 0.82, 0.12], [0.1, 0.25, 0.06]).of("wood").box(0.13, 0.13, 0.03, [-0.82, 0.8, 0.2], [0, 0.25, 0]);
  k.take(t, at, [0, turn, 0]);
}

/** The building site of a place whose walls have risen to `now` metres. */
export function site(id: PlaceId, now: number): BufferGeometry | null {
  const k = new Works(true, id.length * 31 + 5), { at, turn } = PLAN[id];
  const ground = (x: number, z: number) => { const q = toWorld(at, turn, [x, 0, z]); return Math.max(0, height(q[0], q[2])) - at[1]; }, on = (x: number, z: number): V3 => [x, ground(x, z), z];
  const sand = (x: number, z: number) => k.of("soil").add(new ConeGeometry(1, 0.75, 18, 3), [x, ground(x, z) + 0.25, z], [0, 0, 0], [1.15, 0.9, 0.95]);
  const flat = (y: number) => () => y, gable = (L: number, eave: number, ridge: number) => (s: number) => eave + (ridge - eave) * (1 - Math.abs((2 * s) / L - 1));
  if (id === "library") {
    const X = 12.05, Z = 5.3, eave = 9.5, win = [0, 1, 2, 3, 4, 5].map((i): Hole => [(25 / 6) * (i + 0.5) - 0.45, 1.65, 1.9, 8.3]);
    k.of("rubble").box(25.7, 4.5, 12.2, [0, -2.15, 0]).of("stone").box(25.95, 0.18, 12.45, [0, 0.12, 0]);
    for (let i = 0; i < 11; i++) for (let j = 0; j < 5; j++) k.add(hewn(0.003, 0.03, 0.003), [-10.9 + i * 2.18, 0.41, -4.0 + j * 2], [0, 0, 0], [2.182, 0.2, 2.002]);
    wall(k, [-X, Z], [X, Z], 0.9, 0, now, flat(eave), win, 11); wall(k, [-X, -Z], [X, -Z], 0.9, 0, now, flat(eave), [], 12);
    wall(k, [-X, -Z - 0.45], [-X, Z + 0.45], 0.9, 0, now, gable(11.5, eave, 18), [[5.75, 5.4, 1.9, 12.4]], 13); wall(k, [X, Z + 0.45], [X, -Z - 0.45], 0.9, 0, now, gable(11.5, eave, 18), [], 14);
    k.of("rubble"); for (let i = 0; i <= 6; i++) for (const s of [1, -1]) { const x = -12.5 + (i * 25) / 6, y = Math.min(6, now - 0.4 + ((i * 5 + s) % 3) * 0.3); k.box(0.95, y + 4, 1.5, [x, (y - 4) / 2, s * 6.35]); if (now > 6.4) k.box(0.8, Math.min(eave - 0.9, now) - 5.9, 0.85, [x, (Math.min(eave - 0.9, now) + 5.9) / 2, s * 6.05]); }
    k.take(terrace(), [0, 0, 0]);
    scaffold(k, [-1.8, 7.15], [10.6, 7.15], [0, 1], -0.3, 0, Math.min(now, eave)); scaffold(k, [10.5, -7.15], [-10.5, -7.15], [0, -1], -3, 0, Math.min(now, eave));
    rafters(k, true, 24.4, 11.2, eave + 0.1, 17.9, (now - eave) / (19.6 - eave));
    // Work goes on around the one bookcase in use
    const [bx, , bz] = toLocal(at, turn, PLAN.library.spot(19, 0.5).parts[0].p); awning(k, bx - 0.35, bz, 2.5, 3.7, 0.5, 4.2, true);
    trestles(k, [-1.5, 0.5, 0.6], 0.5); stonePile(k, [4.6, 0.5, 2.6], 5); timberStack(k, [5.8, 0.5, -2.4], 4.2, 0.12); stonePile(k, [-7.2, -0.18, 10.6], 8); timberStack(k, [4, -0.18, 11.3], 4.4, 0.04);
  } else if (id === "reading") {
    k.of("stone").box(7.1, 0.38, 6.5, [0, -0.01, 0]).of("rubble").box(7.2, 1.6, 6.6, [0, -1, 0]);
    for (const x of [-3.4, 3.4]) wall(k, [x, -3], [x, 3], 0.36, 0.1, now, flat(3.08), [], x > 0 ? 21 : 22);
    wall(k, [-3.5, -2.95], [3.5, -2.95], 0.36, 0.1, now, flat(3.08), [], 23);
    // The chimney goes up with the wall, and its hearth stays open
    const stack = Math.min(5.7, now + 0.5); k.of("rubble").box(0.5, stack, 0.9, [-0.7, stack / 2, -3.05]).box(0.5, stack, 0.9, [0.7, stack / 2, -3.05]); if (stack > 1.5) k.box(1.9, stack - 1.4, 0.9, [0, (stack + 1.4) / 2, -3.05]).of("stone").box(2.2, 0.17, 1.1, [0, 1.4, -2.9]);
    k.of("timber");
    if (now > 1.9) for (const s of [1, -1]) k.box(0.24, 3, 0.24, [s * 3.3, 1.6, 2.95]).box(0.09, 2.5, 0.09, [s * 2.65, 1.2, 2.95], [0, 0, s * -0.55]);
    if (now > 2.6) k.box(6.8, 0.24, 0.22, [0, 3.2, 2.95]);
    rafters(k, false, 6, 6.9, 3.12, 5.3, (now - 3.1) / 3.5);
    bookcase(k, -1); awning(k, -2.15, -1.75, 2, 2, 0.18, 3.35);
    trestles(k, [1.5, 0.18, 0.4], -0.35); stonePile(k, on(5.6, 3.4), 3); sand(4.9, 5.2); timberStack(k, on(-1.2, 5.4), 3.2, 0.2);
  } else if (id === "workshop") {
    // Timber is raised as a frame first. The boards follow, one after another, around three sides
    k.of("stone").box(9.5, 0.36, 7.3, [0, 0, 0]).of("timber");
    const p = clamp((now - 0.9) / 4.5), posts: V3[] = [-4.33, 4.33].flatMap((x) => [3.4, 0, -3.35].map((z): V3 => [x, 1.5, z]));
    posts.slice(0, 2 + Math.ceil(p * 14)).forEach((q) => { k.box(0.24, 3, 0.24, q).box(0.08, 2.4, 0.08, [q[0] * 0.87, 1.15, q[2]], [0, 0, Math.sign(q[0]) * -0.5]); });
    [3.4, 0, -3.3].slice(0, Math.floor(p * 9)).forEach((z) => k.box(9.2, 0.28, 0.24, [0, 2.95, z]));
    if (p > 0.3) for (const x of [-4.33, 4.33]) k.box(0.2, 0.22, 7, [x, 3.1, 0]);
    rafters(k, false, 7, 9, 3.05, 4.85, (p - 0.35) / 0.65);
    const sides: [Flat, Flat][] = [[[-4.5, -3.5], [-4.5, 3.5]], [[-4.5, -3.5], [4.5, -3.5]], [[4.5, -3.5], [4.5, 3.5]]], all = 110, done = Math.round(clamp((p - 0.35) / 0.65) * all); let used = 0;
    for (const [a, b] of sides) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.21), m = Math.min(n, done - used); used += n; if (m > 0) k.of("timber").boards(a, [a[0] + ((b[0] - a[0]) * m) / n, a[1] + ((b[1] - a[1]) * m) / n], 0.15, 2.82); }
    boatFrame(k, 1);
    trestles(k, [-2.4, 0.18, 2.3], 0.25); timberStack(k, on(-1.8, 5.2), 4.6, 0.08); timberStack(k, on(2.6, 5.7), 3.2, -0.2);
  } else if (id === "house") {
    const eave = 5.8, X = 4.4, Z = 3.0, front = Array.from({ length: 10 }, (_, i): Hole => [1 + (i % 5) * 1.8 - 0.2, 0.98, i === 2 ? 0.1 : i < 5 ? 1.05 : 3.35, i < 5 ? 2.45 : 4.75]);
    // Upstairs and downstairs openings share a column: a wall takes one opening for each, so the storeys are laid one on the other
    const storey = (from: number, to: number, holes: Hole[], seed: number, a: Flat, b: Flat, full: (s: number) => number) => { if (now > from) wall(k, a, b, 0.45, from, Math.min(now, to), (s) => Math.min(to, full(s)), holes, seed); };
    const sides: [Flat, Flat, (s: number) => number, Hole[], Hole[]][] = [[[-X, Z], [X, Z], flat(eave), front.slice(0, 5), front.slice(5)], [[X, -Z], [-X, -Z], flat(eave), [], []], [[X, Z + 0.2], [X, -Z - 0.2], gable(6.4, eave, 8.6), [[4.3, 0.8, 1.15, 2.35]], [[2.5, 0.8, 3.45, 4.65]]], [[-X, -Z - 0.2], [-X, Z + 0.2], gable(6.4, eave, 8.6), [], [[2.3, 0.8, 3.45, 4.65]]]];
    sides.forEach(([a, b, full, low, high], i) => { storey(-1.3, 2.9, low, 40 + i, a, b, full); storey(2.9, 99, high, 50 + i, a, b, full); });
    k.of("stone").box(9.54, 0.12, 6.74, [0, -0.02, 0]).box(1.9, 0.18, 0.9, [0, -0.02, 3.75]);
    k.of("sawn"); if (now > 3) for (let i = 0; i < 9; i++) k.box(0.14, 0.22, 6, [-3.9 + i * 0.97, 2.85, 0]);
    rafters(k, true, 8.9, 6.4, eave + 0.05, 8.6, (now - eave) / (11.2 - eave));
    scaffold(k, [4.75, 2.9], [4.75, -2.9], [1, 0], Math.min(ground(6, 2.9), ground(6, -2.9)) - 0.3, 0, Math.min(now, 7.4)); scaffold(k, [4.2, -3.35], [-4.2, -3.35], [0, -1], Math.min(ground(-4, -4.6), ground(4, -4.6)) - 0.3, 0, Math.min(now, eave));
    stonePile(k, on(-6.4, 2.8), 6); sand(-6.6, 0.8); trestles(k, on(-3.1, 4.4), 0.1); timberStack(k, on(6.9, 4.2), 3, 1.3);
  } else if (id === "cinema") {
    // Two posts and a beam. The cloth is let down last
    const p = clamp((now - 2.4) / 3); k.of("timber").box(7.5, 0.18, 0.2, [0, 0.71, 0]);
    for (const x of [-3.62, 3.62]) k.box(0.2, 5.6, 0.22, [x, 2.4, 0]).box(0.14, 4.3, 0.14, [x, 1.7, -1.15], [0.55, 0, 0]);
    if (p > 0.15) k.box(7.5, 0.18, 0.2, [0, 4.89, 0]);
    if (p > 0.35) { const h = 0.3 + (p - 0.35) * 5; k.of("linen").box(7, h, 0.05, [0, 4.8 - h / 2, 0]).add(new CylinderGeometry(0.13, 0.13, 7.1, 12), [0, 4.8 - h, 0.02], [0, 0, Math.PI / 2]); }
    k.of("timber"); for (const e of [-0.21, 0.21]) k.box(0.06, 5, 0.05, [3.1 + e, 2.3, 0.62], [-0.2, 0, 0]); for (let i = 0; i < 15; i++) k.box(0.42, 0.035, 0.035, [3.1, 0.1 + i * 0.32, 1.05 - i * 0.065]);
    benches(k); hoards(k, 1); trestles(k, on(5.6, 2.4), 0.3); timberStack(k, on(1.6, 3.4), 3, -0.15);
  } else return null;
  return k.done();
}
