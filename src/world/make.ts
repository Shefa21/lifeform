// Everything about the valley that takes long to work out: the land, the trees, the grass, the shadows where things touch the ground.
// It runs in a worker (see worker.ts), so that opening the valley never freezes the page. Plain numbers in, plain arrays out.
import { alive, groveAt, lifeOf, monthOfIndex, nearestGrove, risen, shares, valleyLand, yearIndex, dayIndex, type Grove, type Life, type Rise } from "./nature";
import { CONTACT, isClear, onFloor, LIFE, PLAN, SHADE, TABLE } from "./plan";
import { clamp, FAN, height, lerp, mirror, noise2, readGround, rng, shoreDistance, smooth, type Ground, type Pixels } from "./terrain";

/** Many of one thing: where each stands, its tint, and how many of them the first view can show. */
export type Crowd = { matrix: Float32Array; aux: Float32Array; count: number; home: number; ball: [number, number, number, number] };
export type Order = { days: string[]; months: [string, number][]; rows: number; trees: number; near: number; wide: number; tables: boolean; taken: string };
export type Slice = { index: Uint32Array; ball: [number, number, number, number] };
export type Made = {
  land: { position: Float32Array; normal: Float32Array; fan: Float32Array; grow: Float32Array; home: Uint32Array; wedges: Slice[] };
  firs: Crowd[]; broad: Crowd[]; leafy: Crowd[]; needled: Crowd[]; shade: Crowd[];
  shore: { rocks: Crowd[]; pebbles: Crowd[]; sedge: Crowd[]; grass: Crowd[]; meadow: Crowd[]; lupins: Crowd[]; daisies: Crowd[] };
  contact: Uint8Array; life: Uint8Array;
};

type Spot = { x: number; y: number; z: number; s: number; turn?: number; wide?: number; tilt?: number; tint?: [number, number, number]; sun?: number };
const bearing = (p: { x: number; z: number }) => Math.abs(Math.atan2(p.x, 0.2 - p.z));

