// Everything built or grown in the valley, in metres.
import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, Path, Quaternion, Shape, ShapeGeometry, TubeGeometry, CatmullRomCurve3, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp, noise2, rng } from "./terrain";

export type V3 = [number, number, number];

export class Kit {
  private parts: BufferGeometry[] = [];
  mark = 0; // 0 rubble wall, 1 dressed stone
  add(g: BufferGeometry, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: V3 = [1, 1, 1]) {
    const flat = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(flat.attributes)) if (!["position", "normal", "uv", "mark"].includes(name)) flat.deleteAttribute(name);
    if (!flat.attributes.mark) flat.setAttribute("mark", new BufferAttribute(new Float32Array(flat.attributes.position.count).fill(this.mark), 1));
    const m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size));
    flat.applyMatrix4(m);
    if (m.determinant() < 0) for (const a of Object.values(flat.attributes)) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { // keep outsides outside
      const k = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, k);
    }
    this.parts.push(flat);
    return this;
  }
  dressed() { this.mark = 1; return this; }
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
  stone.dressed();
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
      stone.mark = 0;
      stone.box(0.95, eave * 0.62 + 4, 1.5, [x, (eave * 0.62 - 4) / 2, s * (W / 2 + 0.6)]);
      stone.box(0.8, eave * 0.3, 0.85, [x, eave * 0.72, s * (W / 2 + 0.32)]);
      stone.dressed().box(1.1, 0.16, 1.7, [x, eave * 0.62 + 0.06, s * (W / 2 + 0.58)], [s * 0.35, 0, 0]);
    }
  }
  stone.mark = 0;
  stone.box(L + 0.7, 4.9, W + 0.7, [0, -1.95, 0]).dressed().box(L + 0.95, 0.18, W + 0.95, [0, 0.52, 0]);
  stone.box(L + 0.5, 0.42, W + 0.6, [0, eave - 0.1, 0]);
  // Steep roof with thickness and a slightly sagging ridge
  const run = Math.hypot(W / 2 + 0.7, ridge - eave + 0.4), tilt = Math.atan2(ridge - eave, W / 2);
  for (const s of [1, -1]) roof.box(L + 0.5, 0.34, run, [0, (eave + ridge) / 2 + 0.12, s * (W / 4 + 0.2)], [s * tilt, 0, 0]);
  roof.box(L + 0.8, 0.34, 0.5, [0, ridge + 0.26, 0]);
  // Gable copings
  for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) for (const s of [1, -1]) stone.box(0.7, 0.4, run, [x, (eave + ridge) / 2 + 0.36, s * (W / 4 + 0.16)], [s * tilt, 0, 0]);
  return { stone, roof, lit };
}

/** The inner faces of the reading hall, with its windows left open: walls, and the underside of the roof. */
export function hallLining() {
  const walls = new Kit(), wood = new Kit(), L = 23.2, W = 9.7, eave = 9.6, ridge = 17.4, floor = 0.5;
  const long: Window[] = Array.from({ length: 6 }, (_, i) => [-12.5 + (25 / 6) * (i + 0.5), 1.9, 1.75, 6.5]);
  const face: [number, number][] = [[-L / 2, floor], [L / 2, floor], [L / 2, eave], [-L / 2, eave]], end: [number, number][] = [[-W / 2, floor], [W / 2, floor], [W / 2, eave], [0, ridge], [-W / 2, eave]];
  walls.add(wall(face, long, 0.02), [0, 0, W / 2]).add(wall(face, [], 0.02), [0, 0, -W / 2 - 0.02]);
  walls.add(wall(end, [[0, 1.9, 5.5, 10.7]], 0.02), [-L / 2 + 0.02, 0, 0], [0, -Math.PI / 2, 0]).add(wall(end, [], 0.02), [L / 2, 0, 0], [0, Math.PI / 2, 0]);
  const run = Math.hypot(W / 2, ridge - eave), tilt = Math.atan2(ridge - eave, W / 2);
  for (const s of [1, -1]) wood.box(L, 0.05, run + 0.4, [0, (eave + ridge) / 2, s * (W / 4)], [s * tilt, 0, 0]);
  for (let i = 0; i <= 6; i++) { // roof timbers rest between the windows
    const x = -11.4 + i * 3.8;
    wood.box(0.3, 0.42, W, [x, eave - 0.15, 0]).box(0.24, 4.6, 0.24, [x, eave + 2.2, 0]);
    for (const s of [1, -1]) wood.box(0.26, 0.34, run, [x, (eave + ridge) / 2 - 0.2, s * (W / 4 - 0.1)], [s * tilt, 0, 0]).box(0.2, 0.22, 2.7, [x, eave - 1.1, s * (W / 2 - 0.95)], [s * -0.85, 0, 0]);
  }
  for (const s of [1, -1]) for (const y of [eave + 2.6, eave + 5.2]) wood.box(L, 0.2, 0.2, [0, y, s * (W / 2) * (1 - (y - eave) / (ridge - eave)) - s * 0.2]);
  return { walls: walls.done(), wood: wood.done() };
}

