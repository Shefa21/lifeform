// The valley as a height function, in real metres. The viewer stands at 0,0 and looks toward -Z.
// Water level is y = 0. Nothing here depends on entries.
import { BufferAttribute, BufferGeometry } from "three";


export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const table = Float32Array.from({ length: 65536 }, rng(20270101));
const cell = (x: number, y: number) => table[((x & 255) << 8) | (y & 255)];

// Value noise with its slope, so later octaves can fade on steep ground the way erosion does
const n3: [number, number, number] = [0, 0, 0];
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = cell(i, j), b = cell(i + 1, j), c = cell(i, j + 1), d = cell(i + 1, j + 1);
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const du = 30 * u * u * (u * (u - 2) + 1), dv = 30 * v * v * (v * (v - 2) + 1);
  const k = a - b - c + d;
  n3[0] = a + (b - a) * su + (c - a) * sv + k * su * sv;
  n3[1] = du * (b - a + k * sv);
  n3[2] = dv * (c - a + k * su);
  return n3;
}
export const noise2 = (x: number, y: number) => noise(x, y)[0];

function eroded(x: number, y: number, octaves: number) {
  let sum = 0, amp = 0.5, dx = 0, dy = 0;
  for (let o = 0; o < octaves; o++) {
    const [v, a, b] = noise(x, y);
    dx += a; dy += b;
    sum += (amp * v) / (1 + dx * dx + dy * dy);
    amp *= 0.5;
    const nx = 1.6 * x - 1.2 * y + 17.3;
    y = 1.2 * x + 1.6 * y - 4.1;
    x = nx;
  }
  return sum;
}

function ridged(x: number, y: number, octaves: number) {
  let sum = 0, amp = 0.55, carry = 1;
  for (let o = 0; o < octaves; o++) {
    const v = 1 - Math.abs(noise(x, y)[0] * 2 - 1);
    const s = v * v * carry;
    sum += s * amp;
    carry = clamp(s * 1.7);
    amp *= 0.5;
    const nx = 1.62 * x - 1.18 * y + 9.7;
    y = 1.18 * x + 1.62 * y + 3.9;
    x = nx;
  }
  return sum;
}

// The carved mountains are stored as images: angle across, distance down (see scripts/world/land.mjs)
export const FAN = { near: 200, far: 5150, half: 1, bend: 1.25, low: -10, span: 2000, columns: 640, rows: 420 };

// ---- The lake ----
// Walked anticlockwise from the viewer's right. The two shores pinch together near z = -195, where the bridge crosses.
export const SHORE: [number, number][] = [
  [80, -3], [40, -1], [16, -2.6], [6, -4.6], [2.4, -5.4], [0.4, -5], [-1.6, -5.9], [-3.6, -7], [-6, -10], [-8, -16], [-9, -24], [-7.6, -31], [-3.6, -36.5], [-0.9, -42], [-0.6, -48], [-3, -54], [-9, -62],
  [-19, -80], [-29, -104], [-37, -132], [-41, -160], [-37, -182], [-34, -196], [-39, -212], [-56, -245], [-74, -290], [-76, -340], [-48, -386], [0, -400], [38, -372], [52, -318], [40, -262], [20, -222], [9, -202],
  [8, -189], [16, -172], [22, -158], [13, -149], [1, -143], [-6, -134], [-6.5, -124], [0, -114], [12, -108], [28, -105], [47, -98], [66, -80], [84, -48],
];
export function shoreDistance(x: number, z: number) {
  let best = 1e12, inside = false;
  for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) {
    const [ax, az] = SHORE[j], [bx, bz] = SHORE[i];
    const ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az;
    const t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez));
    const px = wx - ex * t, pz = wz - ez * t, d = px * px + pz * pz;
    if (d < best) best = d;
    if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inside = !inside;
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

// ---- The mountains ----
// x, z, radius, height. Placed by eye so that the ridges cross behind one another and the summit sits left of centre.
const MASSIFS: [number, number, number, number][] = [
  [-470, -700, 520, 430], [-900, -1350, 900, 860], [450, -560, 440, 390], [820, -1250, 900, 900], [330, -1750, 620, 430],
  [-520, -3150, 1500, 1500], [-1500, -2800, 1400, 1250], [560, -3700, 1500, 1330], [1700, -2700, 1500, 1350], [-170, -2300, 760, 520],
];

export function height(x: number, z: number) {
  // Bend the shoreline a little so it is never a drawn curve
  const near = Math.hypot(x, z);
  const wob = near < 700 ? (noise2(x * 0.21 + 40, z * 0.21) - 0.5) * 2.2 + (noise2(x * 0.045, z * 0.045 + 9) - 0.5) * 5 * smooth(20, 90, near) : 0;
  const d = shoreDistance(x, z) + wob;
  if (d < 0) return Math.max(-5, d * 0.32) - 0.05;
  let bank = (0.42 + 0.63 * smooth(9, 60, near)) * smooth(0, 5.5, d) + Math.min(d, 260) * 0.028 + (noise2(x * 0.09, z * 0.09) - 0.4) * 1.6 * smooth(3, 26, d) * smooth(8, 30, near);
  bank += (noise2(x * 0.7, z * 0.7) - 0.5) * 0.22;
  // The ground for the long table is low and nearly flat, so that you look across it
  bank += (0.62 + 0.1 * noise2(x * 0.6, z * 0.6) - bank) * smooth(8.5, 4.8, Math.hypot(x + 6, z + 44.4)) * smooth(0, 3, d);
  // The spit under the library is built up and level
  bank += (3.1 - bank) * smooth(31, 19, Math.hypot((x - 15) * 0.82, z + 128)) * smooth(1.5, 6, d);

  // Warp first, so ridges wander
  const wx = x + (noise2(x * 0.0021, z * 0.0021) - 0.5) * 340, wz = z + (noise2(x * 0.0021 + 50, z * 0.0021 + 70) - 0.5) * 340;
  let sum = 0;
  for (const [mx, mz, r, h] of MASSIFS) {
    const t = 1 - Math.hypot(wx - mx, wz - mz) / r;
    if (t > 0) sum += Math.pow(h * Math.pow(t, 1.28), 3);
  }
  if (sum > 0) {
    const mass = Math.cbrt(sum);
    // Long ridges first, then the ribs that run down from them, then gullies and broken rock
    const crest = ridged(wx * 0.00098 + 3.2, wz * 0.00098 + 8.4, 3), ribs = ridged(wx * 0.0034 + 11, wz * 0.0034 + 2, 6), cut = eroded(wx * 0.0062, wz * 0.0062 + 30, 8);
    const m = mass * (0.5 + 0.5 * crest + 0.3 * ribs) + (cut - 0.32) * (24 + mass * 0.3) * smooth(10, 220, mass);
    bank += Math.max(0, m) * smooth(14, 150, d);
  }
  return bank;
}

