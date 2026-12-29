// Grey building blocks, in metres. Step 2 replaces surfaces, not proportions.
import { BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, Euler, ExtrudeGeometry, IcosahedronGeometry, Matrix4, Path, Quaternion, Shape, ShapeGeometry, SphereGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { noise2, rng } from "./terrain";

type V3 = [number, number, number];

export class Kit {
  private parts: BufferGeometry[] = [];
  add(g: BufferGeometry, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 = [1, 1, 1]) {
    const flat = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
    flat.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)));
    this.parts.push(flat);
    return this;
  }
  box(w: number, h: number, d: number, at: V3, turn?: V3) {
    return this.add(new BoxGeometry(w, h, d), at, turn);
  }
  take(other: Kit, at: V3, turn: V3 = [0, 0, 0]) {
    return this.add(other.done(), at, turn);
  }
  done() {
    return mergeGeometries(this.parts);
  }
}

// ---- Pointed windows ----
function lancet<T extends Path>(p: T, x: number, y: number, w: number, h: number) {
  const r = w / 2, spring = y + h - w * 1.05;
  p.moveTo(x - r, y);
  p.lineTo(x + r, y);
  p.lineTo(x + r, spring);
  p.quadraticCurveTo(x + r, y + h - w * 0.35, x, y + h);
  p.quadraticCurveTo(x - r, y + h - w * 0.35, x - r, spring);
  p.closePath();
  return p;
}
type Window = [x: number, y: number, w: number, h: number];
const wall = (outline: [number, number][], windows: Window[], thick: number) => {
  const s = new Shape();
  outline.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  for (const w of windows) s.holes.push(lancet(new Path(), ...w));
  return new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 7 });
};
const glass = (w: Window) => new ShapeGeometry(lancet(new Shape(), ...w), 7);

// A stone hall: long side along X, front toward +Z, its left gable toward -X.
export function hall(L: number, W: number, eave: number, ridge: number, bays: number, win: { w: number; h: number; y: number }, gable: Window[]) {
  const stone = new Kit(), roof = new Kit(), lit = new Kit(), T = 0.9;
  const pitch = L / bays, long: Window[] = Array.from({ length: bays }, (_, i) => [-L / 2 + pitch * (i + 0.5), win.y, win.w, win.h]);
  const face: [number, number][] = [[-L / 2, -4], [L / 2, -4], [L / 2, eave], [-L / 2, eave]];
  const end: [number, number][] = [[-W / 2, -4], [W / 2, -4], [W / 2, eave], [0, ridge], [-W / 2, eave]];
  stone.add(wall(face, long, T), [0, 0, W / 2 - T]);
  stone.add(wall(face, [], T), [0, 0, -W / 2]);
  stone.add(wall(end, gable, T), [-L / 2, 0, 0], [0, -Math.PI / 2, 0], [1, 1, -1]);
  stone.add(wall(end, [], T), [L / 2 - T, 0, 0], [0, Math.PI / 2, 0]);
  for (const w of long) {
    lit.add(glass(w), [0, 0, W / 2 - T * 0.72]);
    stone.box(0.13, w[3], 0.16, [w[0], w[1] + w[3] / 2, W / 2 - T * 0.6]);
    for (let k = 1; k < 4; k++) stone.box(w[2], 0.09, 0.12, [w[0], w[1] + (w[3] * k) / 4.6, W / 2 - T * 0.6]);
    stone.box(w[2] + 0.7, 0.28, 0.5, [w[0], w[1] - 0.14, W / 2 + 0.05]);
  }
  for (const w of gable) {
    lit.add(glass(w), [-L / 2 + T * 0.72, 0, 0], [0, -Math.PI / 2, 0]);
    stone.box(0.16, w[3], 0.14, [-L / 2 + T * 0.55, w[1] + w[3] / 2, w[0]]);
    if (w[2] > 3) for (const z of [-0.25, 0.25]) stone.box(0.2, w[3] * 0.8, 0.17, [-L / 2 + T * 0.5, w[1] + w[3] * 0.4, w[0] + z * w[2]]);
    for (let k = 1; k < 5; k++) stone.box(0.12, 0.12, w[2], [-L / 2 + T * 0.55, w[1] + (w[3] * k) / 6.4, w[0]]);
  }
  // Buttresses between the bays, in two steps, and a plinth
  for (let i = 0; i <= bays; i++) {
    const x = -L / 2 + pitch * i;
    for (const s of [1, -1]) {
      stone.box(0.95, eave * 0.62 + 4, 1.5, [x, (eave * 0.62 - 4) / 2, s * (W / 2 + 0.6)]);
      stone.box(0.8, eave * 0.3, 0.85, [x, eave * 0.72, s * (W / 2 + 0.32)]);
    }
  }
  stone.box(L + 0.7, 4.9, W + 0.7, [0, -1.95, 0]);
  stone.box(L + 0.5, 0.42, W + 0.6, [0, eave - 0.1, 0]);
  // Steep roof with thickness and a slightly sagging ridge
  const run = Math.hypot(W / 2 + 0.7, ridge - eave + 0.4), tilt = Math.atan2(ridge - eave, W / 2);
  for (const s of [1, -1]) roof.box(L + 0.5, 0.34, run, [0, (eave + ridge) / 2 + 0.12, s * (W / 4 + 0.2)], [s * tilt, 0, 0]);
  roof.box(L + 0.8, 0.34, 0.5, [0, ridge + 0.26, 0]);
  // Gable copings
  for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) for (const s of [1, -1]) stone.box(0.7, 0.4, run, [x, (eave + ridge) / 2 + 0.36, s * (W / 4 + 0.16)], [s * tilt, 0, 0]);
  return { stone, roof, lit };
}