/** Terrace and steps down to the water. */
export function terrace() {
  const stone = new Kit();
  stone.box(33, 3.2, 5.4, [-1, -1.9, 10.4]).dressed().box(33.3, 0.16, 5.7, [-1, -0.26, 10.4]);
  for (let i = 0; i < 9; i++) stone.box(5, 0.34, 0.75, [-8.4, -0.55 - i * 0.32, 13.4 + i * 0.7]);
  for (let i = 0; i < 13; i++) if (Math.abs(-15.6 + i * 2.5 + 8.4) > 2.7) stone.box(0.34, 0.95, 0.34, [-15.6 + i * 2.5, 0.15, 12.8]);
  return stone;
}

// The reading hall. It begins as one hall by the water and gains wings: 1 hall, 2 low range, 3 back wing and tower, 4 dormers and chimneys.
export function library(stage = 4) {
  const stone = new Kit(), roof = new Kit(), lit = new Kit();
  const put = (b: ReturnType<typeof hall>, at: V3, turn: V3 = [0, 0, 0]) => {
    stone.take(b.stone, at, turn); roof.take(b.roof, at, turn); lit.take(b.lit, at, turn);
  };
  const main = hall(25, 11.5, 9.6, 18.2, 6, { w: 1.65, h: 6.4, y: 1.9 }, [[0, 1.9, 5.4, 10.6]]);
  put(main, [0, 0, 0]);
  // A lower wing runs on behind, and an older low range steps toward the water
  if (stage > 2) put(hall(15, 8, 5.4, 11, 4, { w: 1.15, h: 3.3, y: 1.3 }, [[0, 1.4, 1.5, 5.6]]), [18.5, -0.3, -3.6]);
  if (stage > 1) put(hall(9.5, 6.4, 3.7, 8.2, 3, { w: 0.95, h: 2.1, y: 1 }, [[-1.1, 1, 0.85, 2.6], [1.1, 1, 0.85, 2.6]]), [7.2, -0.6, 8.6], [0, Math.PI / 2, 0]);
  // Stair tower at the join
  if (stage > 2) {
  const tx = 13.4, tz = -6.2;
  stone.box(5.6, 21, 5.6, [tx, 6.6, tz]).dressed();
  stone.box(6.1, 0.4, 6.1, [tx, 12.4, tz]);
  stone.box(6.3, 0.6, 6.3, [tx, 17.1, tz]);
  roof.add(new ConeGeometry(4.75, 3.7, 4), [tx, 19.2, tz], [0, Math.PI / 4, 0]);
  for (const y of [8.4, 13.4]) {
    lit.add(glass([0, 0, y > 12 ? 1.7 : 0.8, y > 12 ? 2.9 : 2]), [tx, y, tz + 2.83]);
    lit.add(glass([0, 0, y > 12 ? 1.7 : 0.8, y > 12 ? 2.9 : 2]), [tx - 2.83, y, tz], [0, -Math.PI / 2, 0]);
  }
  }
  // Chimneys, a small ridge lantern
  if (stage > 1) for (const [cx, cy, cz, h] of [[-3.1, 17.6, -2.6, 7.4], [6.2, 17.6, -2.6, 7.4], [22.5, 10.4, -4.8, 5]].slice(0, stage > 2 ? 3 : 1)) {
    stone.mark = 0;
    stone.box(1.25, h, 2.1, [cx, cy, cz]).dressed().box(1.6, 0.35, 2.45, [cx, cy + h / 2, cz]);
    for (const z of [-0.6, 0, 0.6]) stone.add(new CylinderGeometry(0.2, 0.25, 0.8, 7), [cx, cy + h / 2 + 0.5, cz + z]);
  }
  // Dormers light the upper shelves
  if (stage > 3) for (const x of [-6.25, 2.08, 8.3]) {
    stone.box(1.9, 2.3, 2.6, [x, 12, 3.3]);
    lit.add(glass([0, 0, 1.15, 1.7]), [x, 11.2, 4.62]);
    for (const k of [1, -1]) roof.box(1.55, 0.16, 3.2, [x + k * 0.58, 13.55, 3.2], [0, 0, -k * 0.75]);
  }
  stone.take(terrace(), [0, 0, 0]);
  return { stone: stone.done(), roof: roof.done(), lit: lit.done() };
}