// ---- The carved ground ----
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
export type Ground = { at: (x: number, z: number) => number; slope: (x: number, z: number) => number; cover: (x: number, z: number, channel: 0 | 1 | 2) => number; heights: Float32Array };

const across = (x: number, z: number) => (Math.atan2(x, -z) / FAN.half + 1) / 2;
const along = (r: number) => Math.pow(clamp((r - FAN.near) / (FAN.far - FAN.near)), 1 / FAN.bend);

export function readGround(h: Pixels, c: Pixels): Ground {
  const heights = new Float32Array(FAN.columns * FAN.rows);
  for (let i = 0; i < heights.length; i++) heights[i] = FAN.low + ((h.data[i * 4] * 256 + h.data[i * 4 + 1]) / 65535) * FAN.span;
  const at = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    if (r < FAN.near) return height(x, z);
    const u = clamp(across(x, z)) * (FAN.columns - 1), v = along(r) * (FAN.rows - 1), i = Math.min(u | 0, FAN.columns - 2), j = Math.min(v | 0, FAN.rows - 2), k = j * FAN.columns + i, a = u - i, b = v - j;
    return (heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) + (heights[k + FAN.columns] * (1 - a) + heights[k + FAN.columns + 1] * a) * b;
  };
  const slope = (x: number, z: number) => { const e = Math.hypot(x, z) < FAN.near ? 2 : 8, y = at(x, z); return Math.hypot(at(x + e, z) - y, at(x, z + e) - y) / e; };
  const cover = (x: number, z: number, channel: 0 | 1 | 2) => c.data[(Math.round(along(Math.hypot(x, z)) * (c.height - 1)) * c.width + Math.round(clamp(across(x, z)) * (c.width - 1))) * 4 + channel] / 255;
  return { at, slope, cover, heights };
}

// A fan-shaped mesh: tight triangles at your feet, wide ones on the peaks, none behind you or hidden behind a ridge.
export function landGeometry(ground: Ground, halfAngle: number, nearRows: number, step: number) {
  const first = Math.max(0, Math.floor(((1 - halfAngle / FAN.half) / 2) * (FAN.columns - 1))), columns = FAN.columns - 1 - 2 * first, radii: number[] = [], rowOf: number[] = [];
  for (let i = 0; i < nearRows; i++) { radii.push(0.4 * Math.pow(FAN.near / 0.4, i / nearRows)); rowOf.push(-1); }
  for (let j = 0; j < FAN.rows; j += step) { radii.push(FAN.near + (FAN.far - FAN.near) * Math.pow(j / (FAN.rows - 1), FAN.bend)); rowOf.push(j); }
  const w = columns + 1, n = w * radii.length, pos = new Float32Array(n * 3), fan = new Float32Array(n * 2), rise = new Float32Array(n);
  let p = 0;
  radii.forEach((r, i) => {
    const wider = smooth(60, 4, r); // up close the fan opens, so its edge is never in view
    for (let c = 0; c < w; c++, p++) {
      const u = (c + first) / (FAN.columns - 1), t = (u * 2 - 1) * (FAN.half + (Math.PI * 0.62 / (columns / (FAN.columns - 1)) - FAN.half) * wider), x = Math.sin(t) * r, z = -Math.cos(t) * r;
      const y = rowOf[i] < 0 ? height(x, z) : ground.heights[rowOf[i] * FAN.columns + c + first];
      pos.set([x, y, z], p * 3); fan.set([u, rowOf[i] < 0 ? 0 : rowOf[i] / (FAN.rows - 1)], p * 2); rise[p] = (y - 1.55) / r;
    }
  });
  const index: number[] = [], top = new Float32Array(w).fill(-9);
  for (let i = 0; i < radii.length - 1; i++) {
    for (let c = 0; c < columns; c++) {
      const a = i * w + c, b = a + 1, e = a + w, f = e + 1;
      if (radii[i] > 150 && Math.max(rise[a], rise[b], rise[e], rise[f]) < Math.min(top[c], top[c + 1]) - 0.012) continue;
      index.push(a, b, e, b, f, e);
    }
    for (let c = 0; c < w; c++) top[c] = Math.max(top[c], rise[i * w + c]);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("fan", new BufferAttribute(fan, 2));
  g.setIndex(new BufferAttribute(new Uint32Array(index), 1));
  g.computeVertexNormals();
  return g;
}