/** `seen`: what the first view shows goes to the front of the list. */
export function crowd(list: Spot[], seen?: (p: Spot) => boolean): Crowd {
  const spots = seen ? [...list.filter(seen), ...list.filter((p) => !seen(p))] : list, n = spots.length, matrix = new Float32Array(n * 16), aux = new Float32Array(n * 4);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  spots.forEach((p, i) => {
    // The same as three's compose(position, Euler(tilt, turn, tilt * .6), size), written out
    const a = Math.cos(p.tilt ?? 0), b = Math.sin(p.tilt ?? 0), c = Math.cos(p.turn ?? 0), d = Math.sin(p.turn ?? 0), e = Math.cos((p.tilt ?? 0) * 0.6), f = Math.sin((p.tilt ?? 0) * 0.6), w = p.s * (p.wide ?? 1), s = p.s;
    matrix.set([c * e * w, (a * f + b * e * d) * w, (b * f - a * e * d) * w, 0, -c * f * s, (a * e - b * f * d) * s, (b * e + a * f * d) * s, 0, d * w, -b * c * w, a * c * w, 0, p.x, p.y, p.z, 1], i * 16);
    aux.set([...(p.tint ?? [1, 1, 1]), p.sun ?? 0], i * 4);
    x0 = Math.min(x0, p.x - w); x1 = Math.max(x1, p.x + w); y0 = Math.min(y0, p.y - 1); y1 = Math.max(y1, p.y + s * 1.2); z0 = Math.min(z0, p.z - w); z1 = Math.max(z1, p.z + w);
  });
  return { matrix, aux, count: n, home: seen ? list.filter(seen).length : n, ball: n ? [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 2] : [0, 0, 0, 0] };
}
const chance = (i: number, k: number) => { let t = Math.imul(i ^ (i >>> 15) ^ (k * 0x9e3779b1), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };

// ---- The land ----
type Land = ReturnType<typeof valleyLand>;
const heightsNear = new Map<string, Float32Array>(); // the ground at your feet never changes, so it is worked out once
/**
 * A round mesh: tight triangles at your feet, wide ones on the peaks. Behind you the carved mountains are repeated in mirror.
 * `home` holds only the triangles the first view can show. `wedges` are the whole land in slices, so that while
 * travelling only the slices in view are drawn.
 */
function meshOf(ground: Ground, land: Land, halfAngle: number, step: number): Made["land"] {
  const radii: number[] = [], rowOf: number[] = [], back = 80, columns = FAN.columns - 1 + back * 2, turn = (Math.PI - FAN.half) / back;
  for (let i = 0; i < 104; i++) radii.push(0.4 * Math.pow(56 / 0.4, i / 104));
  for (let r = 56; r < FAN.near; r += 1.5 + r * 0.004) radii.push(r);
  rowOf.push(...radii.map(() => -1));
  for (let j = 0; j < FAN.rows; j += step) { radii.push(FAN.near + (FAN.far - FAN.near) * Math.pow(j / (FAN.rows - 1), FAN.bend)); rowOf.push(j); }
  const w = columns + 1, rows = radii.length, n = w * rows, pos = new Float32Array(n * 3), fan = new Float32Array(n * 3), grow = new Float32Array(n * 4), rise = new Float32Array(n), angles: number[] = [], us: number[] = [];
  for (let c = 0; c < w; c++) {
    const k = c - back, out = k < 0 ? -k : Math.max(0, k - FAN.columns + 1), side = k < 0 ? -1 : 1;
    angles.push(out ? side * (FAN.half + out * turn) : (k / (FAN.columns - 1)) * 2 * FAN.half - FAN.half);
    us.push(clamp((mirror(angles[c]) / FAN.half + 1) / 2));
  }
  let close = heightsNear.get("near");
  if (!close) {
    close = new Float32Array(rowOf.filter((r) => r < 0).length * w); let p = 0;
    radii.forEach((r, i) => {
      if (rowOf[i] >= 0) return;
      // Up close the columns are only centimetres apart, so not each of them needs its own height
      const skip = r < 40 ? 4 : r < 110 ? 2 : 1, row: number[] = [];
      for (let c = 0; c < w + skip - 1; c += skip) { const t = angles[Math.min(c, w - 1)]; row.push(height(Math.sin(t) * r, -Math.cos(t) * r)); }
      row.push(row[row.length - 1]);
      for (let c = 0; c < w; c++) close![p++] = lerp(row[(c / skip) | 0], row[((c / skip) | 0) + 1], (c % skip) / skip);
    });
    heightsNear.set("near", close);
  }
  let p = 0;
  radii.forEach((r, i) => {
    const second = Math.pow(clamp((r / 1.55 - FAN.near) / (FAN.far - FAN.near)), 1 / FAN.bend);
    for (let c = 0; c < w; c++, p++) {
      const t = angles[c], u = us[c], x = Math.sin(t) * r, z = -Math.cos(t) * r, mirrored = Math.abs(t) > FAN.half + 1e-6;
      let y = 0, a = 1, b = 0, over = 999;
      if (rowOf[i] < 0) y = close![p];
      else {
        const carved = ground.heights[rowOf[i] * FAN.columns + (mirrored ? Math.round(u * (FAN.columns - 1)) : c - back)];
        ({ y, a, b, over } = land(x, z, mirrored ? lerp(Math.max(2, carved), 30, smooth(2.5, 3, Math.abs(t))) : carved));
      }
      pos[p * 3] = x; pos[p * 3 + 1] = y; pos[p * 3 + 2] = z;
      fan[p * 3] = u; fan[p * 3 + 1] = rowOf[i] < 0 ? 0 : rowOf[i] / (FAN.rows - 1); fan[p * 3 + 2] = mirrored ? 1 : 0;
      grow[p * 4] = a; grow[p * 4 + 1] = b; grow[p * 4 + 2] = over; grow[p * 4 + 3] = second;
      rise[p] = (y - 1.55) / r;
    }
  });
  // Which way each point faces, from its four neighbours
  const normal = new Float32Array(n * 3);
  for (let i = 0; i < rows; i++) for (let c = 0; c < w; c++) {
    const l = (i * w + Math.max(0, c - 1)) * 3, r = (i * w + Math.min(w - 1, c + 1)) * 3, d = (Math.max(0, i - 1) * w + c) * 3, u = (Math.min(rows - 1, i + 1) * w + c) * 3, k = (i * w + c) * 3;
    const ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[u] - pos[d], by = pos[u + 1] - pos[d + 1], bz = pos[u + 2] - pos[d + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, len = (Math.hypot(nx, ny, nz) || 1) * Math.sign(ny || 1);
    normal[k] = nx / len; normal[k + 1] = ny / len; normal[k + 2] = nz / len;
  }
  const slices = 14, wedges: number[][] = Array.from({ length: slices * 2 }, () => []), home: number[] = [], top = new Float32Array(w).fill(-9);
  for (let i = 0; i < rows - 1; i++) {
    for (let c = 0; c < columns; c++) {
      const a = i * w + c, b = a + 1, e = a + w, f = e + 1;
      wedges[Math.min(slices - 1, Math.floor((c / columns) * slices)) + (radii[i] < FAN.near ? 0 : slices)].push(a, b, e, b, f, e);
      if (Math.abs(angles[c]) > (radii[i] < 14 ? 1.7 : halfAngle) || (radii[i] > 150 && Math.max(rise[a], rise[b], rise[e], rise[f]) < Math.min(top[c], top[c + 1]) - 0.012)) continue;
      home.push(a, b, e, b, f, e);
    }
    for (let c = 0; c < w; c++) top[c] = Math.max(top[c], rise[i * w + c]);
  }
  return {
    position: pos, normal, fan, grow, home: new Uint32Array(home),
    wedges: wedges.map((list) => {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < list.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[list[i] * 3 + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
      return { index: new Uint32Array(list), ball: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2] };
    }),
  };
}

// ---- Trees ----
// Slices, nearest ones first, so that hidden ones cost little and those out of view are skipped
const sliced = (list: Spot[], n: number) => {
  const out: Spot[][] = Array.from({ length: n * 2 }, () => []);
  for (const p of list.sort((p, q) => p.x * p.x + p.z * p.z - q.x * q.x - q.z * q.z)) out[clamp(Math.floor((Math.atan2(p.x, -p.z) / 4.2 + 0.5) * n), 0, n - 1) + (p.x * p.x + p.z * p.z < 90000 ? 0 : n)].push(p);
  return out.filter((l) => l.length).map((l) => crowd(l));
};
// Forest stands where trees would: in stands, thinner on steep rock, none on the peaks or among the buildings.
// On a mountain it thickens as the month rises. Around the lake it keeps the groves company.
function forest(ground: Ground, land: Land, rise: Rise, life: Life, share: number, near: number, groves: Grove[]) {
  const wide = 2.1, firs: Spot[] = [], broad: Spot[] = [], tries = Math.round(151200 * share), part = new Float32Array(12);
  for (let i = 0; i < tries; i++) {
    const a = (chance(i, 1) - 0.5) * 2 * wide, d = 62 + Math.pow(chance(i, 2), 0.72) * 1900;
    if ((Math.abs(a) > 1 && chance(i, 3) < 0.62) || (d > 900 && chance(i, 4) < 0.45)) continue; // far ones are specks, and those far aside are only seen while travelling
    const x = Math.sin(a) * d, z = -Math.cos(a) * d, stand = noise2(x * 0.011 + 7, z * 0.011) * 0.65 + noise2(x * 0.043, z * 0.043 + 5) * 0.35;
    if (stand < 0.33 + (d < 300 ? 0.1 : -0.05 * smooth(300, 800, d)) + chance(i, 5) * 0.1) continue;
    const rank = chance(i, 6);
    if (d < 235) { const g = nearestGrove(x, z); if (!alive(life, g.index, g.far, rank)) continue; }
    else { shares(mirror(a), d, part); let up = 0; for (let m = 0; m < 12; m++) up += part[m] * Math.max(rise[0][m], rise[1][m] * 0.8); if (rank > (up - 0.12) * 1.14) continue; }
    if (d < 520 && (shoreDistance(x, z) < 4 || isClear(x, z))) continue;
    const y = land(x, z, ground.at(x, z)).y, line = 350 + noise2(x * 0.004, z * 0.004) * 170;
    if (y > line) continue;
    const e = d < FAN.near ? 2 : 8, slope = Math.hypot(land(x + e, z, ground.at(x + e, z)).y - y, land(x, z + e, ground.at(x, z + e)).y - y) / e;
    if (slope > 1.75 + chance(i, 7) * 0.7) continue;
    const pick = chance(i, 8), size = chance(i, 9), leafy = pick < 0.1 && d < 420 && y < 40, tall = leafy ? 8 + size * 8 : (10 + Math.pow(size, 1.6) * 21) * (1 - smooth(line - 170, line, y) * 0.62) * (d < 235 ? 0.72 : 1);
    (leafy ? broad : firs).push({ x, y: y - 0.4, z, s: tall, wide: 0.85 + chance(i, 10) * 0.4, tint: [leafy ? chance(i, 11) * 0.35 : chance(i, 11), chance(i, 12) * chance(i, 13) * (leafy ? 0.4 : 1), 0], sun: d > 240 ? ground.cover(x, z, 2) : 0 });
  }
  // Bushes along the shores and at the feet of the forest, so that no bank ends in a bare edge
  for (let i = 0; i < 5200; i++) {
    const r = (k: number) => chance(i + 900001, k), a = (r(1) - 0.5) * 2.6, d = 24 + Math.pow(r(2), 0.8) * 230, x = Math.sin(a) * d, z = -Math.cos(a) * d, off = shoreDistance(x, z);
    if (off < 1.4 || (d < 60 && x > -24)) continue;
    const clear = isClear(x, z), y = height(x, z);
    if (y > 24 || onFloor(x, z) || (clear && !(off < 4.6 && Math.hypot(x - 18, z + 132) < 34 && Math.hypot(x - 5, z + 109) > 6)) || noise2(x * 0.07 + 30, z * 0.07) < (clear ? 0.36 : 0.52) + smooth(5, 26, off) * 0.14 - r(3) * 0.08) continue;
    const g = nearestGrove(x, z);
    if (!alive(life, g.index, g.far, r(4))) continue;
    const s = clear ? 1.3 + r(5) * 1.2 : 2.2 + r(6) * r(7) * 3.4;
    broad.push({ x, y: y - s * 0.34, z, s, wide: 1.1 + r(8) * 0.5, tint: [r(9) * 0.3, r(10) * 0.5, 0], sun: 0 });
  }
  // The main tree of every grove. Close to the shore they are whole trees, further away pictures of them
  const leafy: Spot[][] = [[], [], []], needled: Spot[][] = [[], [], []];
  for (const g of groves) {
    const at = { x: g.x, y: g.y - 0.12, z: g.z, s: g.tall, turn: g.turn, wide: g.wide }, k = (g.index + g.year) % 3, v = chance(g.index, g.year + 20);
    if (Math.hypot(g.x, g.z) < near) (g.kind === "leaf" ? leafy : needled)[k].push({ ...at, tint: g.kind === "leaf" ? [0.5 + v * 0.16, 0.6 + v * 0.1, 0.5 - v * 0.1] : [1, 1, 1] });
    else (g.kind === "leaf" ? broad : firs).push({ ...at, y: g.y - g.tall * 0.015, wide: g.wide * (g.kind === "leaf" ? 1.05 : 1.15), tint: [g.kind === "leaf" ? 0.25 + v * 0.4 : 0.4 + v * 0.6, v * 0.5, 0] });
  }
  return { firs: sliced(firs, 14), broad: sliced(broad, 5), leafy: leafy.map((l) => crowd(l)), needled: needled.map((l) => crowd(l)) };
}

// ---- Shore ----
const BIG: [number, number, number][] = [[1.5, -6.5, 0.36], [2.35, -7.6, 0.58], [0.72, -6.1, 0.2], [3.2, -8.8, 0.62], [1.7, -9.4, 0.27], [0.15, -7.3, 0.17], [2.9, -11.6, 0.42], [-3.9, -13.5, 0.5], [-5.2, -21, 0.7]];
const COLOURS: [number, number, number][] = [[0.12, 0.075, 0.2], [0.19, 0.085, 0.155], [0.085, 0.085, 0.2], [0.27, 0.16, 0.21], [0.17, 0.115, 0.24], [0.13, 0.06, 0.15]];
function shoreOf(wide: number, life: Life, groves: Grove[], taken: string) {
  const r = rng(17), rocks: Spot[][] = Array.from({ length: 8 }, () => []), pebbles: Spot[][] = [[], [], []], sedge: Spot[][] = [[], [], []], grass: Spot[][] = [[], [], []], meadow: Spot[][] = [[], [], [], []], lupins: Spot[][] = [[], [], []], daisies: Spot[][] = [[], [], []];
  const spread = (w: number) => { const a = r() * 6.3, d = Math.sqrt(-Math.log(1 - r() * 0.95)) * w; return [Math.cos(a) * d, Math.sin(a) * d]; };
  let count = 0;
  /** Chance is always drawn first and asked after, so that one more day never moves what already grows. */
  const lives = (x: number, z: number) => { const g = nearestGrove(x, z); return alive(life, g.index, g.far, chance(++count, 30)); };
  BIG.forEach(([x, z, s], i) => rocks[(i * 3) % 8].push({ x, y: Math.max(-0.1, height(x, z)) + s * 0.16, z, s: s * 1.15, turn: i * 1.9, tilt: 0.12 * ((i % 3) - 1) }));
  for (let i = 0; i < 560; i++) {
    const c = BIG[(r() * 5) | 0], a = r() * 6.3, d = Math.pow(r(), 0.7) * 2.6, by = i < 330, x = by ? c[0] + Math.cos(a) * d : 0.2 + Math.pow(r(), 0.8) * 5.2, z = by ? c[1] + Math.sin(a) * d * 0.8 + 0.8 : -2.2 - r() * 3.8, s = 0.02 + Math.pow(r(), 3.2) * 0.15, y = height(x, z);
    if (y > -0.2 && x > -0.35 + r() * 0.6) rocks[i % 8].push({ x, y: y + s * 0.22, z, s, turn: r() * 6, tilt: (r() - 0.5) * 0.7 });
  }
  // Loose pebbles, so the beach is made of stones and not of a picture of stones
  for (let i = 0; i < 9000 && pebbles[1].length < 760; i++) {
    const x = -4.5 + r() * 11.5, z = -1.9 - r() * 6.5, y = height(x, z);
    if (y < -0.13 || y > 0.42 - noise2(x * 1.7, z * 1.7) * 0.3) continue;
    const s = 0.016 + Math.pow(r(), 2.6) * 0.062;
    pebbles[1 + (i % 2)].push({ x, y: y + s * 0.3, z, s, turn: r() * 6.3, tilt: (r() - 0.5) * 0.6, wide: 1 + r() * 0.5 });
  }
  for (let i = 0; i < 90; i++) { const x = -10 + r() * 50, z = -108 - r() * 34, d = shoreDistance(x, z); if (Math.abs(d) < 2.6) rocks[i % 8].push({ x, y: Math.max(-0.1, height(x, z)), z, s: 0.4 + r() * r() * 1.5, turn: r() * 6, tilt: (r() - 0.5) * 0.4 }); }
  for (let i = 0; i < 260; i++) { const x = -14 + r() * 15, z = -12 - r() * 48, d = shoreDistance(x, z); if (Math.abs(d - 0.4) < 1.3) rocks[i % 8].push({ x, y: Math.max(-0.1, height(x, z)) + 0.02, z, s: 0.1 + r() * r() * 0.5, turn: r() * 6, tilt: (r() - 0.5) * 0.5 }); }
  const clumps: [number, number, number, number][] = [[-1.7, -6.6, 0.42, 8], [-2.5, -7.9, 0.6, 11], [-1.25, -7.5, 0.22, 3], [-3.6, -9.6, 0.8, 14], [-4.6, -13, 1, 13], [-5.6, -18, 1.2, 14], [3.9, -9.5, 0.4, 5], [-1.9, -4.9, 0.3, 4], [-7, -27, 1.6, 12]];
  for (const [cx, cz, w, n] of clumps) for (let i = 0; i < n; i++) { const [a, b] = spread(w * 0.62), x = cx + a, z = cz + b, one: Spot = { x, y: Math.max(-0.45, height(x, z)) - 0.05, z, s: 1 + r() * 0.75, turn: r() * 6.3, tint: [0.8 + r() * 0.4, 0.9 + r() * 0.2, 0.7 + r() * 0.3] }; if (lives(x, z)) sedge[i % 3].push(one); }
  // Grass follows damp ground on the left and thins out among the stones
  for (let i = 0, found = 0; i < 3000 && found < 690; i++) {
    const x = -7 + r() * 13, z = -1.2 - r() * 7.5, y = height(x, z), here = noise2(x * 0.9 + 3, z * 0.9) * 0.7 + noise2(x * 3.1, z * 3.1) * 0.4 + smooth(0.7, -1, x) * 0.45 - smooth(0.4, 1.4, x) * smooth(4, 2.4, x) * 0.42;
    if (y < 0.09 || here < 0.62) continue;
    const one: Spot = { x, y, z, s: (0.13 + r() * 0.24) * (0.7 + smooth(0.1, 0.5, y) * 0.6), turn: r() * 6.3, wide: 1.1 + r() * 0.5, tint: [0.8 + r() * 0.5, 0.9 + r() * 0.25, 0.75 + r() * 0.3] };
    found++;
    if (lives(x, z)) grass[i % 3].push(one);
  }
  const path = PLAN.path.clear, onPath = (x: number, z: number) => path.some(([a, b], k) => { const [c, e] = path[Math.min(k + 1, path.length - 1)]; return [0, 0.25, 0.5, 0.75].some((t) => Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t) < 0.95); });
  for (let i = 0; i < 24000; i++) {
    const q = (k: number) => chance(i + 500001, k), lib = i % 3 === 0, x = lib ? -12 + q(1) * 62 : -30 + q(1) * 31, z = lib ? -104 - q(2) * 46 : -8 - q(2) * 60, d = shoreDistance(x, z);
    if (d < 0.5 || d > 30 || noise2(x * 0.16, z * 0.16) + q(3) * 0.6 < 0.42 || Math.hypot(x, z) < 8) continue;
    const y = height(x, z);
    if (y < 0.14) continue;
    const g = nearestGrove(x, z);
    if (!alive(life, g.index, g.far, q(4))) continue;
    // Grass gives way where a path, a garden bed or a floor has come
    if (onFloor(x, z, taken) || (taken.includes("path") && onPath(x, z)) || (taken.includes("garden") && Math.abs(x + 16.5) < 6.6 && Math.abs(z + 30) < 4.6)) continue;
    // Taller where it is damp, short and dry in between, with single stems standing out
    const lush = smooth(0.35, 0.7, noise2(x * 0.13 + 8, z * 0.13)), s = ((lib ? 0.3 : 0.12) + lush * 0.3 + Math.pow(q(5), 5) * 0.4) * (0.7 + noise2(x * 0.5, z * 0.5) * 0.6);
    meadow[(i % 2) + (lib ? 2 : 0)].push({ x, y, z, s, turn: q(6) * 6.3, wide: Math.min(2.2, 0.62 / s), tint: lush > 0.5 ? [0.6 + q(7) * 0.35, 0.8 + q(8) * 0.3, 0.68 + q(9) * 0.3] : [0.85 + q(7) * 0.3, 0.8 + q(8) * 0.2, 0.66 + q(9) * 0.24] });
  }
  const beds: [number, number, number, number][] = [[-0.98, -3.75, 0.2, 5], [-1.75, -4.1, 0.34, 7], [-3.2, -5.4, 0.6, 9], [2.35, -4.5, 0.3, 5], [3.6, -5, 0.5, 8], [-9.6, -33, 1.6, 16], [-3.4, -41.5, 0.8, 9], [-13.5, -38, 2, 14]];
  for (const [cx, cz, w, n] of beds) for (let i = 0; i < n; i++) { const [a, b] = spread(w), x = cx + a, z = cz + b, y = height(x, z), far = cz < -20, one: Spot = { x, y, z, s: (0.26 + Math.pow(r(), 1.3) * 0.62) * (far ? 1.4 : 1), wide: (far ? 1.3 : 0.85) + r() * 0.35, turn: r() * 6.3, tilt: (r() - 0.5) * 0.14, tint: COLOURS[(r() * 6) | 0] }; if (y > 0.1 && lives(x, z)) lupins[i % 3].push(one); }
  for (let i = 0; i < 74; i++) { const [a, b] = spread(0.62), left = i % 5 < 3, x = (left ? -0.8 : 2.9) + a * (left ? 1.2 : 1.6), z = (left ? -2.9 : -4.1) + b, y = height(x, z), one: Spot = { x, y, z, s: 0.12 + r() * 0.13, wide: 0.55 + r() * 0.2, turn: (r() - 0.5) * 3.4, tilt: (r() - 0.5) * 0.5, tint: [1, 1, 1] }; if (y > 0.1 && lives(x, z)) daisies[i % 3].push(one); }
  // Flowers at the foot of every tree that can be seen from the shore
  for (const g of groves) if (!g.year && Math.hypot(g.x, g.z) < 52) for (const p of posy(g, 7)) lupins[(g.index + lupins[0].length) % 3].push(p);
  // Small stones need little detail, and what this screen can never show is left out
  for (const list of rocks) for (let i = list.length - 1; i >= 0; i--) if (list[i].s < 0.13 || list[i].s < -list[i].z * 0.014) pebbles[i % 3].push(...list.splice(i, 1));
  const seen = (p: Spot) => bearing(p) < wide * 0.62 + 2.2 / Math.hypot(p.x, p.z), all = (l: Spot[][]) => l.map((list) => crowd(list, seen));
  return { spots: { rocks, pebbles, sedge, grass, meadow, lupins }, crowds: { rocks: all(rocks), pebbles: all(pebbles), sedge: all(sedge), grass: all(grass), meadow: meadow.map((l) => crowd(l, (p) => p.z > -75 && seen(p))), lupins: all(lupins), daisies: all(daisies) } };
}
/** A few flowers around one tree. */
function posy(g: Grove, n: number): Spot[] {
  const out: Spot[] = [];
  for (let i = 0; i < n; i++) { const r = (k: number) => chance(g.index * 64 + i, 40 + k), a = r(1) * 6.3, d = 0.7 + Math.sqrt(r(2)) * (1.2 + g.tall * 0.16), x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d, y = height(x, z); if (y > 0.12) out.push({ x, y, z, s: 0.34 + r(3) * 0.62, wide: 1 + r(4) * 0.4, turn: r(5) * 6.3, tilt: (r(6) - 0.5) * 0.14, tint: COLOURS[(chance(g.index, 47) * 5 + r(7)) | 0] }); }
  return out;
}
/** Grass and flowers around the grove that is being visited. From further away nobody could see them. */
export function around(index: number, life: Life): { grass: Crowd; flowers: Crowd } {
  const g = groveAt(index, 0), grass: Spot[] = [], flowers = posy(g, 16);
  for (let i = 0; i < 620; i++) {
    const r = (k: number) => chance(index * 1024 + i, 50 + k), a = r(1) * 6.3, d = 0.3 + Math.sqrt(r(2)) * 9.5, x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d, off = shoreDistance(x, z), y = height(x, z), near = nearestGrove(x, z);
    if (off < 0.6 || y < 0.14 || isClear(x, z) || !alive(life, near.index, near.far, r(3)) || r(4) > 1.15 - near.far * 0.1) continue;
    const s = (0.16 + r(5) * 0.26) * (0.7 + noise2(x * 0.5, z * 0.5) * 0.6);
    grass.push({ x, y, z, s, turn: r(6) * 6.3, wide: Math.min(2, 0.6 / s), tint: [0.66 + r(7) * 0.4, 0.8 + r(8) * 0.25, 0.62 + r(9) * 0.3] });
  }
  return { grass: crowd(grass), flowers: crowd(flowers) };
}

// ---- Soft dark patches where things touch the ground: left half for the near shore, right half for the bank by the table ----
function contacts(s: ReturnType<typeof shoreOf>["spots"], groves: Grove[], tables: boolean) {
  const n = 1024, out = new Uint8Array(n * n * 2).fill(255);
  const dot = (area: readonly number[], half: 0 | 1, wx: number, wz: number, r: number, dark: number) => {
    const px = ((wx - area[0]) / area[2]) * n, py = ((wz - area[1]) / area[3]) * n, pr = (r / area[2]) * n;
    if (px + pr < 0 || px - pr > n || pr < 0.5) return;
    for (let y = Math.max(0, Math.ceil(py - pr)); y <= Math.min(n - 1, py + pr); y++) for (let x = Math.max(0, Math.ceil(px - pr)); x <= Math.min(n - 1, px + pr); x++) {
      const d = Math.hypot(x - px, y - py) / pr; if (d >= 1) continue;
      const k = d < 0.25 ? 1 : d < 0.66 ? 1 - ((d - 0.25) / 0.41) * 0.55 : 0.45 * (1 - (d - 0.66) / 0.34), i = y * n * 2 + x + half * n;
      out[i] = out[i] * (1 - dark * k);
    }
  };
  const near = CONTACT.near, bank = CONTACT.table;
  for (const p of [...s.rocks, ...s.pebbles].flat()) dot(near, 0, p.x, p.z, p.s * 1.9, 0.72);
  for (const p of s.grass.flat()) dot(near, 0, p.x, p.z, p.s * 0.85, 0.42);
  for (const p of [...s.lupins, ...s.sedge].flat()) dot(near, 0, p.x, p.z, 0.26, 0.4);
  for (const p of s.meadow.flat()) dot(bank, 1, p.x, p.z, p.s * 1.1, 0.3);
  const cos = Math.cos(TABLE.turn), sin = Math.sin(TABLE.turn);
  if (tables) {
    for (let i = -4; i <= 4; i += 0.7) for (const side of [-0.85, 0, 0.85]) dot(bank, 1, TABLE.x + i * cos + side * sin, TABLE.z - i * sin + side * cos, 1, side ? 0.4 : 0.5);
    dot(bank, 1, -10.6, -47.5, 2.6, 0.8); dot(bank, 1, -10.6, -47.5, 8, 0.35); dot(bank, 1, -17.5, -53, 6, 0.4);
  }
  for (const g of groves) for (const [area, half] of [[near, 0], [bank, 1]] as const) { dot(area, half, g.x, g.z, 0.5 + g.tall * 0.1, 0.6); dot(area, half, g.x, g.z, g.tall * (g.kind === "leaf" ? 0.5 : 0.22), 0.42); }
  return out;
}

/** How green the ground is around the lake, one point for each metre. It starts under a tree and spreads. */
let owners: { index: Uint16Array; far: Float32Array } | undefined;
function greenOf(life: Life) {
  const { x, z, w, d } = LIFE, n = w * d;
  if (!owners) { owners = { index: new Uint16Array(n), far: new Float32Array(n) }; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const g = nearestGrove(x + i + 0.5, z + j + 0.5), k = j * w + i; owners.index[k] = g.index; owners.far[k] = g.far; } }
  const raw = new Float32Array(n), out = new Uint8Array(n);
  for (let k = 0; k < n; k++) { const i = owners.index[k], m = life.months[monthOfIndex(i)], day = life.days[i] ? 1 : 0; raw[k] = lerp(day * smooth(9.5, 4, owners.far[k]), m, Math.max(smooth(5, 9.5, owners.far[k]) * (day ? m : 1), m * m * 0.999)); }
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += raw[clamp(j + b, 0, d - 1) * w + clamp(i + a, 0, w - 1)]; out[j * w + i] = (s / 9) * 255; }
  return out;
}