// ---- Bridge: arches across the narrows, rising gently to the middle. This is its inside, narrower than the stones around it ----
export function bridge(length: number, spans: number) {
  const kit = new Kit(), W = 3.3, rise = (x: number) => 6.2 + 3.3 * Math.cos((x / length) * Math.PI);
  const s = new Shape(), n = 28;
  s.moveTo(-length / 2 - 6, -4);
  for (let i = 0; i <= n; i++) { const x = -length / 2 - 6 + ((length + 12) * i) / n; s.lineTo(x, rise(x)); }
  s.lineTo(length / 2 + 6, -4);
  s.closePath();
  const widths = Array.from({ length: spans }, (_, i) => 1 + 0.42 * Math.sin(((i + 0.5) / spans) * Math.PI));
  const pier = 1.9, free = length - pier * (spans + 1), sum = widths.reduce((a, b) => a + b, 0);
  let x = -length / 2 + pier;
  for (const w of widths) {
    const span = (free * w) / sum, mid = x + span / 2, top = rise(mid) - 1.15, h = new Path();
    h.moveTo(mid - span / 2, -3.7);
    h.lineTo(mid + span / 2, -3.7);
    h.lineTo(mid + span / 2, 0.9);
    h.absellipse(mid, 0.9, span / 2, top - 0.9, 0, Math.PI, false, 0);
    h.closePath();
    s.holes.push(h);
    x += span + pier;
  }
  kit.add(new ExtrudeGeometry(s, { depth: W, bevelEnabled: false, curveSegments: 14 }), [0, 0, -W / 2]);
  return kit.done();
}