// The reading hall with the wings a full year has given it.
export function library() {
  const stone = new Kit(), roof = new Kit(), lit = new Kit();
  const put = (b: ReturnType<typeof hall>, at: V3, turn: V3 = [0, 0, 0]) => {
    stone.take(b.stone, at, turn); roof.take(b.roof, at, turn); lit.take(b.lit, at, turn);
  };
  const main = hall(25, 11.5, 9.6, 18.2, 6, { w: 1.65, h: 6.4, y: 1.9 }, [[0, 1.9, 5.4, 10.6]]);
  put(main, [0, 0, 0]);
  // A lower wing runs on behind, and an older low range steps toward the water
  put(hall(15, 8, 5.4, 11, 4, { w: 1.15, h: 3.3, y: 1.3 }, [[0, 1.4, 1.5, 5.6]]), [18.5, -0.3, -3.6]);
  put(hall(9.5, 6.4, 3.7, 8.2, 3, { w: 0.95, h: 2.1, y: 1 }, [[-1.1, 1, 0.85, 2.6], [1.1, 1, 0.85, 2.6]]), [7.2, -0.6, 8.6], [0, Math.PI / 2, 0]);
  // Stair tower at the join
  const tx = 13.4, tz = -6.2;
  stone.box(5.6, 21, 5.6, [tx, 6.6, tz]);
  stone.box(6.1, 0.4, 6.1, [tx, 12.4, tz]);
  stone.box(6.3, 0.6, 6.3, [tx, 17.1, tz]);
  roof.add(new ConeGeometry(4.75, 3.7, 4), [tx, 19.2, tz], [0, Math.PI / 4, 0]);
  for (const y of [8.4, 13.4]) {
    lit.add(glass([0, 0, y > 12 ? 1.7 : 0.8, y > 12 ? 2.9 : 2]), [tx, y, tz + 2.83]);
    lit.add(glass([0, 0, y > 12 ? 1.7 : 0.8, y > 12 ? 2.9 : 2]), [tx - 2.83, y, tz], [0, -Math.PI / 2, 0]);
  }
  // Chimneys, a small ridge lantern
  for (const [cx, cy, cz, h] of [[-3.1, 17.6, -2.6, 7.4], [6.2, 17.6, -2.6, 7.4], [22.5, 10.4, -4.8, 5]]) {
    stone.box(1.25, h, 2.1, [cx, cy, cz]).box(1.6, 0.35, 2.45, [cx, cy + h / 2, cz]);
    for (const z of [-0.6, 0, 0.6]) stone.add(new CylinderGeometry(0.2, 0.25, 0.8, 7), [cx, cy + h / 2 + 0.5, cz + z]);
  }
  // Dormers light the upper shelves
  for (const x of [-6.25, 2.08, 8.3]) {
    stone.box(1.9, 2.3, 2.6, [x, 12, 3.3]);
    lit.add(glass([0, 0, 1.15, 1.7]), [x, 11.2, 4.62]);
    for (const k of [1, -1]) roof.box(1.55, 0.16, 3.2, [x + k * 0.58, 13.55, 3.2], [0, 0, -k * 0.75]);
  }
  // Terrace and steps down to the water
  stone.box(33, 3.2, 5.4, [-1, -1.9, 10.4]);
  for (let i = 0; i < 9; i++) stone.box(5, 0.34, 0.75, [-8.4, -0.55 - i * 0.32, 13.4 + i * 0.7]);
  for (let i = 0; i < 13; i++) if (Math.abs(-15.6 + i * 2.5 + 8.4) > 2.7) stone.box(0.34, 0.95, 0.34, [-15.6 + i * 2.5, 0.15, 12.8]);
  return { stone: stone.done(), roof: roof.done(), lit: lit.done() };
}

