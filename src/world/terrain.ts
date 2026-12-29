// The valley as a height function, in real metres. The viewer stands at 0,0 and looks toward -Z.
// Water level is y = 0. Nothing here depends on entries.
import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three";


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
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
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
function measured(x: number, z: number) {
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
// Asked hundreds of thousands of times, so a coarse table answers for places well away from the shoreline. Near it, it is exact
const COARSE = { x: -330, z: -530, step: 5, w: 134, d: 134 }, far = new Float32Array(COARSE.w * COARSE.d);
for (let j = 0; j < COARSE.d; j++) for (let i = 0; i < COARSE.w; i++) far[j * COARSE.w + i] = measured(COARSE.x + i * COARSE.step, COARSE.z + j * COARSE.step);
/** Metres to the lake's edge. Negative over water. */
export function shoreDistance(x: number, z: number) {
  const u = (x - COARSE.x) / COARSE.step, v = (z - COARSE.z) / COARSE.step;
  if (u < 0 || v < 0 || u >= COARSE.w - 1 || v >= COARSE.d - 1) return measured(x, z);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * COARSE.w + i, d = (far[k] * (1 - a) + far[k + 1] * a) * (1 - b) + (far[k + COARSE.w] * (1 - a) + far[k + COARSE.w + 1] * a) * b;
  return Math.abs(d) < 8 ? measured(x, z) : d;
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
  // Level only where the hall stands. Towards the water it falls away unevenly, like any bank
  bank += (3.1 + (noise2(x * 0.13 + 60, z * 0.13) - 0.5) * 2.6 * smooth(13, 24, Math.hypot(x - 15, z + 128)) - bank) * smooth(33, 17, Math.hypot((x - 15) * 0.82, z + 128)) * smooth(1, 15, d + noise2(x * 0.3, z * 0.3) * 3);
  // A wooded bluff on the right shore: the steps climb it, and the house has a shelf cut into its foot
  const hill = Math.hypot(x - 72, z + 138);
  if (hill < 44) {
    bank += Math.pow(smooth(44, 4, hill), 1.15) * 20 * (0.8 + 0.4 * noise2(x * 0.09 + 3, z * 0.09)) + (noise2(x * 0.24, z * 0.24 + 7) - 0.5) * 2.4 * smooth(42, 24, hill) * smooth(3, 10, hill);
    bank += (6.6 - bank) * smooth(19, 8, Math.hypot(x - 57.5, z + 123.5));
  }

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

// Past the edge of the carved fan the mountains repeat in mirror, so there is a valley wherever you look
const mirror = (t: number) => (Math.abs(t) > FAN.half ? Math.sign(t) * (2 * FAN.half - Math.abs(t)) : t);
const across = (x: number, z: number) => clamp((mirror(Math.atan2(x, -z)) / FAN.half + 1) / 2);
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

// A round mesh: tight triangles at your feet, wide ones on the peaks. Behind you the carved mountains are repeated in mirror.
// `home` holds only the triangles the first view can show. `wedges` are the whole land in slices, so that while
// travelling only the slices in view are drawn.
export function landGeometry(ground: Ground, halfAngle: number, step: number) {
  const radii: number[] = [], rowOf: number[] = [], back = 80, columns = FAN.columns - 1 + back * 2, turn = (Math.PI - FAN.half) / back;
  for (let i = 0; i < 104; i++) radii.push(0.4 * Math.pow(56 / 0.4, i / 104));
  for (let r = 56; r < FAN.near; r += 1.5 + r * 0.004) radii.push(r);
  rowOf.push(...radii.map(() => -1));
  for (let j = 0; j < FAN.rows; j += step) { radii.push(FAN.near + (FAN.far - FAN.near) * Math.pow(j / (FAN.rows - 1), FAN.bend)); rowOf.push(j); }
  const w = columns + 1, n = w * radii.length, pos = new Float32Array(n * 3), fan = new Float32Array(n * 3), rise = new Float32Array(n), angles: number[] = [], us: number[] = [];
  for (let c = 0; c < w; c++) {
    const k = c - back, out = k < 0 ? -k : Math.max(0, k - FAN.columns + 1), side = k < 0 ? -1 : 1;
    angles.push(out ? side * (FAN.half + out * turn) : (k / (FAN.columns - 1)) * 2 * FAN.half - FAN.half);
    us.push(clamp((mirror(angles[c]) / FAN.half + 1) / 2));
  }
  let p = 0;
  radii.forEach((r, i) => {
    // Up close the columns are only centimetres apart, so not each of them needs its own height
    const skip = rowOf[i] >= 0 ? 1 : r < 40 ? 4 : r < 110 ? 2 : 1, row: number[] = [];
    if (skip > 1) for (let c = 0; c < w + skip; c += skip) { const t = angles[Math.min(c, w - 1)]; row.push(height(Math.sin(t) * r, -Math.cos(t) * r)); }
    for (let c = 0; c < w; c++, p++) {
      const t = angles[c], u = us[c], x = Math.sin(t) * r, z = -Math.cos(t) * r, mirrored = Math.abs(t) > FAN.half + 1e-6;
      const y = skip > 1 ? lerp(row[(c / skip) | 0], row[((c / skip) | 0) + 1], (c % skip) / skip) : rowOf[i] < 0 ? height(x, z) : mirrored ? lerp(Math.max(2, ground.heights[rowOf[i] * FAN.columns + Math.round(u * (FAN.columns - 1))]), 30, smooth(2.5, 3, Math.abs(t))) : ground.heights[rowOf[i] * FAN.columns + c - back];
      pos.set([x, y, z], p * 3); fan.set([u, rowOf[i] < 0 ? 0 : rowOf[i] / (FAN.rows - 1), mirrored ? 1 : 0], p * 3); rise[p] = (y - 1.55) / r;
    }
  });
  const slices = 14, wedges: number[][] = Array.from({ length: slices * 2 }, () => []), home: number[] = [], top = new Float32Array(w).fill(-9);
  for (let i = 0; i < radii.length - 1; i++) {
    for (let c = 0; c < columns; c++) {
      const a = i * w + c, b = a + 1, e = a + w, f = e + 1;
      wedges[Math.min(slices - 1, Math.floor((c / columns) * slices)) + (radii[i] < FAN.near ? 0 : slices)].push(a, b, e, b, f, e);
      if (Math.abs(angles[c]) > (radii[i] < 14 ? 1.7 : halfAngle) || (radii[i] > 150 && Math.max(rise[a], rise[b], rise[e], rise[f]) < Math.min(top[c], top[c + 1]) - 0.012)) continue;
      home.push(a, b, e, b, f, e);
    }
    for (let c = 0; c < w; c++) top[c] = Math.max(top[c], rise[i * w + c]);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("fan", new BufferAttribute(fan, 3));
  g.setIndex(wedges.flat());
  g.computeVertexNormals();
  g.setIndex(new BufferAttribute(new Uint32Array(home), 1));
  const pieces = wedges.map((list) => {
    const s = new BufferGeometry(), box = new Box3(), v = new Vector3();
    for (const [name, a] of Object.entries(g.attributes)) s.setAttribute(name, a);
    s.setIndex(new BufferAttribute(new Uint32Array(list), 1));
    for (let i = 0; i < list.length; i += 3) box.expandByPoint(v.fromArray(pos, list[i] * 3));
    s.boundingSphere = box.getBoundingSphere(new Sphere());
    return s;
  });
  return { home: g, wedges: pieces };
}