// ---- Growing things ----
// Leaf geometry holds: position, normal, uv, color (tint x own shade). One unit tall.
class Leaves {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private i: number[] = []; private e: number[] = []; private t: number[] = [];
  // A strip of width w along a list of points. side is the direction of its width
  strip(points: Vector3[], side: Vector3[], widths: number[], normal: (p: Vector3, k: number) => Vector3, uv: (k: number, s: 0 | 1) => [number, number], colour: (k: number) => V3) {
    const base = this.p.length / 3, last = points.length - 1;
    points.forEach((q, j) => {
      const k = j / last, along = points[Math.min(last, j + 1)].clone().sub(points[Math.max(0, j - 1)]).normalize();
      for (const s of [0, 1] as const) {
        const e = (side[j] ?? side[0]).clone().multiplyScalar((s - 0.5) * widths[j]); this.e.push(e.x, e.y, e.z); this.t.push(along.x, along.y, along.z);
        const v = q.clone().addScaledVector(side[j] ?? side[0], (s - 0.5) * widths[j]), n = normal(v, k).normalize();
        this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.u.push(...uv(k, s)); this.c.push(...colour(k));
      }
      if (j < last) { const a = base + j * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
  }
  /** `fine`: thin enough to fall between the dots of a screen, so the shader has to know how wide it is and where it runs. */
  done(fine = false) {
    const g = new BufferGeometry();
    if (fine) for (const [name, a] of [["edge", this.e], ["along", this.t]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(a), 3));
    for (const [name, a, size] of [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.u, 2], ["color", this.c, 3]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(a), size));
    g.setIndex(this.i);
    return g;
  }
}
export type Tree = { wood: BufferGeometry; leaf: BufferGeometry };
const UP = new Vector3(0, 1, 0);

// Fir: whorls of real boughs that droop with age. Foliage picture: boughs in the top row, leaf clusters below
export function fir(seed: number, whorls: number, width: number): Tree {
  const r = rng(seed * 733), leaf = new Leaves(), lean = (r() - 0.5) * 0.04, start = 0.05 + r() * 0.1, bare = r() * 6.28;
  const trunk = new CatmullRomCurve3([new Vector3(0, -0.02, 0), new Vector3(lean * 0.3, 0.45, 0), new Vector3(lean, 0.99, 0)]);
  const wood = new TubeGeometry(trunk, 8, 0.011, 6), wp = wood.attributes.position;
  for (let i = 0; i < wp.count; i++) { const y = clamp(wp.getY(i)), c = trunk.getPoint(clamp(y)); wp.setX(i, c.x + (wp.getX(i) - c.x) * (1.25 - y * 1.15)); wp.setZ(i, wp.getZ(i) * (1.25 - y * 1.15)); }
  for (let w = 0; w < whorls; w++) {
    const t = (w + r() * 0.5) / whorls, y = start + (0.985 - start) * Math.pow(t, 0.94), count = t > 0.9 ? 4 : 6 + ((r() * 2) | 0), foot = trunk.getPoint(clamp(y));
    for (let b = 0; b < count; b++) {
      const a = (b / count) * 6.28 + w * 1.9 + r() * 0.5, thinSide = 0.86 + 0.14 * Math.cos(a - bare), L = width * Math.pow(1 - t, 0.78) * (0.72 + r() * 0.5) * thinSide + 0.014;
      const out = new Vector3(Math.cos(a), 0, Math.sin(a)), across = new Vector3(-out.z, 0, out.x), droop = 0.55 - t * 0.95 + (r() - 0.5) * 0.25, tile = r() > 0.5 ? 0.5 : 0, tone = 0.78 + r() * 0.4;
      const pts = [0, 0.5, 1].map((k) => foot.clone().addScaledVector(out, L * k).addScaledVector(UP, L * (0.12 * k - droop * k * k * 0.8)));
      for (const roll of [r() * 0.5 - 0.25, 1.05 + r() * 0.4]) {
        const side = across.clone().multiplyScalar(Math.cos(roll)).addScaledVector(UP, Math.sin(roll));
        leaf.strip(pts, [side], [L * 0.66, L * 0.66, L * 0.66], (p) => new Vector3(p.x - foot.x, (0.35 + t * 0.3) * L + Math.max(0, p.y - y) * 0.5, p.z - foot.z), (k, s) => [tile + 0.1 + s * 0.3, 0.505 + k * 0.46], (k) => { const q = (0.3 + 0.75 * k) * (0.6 + 0.4 * t) * tone; return [q, q, q]; });
      }
    }
  }
  const tip = trunk.getPoint(1);
  for (const a of [0, 1.57]) leaf.strip([tip.clone().add(new Vector3(0, -0.06, 0)), tip.clone().add(new Vector3(0, 0.02, 0))], [new Vector3(Math.cos(a), 0, Math.sin(a))], [0.035, 0.035], (p) => new Vector3(p.x, 0.4, p.z), (k, s) => [0.1 + s * 0.3, 0.62 + k * 0.35], () => [1, 1, 1]);
  return { wood, leaf: leaf.done() };
}

// Broadleaf: limbs fork twice, leaf clusters sit on the outer twigs, with sky between them
export function oak(seed: number, limbs: number, clusters: number, size: number): Tree {
  const r = rng(seed * 317), leaf = new Leaves(), wood: BufferGeometry[] = [], bend = (r() - 0.5) * 0.1, fork = new Vector3(bend, 0.27 + r() * 0.05, 0), heart = new Vector3(bend, 0.6, 0);
  const limb = (pts: Vector3[], from: number, to: number, sides: number) => {
    const c = new CatmullRomCurve3(pts), n = 7, g = new TubeGeometry(c, n, 1, sides), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (sides + 1)) / n, q = c.getPoint(k), w = from + (to - from) * k; p.setXYZ(i, q.x + (p.getX(i) - q.x) * w, q.y + (p.getY(i) - q.y) * w, q.z + (p.getZ(i) - q.z) * w); }
    g.deleteAttribute("uv"); g.computeVertexNormals(); wood.push(g); return c;
  };
  limb([new Vector3(0, -0.02, 0), new Vector3(bend * 0.2, 0.12, 0.008), fork], 0.031, 0.019, 9);
  for (let l = 0; l < limbs; l++) {
    const a = (l / limbs) * 6.28 + r() * 0.7, up = l === 0 ? 1 : r(), reach = 0.13 + (1 - up) * 0.2 + r() * 0.05, tip = new Vector3(bend + Math.cos(a) * reach, 0.5 + up * 0.36, Math.sin(a) * reach);
    const main = limb([fork.clone().add(new Vector3(0, -0.03, 0)), fork.clone().lerp(tip, 0.45).add(new Vector3((r() - 0.5) * 0.05, 0.015, (r() - 0.5) * 0.05)), tip], 0.013, 0.004, 6);
    for (let s = 0; s < 4; s++) {
      const p = main.getPoint(0.35 + s * 0.2), b = a + (s % 2 ? 1 : -1) * (0.7 + r() * 0.6), e = p.clone().add(new Vector3(Math.cos(b) * (0.09 + r() * 0.08), 0.03 + r() * 0.08, Math.sin(b) * (0.09 + r() * 0.08))), twig = limb([p, p.clone().lerp(e, 0.5).add(new Vector3(0, 0.012, 0)), e], 0.004, 0.0015, 4);
      for (let i = 0; i < clusters / limbs / 4; i++) {
        let q = twig.getPoint(0.25 + r() * 0.75).add(new Vector3((r() - 0.5) * 0.1, (r() - 0.42) * 0.09, (r() - 0.5) * 0.1));
        if (i % 2) for (let go = 0; go < 9; go++) { // the outer skin of the crown
          const t = r() * 6.28, v = -0.35 + r() * 1.35, h = Math.sqrt(Math.max(0, 1 - v * v)), d = 0.8 + r() * 0.24, big = 0.82 + 0.36 * noise2(Math.cos(t) * 1.6 + seed + 5, Math.sin(t) * 1.6 + v * 2 + 5);
          q = new Vector3(bend + Math.cos(t) * h * 0.42 * d * big, 0.6 + v * 0.33 * d * big, Math.sin(t) * h * 0.42 * d * big);
          if (noise2(q.x * 13 + seed, q.y * 13 + q.z * 9 + 20) > 0.43) break;
        }
        const w = size * (0.7 + r() * 0.6), out = q.clone().sub(heart), depth = clamp(Math.hypot(out.x / 0.4, out.y / 0.3, out.z / 0.4)), tone = (0.35 + 0.72 * depth) * (0.8 + r() * 0.35) * (0.72 + 0.4 * clamp((q.y - 0.4) / 0.45)), tile = r() > 0.5 ? 0.5 : 0;
        for (let f = 0; f < 2; f++) {
          const d = new Vector3(r() - 0.5, r() - 0.35, r() - 0.5).normalize(), side = new Vector3().crossVectors(d, new Vector3(r() - 0.5, r() - 0.5, r() - 0.5)).normalize();
          leaf.strip([q.clone().addScaledVector(d, -w / 2), q.clone().addScaledVector(d, w / 2)], [side], [w, w], (v) => out.clone().multiplyScalar(2.2).add(v.clone().sub(q)).add(new Vector3(0, 0.12, 0)), (k, s2) => [tile + 0.03 + s2 * 0.44, 0.03 + k * 0.44], () => { const y = 0.8 + 0.5 * noise2(q.x * 9 + 3, q.y * 9 + q.z * 7 + 8); return [tone * y * 1.1, tone, tone * (1.35 - y * 0.4)]; });
        }
      }
    }
  }
  return { wood: mergeGeometries(wood)!, leaf: leaf.done() };
}