// ---- Bridge: arches across the narrows, rising gently to the middle ----
export function bridge(length: number, spans: number) {
  const kit = new Kit(), W = 4.4, rise = (x: number) => 6.2 + 3.3 * Math.cos((x / length) * Math.PI);
  const s = new Shape(), n = 28;
  s.moveTo(-length / 2 - 6, -4);
  for (let i = 0; i <= n; i++) { const x = -length / 2 - 6 + ((length + 12) * i) / n; s.lineTo(x, rise(x)); }
  s.lineTo(length / 2 + 6, -4);
  s.closePath();
  const widths = Array.from({ length: spans }, (_, i) => 1 + 0.42 * Math.sin(((i + 0.5) / spans) * Math.PI));
  const pier = 1.9, free = length - pier * (spans + 1), sum = widths.reduce((a, b) => a + b, 0);
  let x = -length / 2 + pier;
  const piers: number[] = [];
  for (const w of widths) {
    const span = (free * w) / sum, mid = x + span / 2, top = rise(mid) - 1.15, h = new Path();
    h.moveTo(mid - span / 2, -3.7);
    h.lineTo(mid + span / 2, -3.7);
    h.lineTo(mid + span / 2, 0.9);
    h.absellipse(mid, 0.9, span / 2, top - 0.9, 0, Math.PI, false, 0);
    h.closePath();
    s.holes.push(h);
    piers.push(x - pier / 2);
    x += span + pier;
  }
  piers.push(x - pier / 2);
  kit.add(new ExtrudeGeometry(s, { depth: W, bevelEnabled: false, curveSegments: 14 }), [0, 0, -W / 2]);
  for (const p of piers) for (const side of [1, -1]) kit.add(new CylinderGeometry(0.05, 1.35, 6.4, 4), [p, 0.4, side * (W / 2 + 0.25)], [0, Math.PI / 4, 0]);
  for (const side of [1, -1])
    for (let i = 0; i < n; i++) {
      const a = -length / 2 - 6 + ((length + 12) * i) / n, b = a + (length + 12) / n, ya = rise(a), yb = rise(b);
      kit.box(Math.hypot(b - a, yb - ya) + 0.06, 0.95, 0.38, [(a + b) / 2, (ya + yb) / 2 + 0.45, side * (W / 2 - 0.12)], [0, 0, Math.atan2(yb - ya, b - a)]);
    }
  return kit.done();
}