/** How deep the lake is, as a small picture: middle grey is the shoreline. */
export function depths(x0: number, z0: number, w: number, d: number, nx: number, nz: number) {
  const a = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = Math.max(0, Math.min(255, 128 - height(x0 + (w * (i + 0.5)) / nx, z0 + (d * (j + 0.5)) / nz) * 64));
  return a;
}

export function maker(h: Pixels, c: Pixels) {
  const ground = readGround(h, c);
  return (o: Order): Made => {
    const rise = risen(o.months), life = lifeOf(o.days), land = valleyLand(ground.at, rise), groves = [...new Set(o.days.map((d) => dayIndex(d) * 4 + yearIndex(d)))].map((k) => groveAt(k >> 2, k & 3));
    const { spots, crowds } = shoreOf(o.wide, life, groves, o.taken);
    const shade = SHADE.map(([x, z, s, turn, wide], i) => crowd([{ x, y: height(x, z) - 0.15, z, s, turn, wide, tint: [[0.36, 0.43, 0.4], [0.38, 0.43, 0.36]][i] as [number, number, number] }]));
    return { land: meshOf(ground, land, Math.min(1, o.wide + 0.12), o.rows), ...forest(ground, land, rise, life, o.trees, o.near, groves), shade: o.tables ? shade : [], shore: crowds, contact: contacts(spots, groves, o.tables), life: greenOf(life) };
  };
}