function blade(l: Leaves, r: () => number, at: Vector3, tall: number, wide: number, bend: number, turn: number, low: V3, high: V3, tint = 0, seg = 3) {
  const d = new Vector3(Math.cos(turn), 0, Math.sin(turn)), side = new Vector3(-d.z, 0, d.x), n = d.clone().multiplyScalar(-0.5).add(new Vector3(0, 0.8, 0));
  const pts = Array.from({ length: seg + 1 }, (_, i) => { const k = i / seg; return at.clone().addScaledVector(d, bend * tall * k * k).addScaledVector(UP, tall * k * (1 - bend * 0.28 * k)); });
  l.strip(pts, [side], pts.map((_, i) => Math.max(0.0004, wide * (1 - Math.pow(i / seg, 1.7)))), () => n.clone(), (k) => [tint, k], (k) => low.map((v, c) => v + (high[c] - v) * k) as V3);
}
// Grass in tufts, one unit tall. Real grass is a mix: fresh, dry and bent
export function tuft(seed: number, blades: number, spread: number, wide: number, seg = 3) {
  const r = rng(seed * 97), l = new Leaves();
  for (let i = 0; i < blades; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * spread, dry = r() < 0.16, k = 0.75 + r() * 0.5;
    blade(l, r, new Vector3(Math.cos(a) * d, -0.03, Math.sin(a) * d), 0.45 + r() * 0.55, wide * (0.7 + r() * 0.6), 0.15 + r() * r() * 0.95, a + (r() - 0.5) * 2, [0.022, 0.032, 0.012], dry ? [0.21 * k, 0.17 * k, 0.09 * k] : [0.085 * k, 0.13 * k, 0.04 * k], 0.6, seg);
  }
  return l.done(true);
}
// Reeds: long blades and brown heads
export function reeds(seed: number, count: number, spread: number) {
  const r = rng(seed * 53), l = new Leaves();
  for (let i = 0; i < count; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * spread, p = new Vector3(Math.cos(a) * d, -0.05, Math.sin(a) * d), tall = 0.55 + r() * 0.45, dry = r() < 0.3;
    blade(l, r, p, tall, 0.011 + r() * 0.007, 0.1 + r() * 0.95, r() * 6.28, [0.03, 0.04, 0.016], dry ? [0.25, 0.19, 0.1] : [0.09, 0.135, 0.045], 0.4, 5);
    if (i % 9 === 0) { // a bulrush
      const lean = (r() - 0.5) * 0.42, top = tall * (0.78 + r() * 0.3), long = 0.05 + r() * 0.06, at = (y: number) => p.clone().add(new Vector3(lean * y * y, y, lean * 0.4 * y));
      for (const t of [0, 1.05, 2.1]) {
        const s = new Vector3(Math.cos(t), 0, Math.sin(t)), n = new Vector3(-s.z, 0.1, s.x);
        l.strip([at(0), at(top * 0.5), at(top + 0.05)], [s], [0.0045, 0.004, 0.0022], () => n.clone(), () => [0, 1], (k) => [0.07 + k * 0.05, 0.08 + k * 0.04, 0.035]);
        l.strip([at(top - 0.02 - long), at(top - 0.01 - long), at(top - 0.02), at(top - 0.01)], [s], [0.004, 0.0145, 0.0145, 0.004], (v) => v.clone().sub(at(v.y - p.y)).add(n.clone().multiplyScalar(0.01)), () => [0, 1], () => [0.075, 0.036, 0.016]);
      }
    }
  }
  return l.done(true);
}
// Lupin: a spike of small two-lipped flowers above fingered leaves. Petals take the instance colour
export function lupin(seed: number) {
  const r = rng(seed * 41), l = new Leaves(), lean = (r() - 0.5) * 0.12, at = (y: number) => new Vector3(lean * y * y, y, lean * 0.5 * y * y);
  for (const t of [0, 1.57]) { const s = new Vector3(Math.cos(t), 0, Math.sin(t)); l.strip([at(-0.05), at(0.45), at(0.98)], [s], [0.014, 0.012, 0.004], () => new Vector3(-s.z, 0.2, s.x), () => [0, 1], () => [0.07, 0.1, 0.035]); }
  for (let i = 0; i < 118; i++) {
    const t = Math.pow(i / 118, 0.9), y = 0.42 + t * 0.55, a = i * 2.399 + r() * 0.2, size = 0.044 * (1 - Math.pow(t, 2.4) * 0.8), hang = 0.25 - t * 1.3, out = new Vector3(Math.cos(a), 0, Math.sin(a)), side = new Vector3(-out.z, 0, out.x), p = at(y).addScaledVector(out, 0.008), k = (0.72 + r() * 0.4) * (t > 0.88 ? 0.6 : 1);
    const bud = clamp((t - 0.78) / 0.2) * 0.85, mixed = (v: number): V3 => [v * (1 - bud * 0.86), v * (1 - bud * 0.8), v * (1 - bud * 0.93)];
    const mid = p.clone().addScaledVector(out, size * 0.75).addScaledVector(UP, -hang * size * 0.4), tip = p.clone().addScaledVector(out, size * 1.15).addScaledVector(UP, -hang * size - size * 0.35);
    l.strip([p, mid, tip], [side], [size * 0.35, size * 1.05, size * 0.4], () => out.clone().add(new Vector3(0, 0.6, 0)), () => [1 - bud, 1], (q) => mixed(k * (0.7 + q * 0.4)));
    l.strip([p, p.clone().addScaledVector(out, size * 0.55).addScaledVector(UP, size * 0.75)], [side], [size * 0.4, size * 0.85], () => out.clone().add(new Vector3(0, -0.2, 0)), () => [(1 - bud) * 0.8, 1], (q) => mixed(k * (0.75 + q * 0.55)));
  }
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.28, y = 0.08 + r() * 0.27, reach = 0.09 + r() * 0.1, hub = new Vector3(Math.cos(a) * reach, y + 0.07, Math.sin(a) * reach);
    l.strip([at(y * 0.7), hub], [new Vector3(-Math.sin(a), 0, Math.cos(a))], [0.006, 0.004], () => UP.clone(), () => [0, 1], () => [0.06, 0.09, 0.03]);
    for (let f = 0; f < 8; f++) blade(l, r, hub, 0.055 + r() * 0.03, 0.021, 1.9, (f / 8) * 6.28 + a, [0.05, 0.095, 0.035], [0.075, 0.14, 0.05], 0, 2);
  }
  return l.done(true);
}
// Daisy: a small white flower on a thin stem
export function daisy(seed: number) {
  const r = rng(seed * 23), l = new Leaves(), top = new Vector3((r() - 0.5) * 0.2, 0.93, (r() - 0.5) * 0.2), face = new Vector3((r() - 0.5) * 1.5, 0.75 + r() * 0.5, 0.1 + r() * 0.8).normalize(), x = new Vector3().crossVectors(face, new Vector3(1, 0, 0)).normalize(), z = new Vector3().crossVectors(face, x);
  l.strip([new Vector3(0, -0.05, 0), top], [new Vector3(1, 0, 0)], [0.016, 0.012], () => new Vector3(0, 0.3, 1), () => [0, 1], () => [0.06, 0.1, 0.035]);
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.28 + r() * 0.12, d = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)), s = new Vector3().crossVectors(d, face); l.strip([top.clone().addScaledVector(d, 0.03), top.clone().addScaledVector(d, 0.11), top.clone().addScaledVector(d, 0.17).addScaledVector(face, -0.02)], [s], [0.026, 0.05, 0.022], () => face.clone(), () => [0, 1], () => [0.46, 0.46, 0.47]); }
  for (const a of [0, 1.05, 2.1]) { const d = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)), s = new Vector3().crossVectors(d, face); l.strip([top.clone().addScaledVector(d, -0.042).addScaledVector(face, 0.012), top.clone().addScaledVector(d, 0.042).addScaledVector(face, 0.012)], [s], [0.05, 0.05], () => face.clone(), () => [0, 1], () => [0.4, 0.24, 0.03]); }
  return l.done(true);
}
// Scanned stones (scripts/world/assets.mjs)
export type Stone = { p: number[]; n: number[]; u: number[]; i: number[]; low: number[] };
export function stone(s: Stone, small = false) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(s.p, (v) => v / 4096), 3));
  g.setAttribute("normal", new BufferAttribute(Float32Array.from(s.n, (v) => v / 127), 3));
  g.setAttribute("uv", new BufferAttribute(Float32Array.from(s.u, (v, i) => (i % 2 ? 1 - v / 512 : v / 1024)), 2));
  g.setIndex(small ? s.low : s.i);
  return g;
}