// ---- Table under the trees ----
export function longTable(length: number) {
  const kit = new Kit(), r = rng(4);
  kit.box(length, 0.07, 0.98, [0, 0.75, 0]).box(length - 0.3, 0.26, 0.05, [0, 0.6, 0.5]);
  for (let x = -length / 2 + 0.5; x < length / 2; x += 2.1) for (const z of [-0.36, 0.36]) kit.box(0.09, 0.76, 0.09, [x, 0.37, z]);
  for (let i = 0; i < Math.floor(length / 0.72); i++)
    for (const s of [1, -1]) {
      const x = -length / 2 + 0.45 + i * 0.72 + (r() - 0.5) * 0.1, z = s * (0.82 + r() * 0.24), y = (r() - 0.5) * 0.5, c = Math.cos(y), n = Math.sin(y);
      kit.box(0.44, 0.05, 0.42, [x, 0.45, z], [0, y, 0]).box(0.44, 0.5, 0.05, [x + n * 0.2 * s, 0.76, z + c * 0.2 * s], [0, y, 0]);
      for (const [a, b] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) kit.box(0.045, 0.45, 0.045, [x + a, 0.22, z + b]);
    }
  for (let i = 0; i < length * 2.2; i++) kit.add(new CylinderGeometry(0.05 + r() * 0.08, 0.05 + r() * 0.06, 0.05 + r() * 0.24, 7), [(r() - 0.5) * (length - 0.5), 0.87, (r() - 0.5) * 0.7]);
  return kit.done();
}
export function rope(a: V3, b: V3, sag: number, lamps: number, seed: number) {
  const r = rng(seed), A = new Vector3(...a), B = new Vector3(...b);
  const at = (t: number) => A.clone().lerp(B, t).add(new Vector3(0, -sag * 4 * t * (1 - t), 0));
  const cord = new Kit().add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12))), 26, 0.012, 3));
  const bulbs: { p: V3; r: number }[] = [];
  for (let i = 0; i < lamps; i++) {
    const p = at((i + 0.7 + r() * 0.5) / (lamps + 0.6)), drop = 0.15 + r() * 0.7, size = 0.13 + r() * r() * 0.15;
    cord.add(new CylinderGeometry(0.008, 0.008, drop, 3), [p.x, p.y - drop / 2, p.z]);
    bulbs.push({ p: [p.x, p.y - drop - size, p.z], r: size });
  }
  return { cord: cord.done(), bulbs };
}

// A person, 1.72 m, to keep the scale honest
export function figure() {
  return new Kit()
    .add(new CylinderGeometry(0.15, 0.25, 0.92, 8), [0, 0.98, 0]).add(new CylinderGeometry(0.09, 0.08, 0.6, 6), [-0.09, 0.3, 0]).add(new CylinderGeometry(0.09, 0.08, 0.6, 6), [0.09, 0.3, 0])
    .add(new SphereGeometry(0.115, 10, 8), [0, 1.6, 0.01]).add(new CylinderGeometry(0.045, 0.04, 0.6, 5), [-0.24, 1.08, 0.03], [0.1, 0, -0.16]).add(new CylinderGeometry(0.045, 0.04, 0.6, 5), [0.24, 1.08, 0.05], [0.24, 0, 0.16]).done();
}