/** A broad leaf that bends over: narrow at the stem, widest past the middle. */
function broad(l: Leaves, at: Vector3, turn: number, long: number, wide: number, rise: number, drop: number, low: V3, high: V3) {
  const d = new Vector3(Math.cos(turn), 0, Math.sin(turn)), side = new Vector3(-d.z, 0, d.x), n = 5, widths = [0.12, 0.62, 0.95, 1, 0.72, 0.08];
  const pts = widths.map((_, i) => { const k = i / n; return at.clone().addScaledVector(d, long * k).addScaledVector(UP, long * (rise * k - drop * k * k)); });
  l.strip(pts, [side], widths.map((w) => w * wide), () => UP.clone().addScaledVector(d, -0.4), (k) => [0.5, k], (k) => low.map((v, c) => v + (high[c] - v) * Math.min(1, k * 1.3)) as V3);
}
// Garden plants, one unit tall: a leafy head, a staked plant with red fruit, and herbs in flower. Their leaves take the instance colour
export function crop(kind: 0 | 1 | 2) {
  const r = rng(kind * 61 + 8), l = new Leaves();
  if (kind === 0) for (let i = 0; i < 24; i++) { const t = i / 24; broad(l, new Vector3(0, 0.03 + t * 0.22, 0), i * 2.4 + r() * 0.3, 0.75 - t * 0.3 + r() * 0.1, 0.44 - t * 0.14, 0.75 + t * 1.5, 0.75 - t * 0.2, [0.02, 0.032, 0.014], [0.055 + t * 0.035, 0.1 + t * 0.05, 0.04 + t * 0.02]); }
  if (kind === 1) {
    for (const t of [0, 1.57]) l.strip([new Vector3(0.05, -0.05, 0), new Vector3(0.05, 1.02, 0)], [new Vector3(Math.cos(t), 0, Math.sin(t))], [0.024, 0.024], () => new Vector3(1, 0.2, 0), () => [0, 1], () => [0.16, 0.12, 0.075]);
    for (let i = 0; i < 64; i++) { const y = 0.1 + (i / 64) * 0.86, a = i * 2.4, d = 0.05 + r() * 0.13 * (1.2 - y); broad(l, new Vector3(0.05 + Math.cos(a) * d * 0.3, y, Math.sin(a) * d * 0.3), a + r() - 0.5, 0.2 + r() * 0.16 * (1.3 - y), 0.115, 0.5, 0.9, [0.022, 0.038, 0.014], [0.055, 0.1, 0.032]); }
    for (let i = 0; i < 9; i++) { const a = i * 2.1, p = new Vector3(Math.cos(a) * 0.17, 0.25 + i * 0.065, Math.sin(a) * 0.17); for (const t of [0, 1.05, 2.1]) l.strip([p.clone().add(new Vector3(0, -0.035, 0)), p.clone().add(new Vector3(0, -0.02, 0)), p.clone().add(new Vector3(0, 0.02, 0)), p.clone().add(new Vector3(0, 0.032, 0))], [new Vector3(Math.cos(t), 0, Math.sin(t))], [0.014, 0.052, 0.052, 0.014], (v) => v.clone().sub(p).multiplyScalar(20).add(new Vector3(Math.cos(a), 0.2, Math.sin(a))), () => [0, 1], () => (i % 4 ? [0.42, 0.04, 0.022] : [0.36, 0.24, 0.04])); }
  }
  if (kind === 2) for (let i = 0; i < 46; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.2, foot = new Vector3(Math.cos(a) * d, -0.03, Math.sin(a) * d), tall = 0.6 + r() * 0.4, lean = 0.1 + d * 1.6;
    blade(l, r, foot, tall * 0.72, 0.022, lean, a, [0.03, 0.04, 0.024], [0.075, 0.105, 0.06], 0.4, 3);
    if (i % 2) { const top = foot.clone().add(new Vector3(Math.cos(a) * lean * 0.45, tall * 0.66, Math.sin(a) * lean * 0.45)), tip = top.clone().add(new Vector3(Math.cos(a) * 0.05, 0.26, Math.sin(a) * 0.05)); for (const t of [0, 1.57]) l.strip([top, top.clone().lerp(tip, 0.4), tip], [new Vector3(Math.cos(t), 0, Math.sin(t))], [0.018, 0.045, 0.012], () => new Vector3(Math.cos(a), 0.5, Math.sin(a)), () => [0, 1], (q) => [0.115 + q * 0.05, 0.075 + q * 0.03, 0.2 + q * 0.07]); }
  }
  return l.done(true);
}