// ---- Trees: each species has several ages, none of them regular ----
export function conifer(seed: number, tiers: number, sides: number) {
  const r = rng(seed * 733), kit = new Kit(), full = 0.13 + r() * 0.07, lean = (r() - 0.5) * 0.05, start = 0.06 + r() * 0.13;
  if (tiers > 4) kit.add(new CylinderGeometry(0.004, 0.016, 1, 5, 1, true), [lean * 0.4, 0.5, 0]); // far away, no trunk is visible
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, y = start + (1 - start) * Math.pow(t, 0.92), w = full * Math.pow(1 - t, 0.82) * (0.75 + r() * 0.5) + 0.006, h = ((1 - start) / tiers) * (1.7 + r() * 0.7);
    const g = new ConeGeometry(w, h, sides, 1, true), p = g.attributes.position;
    const push = Array.from({ length: sides }, () => 0.55 + r() * 0.8);
    for (let v = 0; v < p.count; v++) if (p.getY(v) < 0) {
      const k = push[v % (sides + 1) % sides];
      p.setXYZ(v, p.getX(v) * k, p.getY(v) - w * 0.32 * k, p.getZ(v) * k);
    }
    g.computeVertexNormals();
    kit.add(g, [lean * t + (r() - 0.5) * 0.01, y + h * 0.36, (r() - 0.5) * 0.01], [0, r() * 6, 0]);
  }
  return kit.done();
}
export function broadleaf(seed: number, clumps: number, detail: number) {
  const r = rng(seed * 317), kit = new Kit(), bend = (r() - 0.5) * 0.14;
  const fork = new Vector3(bend, 0.36, 0);
  kit.add(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, -0.02, 0), new Vector3(bend * 0.3, 0.18, 0.012), fork]), 6, 0.021, 7));
  const limbs = 5 + Math.floor(clumps / 9);
  for (let l = 0; l < limbs; l++) {
    const a = (l / limbs) * 6.28 + r() * 0.8, reach = 0.2 + r() * 0.2, top = 0.55 + r() * 0.36 - reach * 0.35;
    const tip = new Vector3(bend + Math.cos(a) * reach, top, Math.sin(a) * reach);
    const limb = new CatmullRomCurve3([fork.clone().add(new Vector3(0, -0.06 + r() * 0.05, 0)), fork.clone().lerp(tip, 0.45).add(new Vector3(0, 0.05, 0)), tip]);
    kit.add(new TubeGeometry(limb, detail ? 6 : 2, 0.0085, detail ? 5 : 3));
    for (let i = 0; i < Math.ceil(clumps / limbs); i++) {
      const p = limb.getPoint(0.34 + 0.7 * r()), size = 0.03 + r() * 0.045;
      kit.add(lump(seed * 40 + l * 9 + i, detail, 0.62), [p.x + (r() - 0.5) * 0.2, p.y + (r() - 0.3) * 0.13, p.z + (r() - 0.5) * 0.2], [0, r() * 6, 0], [size * 1.3, size * (0.6 + r() * 0.25), size * 1.3]);
    }
  }
  return kit.done();
}
export function lump(seed: number, detail: number, rough: number) {
  const ball = new IcosahedronGeometry(1, detail);
  ball.deleteAttribute("uv"); ball.deleteAttribute("normal");
  const g = mergeVertices(ball, 1e-3), p = g.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + (noise2(v.x * 1.7 + seed * 3.1, v.y * 1.7 + v.z * 1.3 + seed) - 0.5) * rough * 2 + (noise2(v.x * 4.2 + seed, v.z * 4.2 - v.y * 3) - 0.5) * rough * 0.7;
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
// One reed: a curved blade, sometimes with a seed head
export function reed(bend: number, head: boolean) {
  const pts = Array.from({ length: 6 }, (_, i) => new Vector3(bend * Math.pow(i / 5, 2.2), i / 5, 0));
  const kit = new Kit(), g = new TubeGeometry(new CatmullRomCurve3(pts), 5, 0.0052, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = bend * Math.pow(Math.max(0, y), 2.2); p.setX(i, x + (p.getX(i) - x) * (1.3 - y)); p.setZ(i, p.getZ(i) * 0.5); }
  kit.add(g);
  if (head) kit.add(new CylinderGeometry(0.0105, 0.0105, 0.1, 6), [bend * 0.86, 0.95, 0], [0, 0, -bend * 1.6]);
  return kit.done();
}
