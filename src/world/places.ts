// The shapes of the places: one small shape for each kind of piece, and the buildings that hold them. In metres.
import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, SphereGeometry, Vector2 } from "three";
import { hewn, OF, Works } from "./built";
import { ARCHES, BEDS, BRIDGE, HULLS, hullAt, PLAN, type Shape } from "./plan";
import { bridge, library, type V3 } from "./shapes";
import { rng } from "./terrain";
import type { PlaceId } from "./town";

// ---- Pieces. Boxes are one metre and are stretched to size ----
/** Shapes that give light of their own. */
export const GLOWS: Shape[] = ["lamp", "candle", "pane", "lantern"];
/** These grow, so leaves are drawn for them instead of a solid shape. */
export const GROWS: Shape[] = ["plant", "sapling"];
export function pieceShapes(): Record<Shape, BufferGeometry> {
  const one = () => new Works(false), box = (s: Parameters<Works["of"]>[0]) => one().of(s).box(1, 1, 1, [0, 0, 0]).done();
  const chair = one().of("paint").box(0.44, 0.035, 0.42, [0, 0.45, 0]).box(0.42, 0.09, 0.022, [0, 0.93, 0.205], [-0.08, 0, 0]).box(0.4, 0.05, 0.02, [0, 0.77, 0.2]).box(0.4, 0.05, 0.02, [0, 0.62, 0.195]);
  for (const x of [-0.19, 0.19]) { chair.box(0.034, 0.54, 0.034, [x, 0.71, 0.2]).box(0.022, 0.022, 0.36, [x, 0.2, 0]); for (const z of [-0.18, 0.18]) chair.box(0.036, 0.45, 0.036, [x, 0.22, z]); }
  chair.box(0.36, 0.022, 0.022, [0, 0.27, -0.18]);
  // A paper lantern on a small wooden float
  const lantern = one().of("paper").add(new CylinderGeometry(0.42, 0.48, 0.86, 6)).of("timber").add(new CylinderGeometry(0.62, 0.62, 0.07, 12), [0, -0.46, 0]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 ; lantern.box(0.03, 0.9, 0.03, [Math.sin(a) * 0.455, 0, Math.cos(a) * 0.455]); }
  // A window that has been set in its hole, before there is a light behind it
  const sash = new Works(false).of("sawn"); for (const e of [-0.46, 0.46]) sash.box(0.08, 1, 1, [e, 0, 0]).box(0.84, 0.06, 1, [0, e * 1.02, 0]); sash.box(0.05, 0.9, 0.7, [0, 0, 0]).box(0.86, 0.035, 0.7, [0, 0, 0]).of("glass").box(0.86, 0.9, 0.2, [0, 0, -0.1]);
  return {
    block: hewn(0.025, 0.04, 0.012), slab: hewn(0.035, 0.18, 0.045), book: box("book"), plank: box("timber"), post: box("timber"), poster: box("poster"), pane: box("window"), sash: sash.done(),
    cord: one().of("iron").add(new CylinderGeometry(1, 1, 1, 4)).done(),
    candle: one().of("wax").add(new CylinderGeometry(0.9, 1, 1, 10)).of("fire").add(new SphereGeometry(1, 8, 6), [0, 0.62, 0], [0, 0, 0], [0.3, 0.13, 0.3]).done(),
    lamp: one().of("paper").add(new SphereGeometry(1, 14, 10)).of("iron").add(new CylinderGeometry(0.2, 0.26, 0.1, 10), [0, 0.98, 0]).done(),
    lantern: lantern.done(), chair: chair.done(), boat: boat(), plant: new BufferGeometry(), sapling: new BufferGeometry(),
  };
}

/** A skin through a grid of points, seen from both sides. Grain runs along the first direction. */
export function skin(point: (s: number, t: number) => V3, across: number, up: number, flip: boolean) {
  const p: number[] = [], u: number[] = [], index: number[] = [];
  for (let i = 0; i <= across; i++) for (let j = 0; j <= up; j++) { p.push(...point(i / across, j / up)); u.push(i / across, j / up / 4); }
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) { const a = i * (up + 1) + j, b = a + up + 1; index.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(u), 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** A rowing boat one metre long, floating at y = 0. */
function boat() {
  const kit = new Works(false), half = (x: number, up: number) => 0.185 * Math.pow(Math.max(0, 1 - 4 * x * x), 0.55) * (0.3 + 0.7 * Math.sqrt(up)), high = (x: number, up: number) => -0.05 + up * (0.17 + x * x * 0.34);
  for (const side of [1, -1]) {
    kit.of("paint").add(skin((s, t) => [s - 0.5, high(s - 0.5, t), side * half(s - 0.5, t)], 14, 4, side < 0));
    kit.of("timber").add(skin((s, t) => [(s - 0.5) * 0.97, high(s - 0.5, t) + 0.004, side * half(s - 0.5, t) * 0.93], 14, 4, side > 0));
    for (let i = 0; i < 10; i++) { const a = i / 10 - 0.5, b = a + 0.1, za = side * half(a, 1), zb = side * half(b, 1), L = Math.hypot(0.1, zb - za, high(b, 1) - high(a, 1)); kit.box(L * 1.04, 0.014, 0.018, [(a + b) / 2, (high(a, 1) + high(b, 1)) / 2, (za + zb) / 2], [0, Math.atan2(-(zb - za), 0.1), Math.atan2(high(b, 1) - high(a, 1), 0.1)]); }
    kit.box(0.62, 0.008, 0.012, [0.02, 0.135, side * 0.06], [0, side * 0.09, 0]).box(0.13, 0.007, 0.034, [-0.33, 0.135, side * 0.032], [0, side * 0.09, 0]); // oars laid in
  }
  kit.of("wood").box(0.6, 0.01, 0.13, [0, 0.012, 0]);
  for (const x of [-0.2, 0.06, 0.28]) kit.box(0.075, 0.012, half(x, 0.7) * 1.84, [x, 0.092, 0]);
  return kit.done();
}

/** One plank of a boat in the workshop, bent along its side. In the workshop's own frame. */
export function strake(n: number, thick: number, shade: number, proud = 0) {
  const hull = Math.floor(n / 64), k = n % 64, row = Math.floor(k / 8), side = k % 2 ? 1 : -1, along = Math.floor((k % 8) / 2), [cx, cz] = HULLS[hull], from = -2.6 + along * 1.3 + 0.004, L = 1.292;
  const kit = new Works(false), face = (off: number, flip: boolean) => skin((s, t) => { const x = from + s * L, up = Math.min(1, Math.max(0.001, (row + (t ? 1.06 : 0)) / 8)), [y, w] = hullAt(x, up); return [cx + x, y, cz + side * (w + off + (t ? 0 : thick * 0.35))]; }, 7, 1, flip);
  kit.mark = OF.sawn + shade * 0.9;
  kit.add(face(thick + proud, side < 0)).add(face(-0.004 - proud, side > 0));
  // The upper edge
  kit.add(skin((s, t) => { const x = from + s * L, [y, w] = hullAt(x, Math.min(1, ((row + 1) * 1) / 8 + 0.0075)); return [cx + x, y, cz + side * (w + (t ? thick + proud : -0.004))]; }, 7, 1, side < 0));
  return kit.done();
}

// ---- The buildings ----
/** Blocks, keel and ribs of each boat. Its planks are the entries. */
export function boatFrame(k: Works, boats: number) {
  for (const [cx, cz] of HULLS.slice(0, boats)) {
    k.of("timber"); for (const x of [-1.6, 0, 1.6]) k.box(0.22, 0.4, 0.9, [cx + x, 0.36, cz]);
    k.of("wood").box(4.7, 0.13, 0.11, [cx, 0.56, cz]);
    for (const s of [1, -1]) k.box(0.12, 1.42, 0.09, [cx + s * 2.62, 1.18, cz], [0, 0, -s * 0.06]);
    for (const x of [-1.8, -1.05, -0.35, 0.35, 1.05, 1.8]) for (const s of [1, -1]) { const p = (up: number): [number, number] => { const [y, w] = hullAt(x, up); return [y, s * (w - 0.04)]; }; for (let i = 0; i < 5; i++) { const a = p(Math.pow(i / 5, 1.6)), b = p(Math.pow((i + 1) / 5, 1.6)); k.box(0.055, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.03, 0.05, [cx + x, (a[0] + b[0]) / 2, cz + (a[1] + b[1]) / 2], [Math.atan2(b[1] - a[1], b[0] - a[0]), 0, 0]); } }
  }
}
/** The shelves on one side of the fire. */
export function bookcase(k: Works, s: number) {
  k.of("wood").box(1.8, 2.5, 0.02, [s * 2.16, 1.45, -2.76]); for (let i = 0; i < 7; i++) k.box(1.76, 0.03, 0.3, [s * 2.16, 0.3 + i * 0.36, -2.6]); for (const x of [1.28, 3.05]) k.box(0.05, 2.5, 0.32, [s * x, 1.45, -2.6]); k.box(1.92, 0.07, 0.38, [s * 2.16, 2.72, -2.59]);
}
export function benches(k: Works) {
  for (let i = 0; i < 6; i++) { const x = -2.4 + (i % 3) * 2.4, z = 5.4 + Math.floor(i / 3) * 1.7; k.of("wood").box(1.7, 0.07, 0.2, [x, 0.42, z - 0.11]).box(1.7, 0.07, 0.2, [x, 0.42, z + 0.11]).of("timber"); for (const e of [-0.6, 0.6]) k.add(new CylinderGeometry(0.17, 0.19, 0.9, 10), [x + e, -0.05, z]); }
}
/** A board behind every seven columns of posters. */
export function hoards(k: Works, count: number) {
  for (let b = 0; b < count; b++) {
    const side = b % 2 ? 1 : -1, pair = Math.floor(b / 2), turned = -side * 0.566, x = side * (4.2 + 3 * 0.66), z = pair * 2.1 + 3 * 0.42, back: V3 = [x - Math.sin(turned) * 0.06, 0, z - Math.cos(turned) * 0.06], hoard = new Works(true, 40 + b).of("timber");
    for (let i = 0; i < 9; i++) hoard.box(5.5, 0.302, 0.03, [0, 0.62 + i * 0.3, (i % 2) * 0.006]);
    for (const e of [-2.5, 0, 2.5]) hoard.box(0.13, 4.2, 0.13, [e, 1.1, -0.08]);
    k.take(hoard.box(5.7, 0.06, 0.24, [0, 3.2, 0.03]), back, [0, turned, 0]);
  }
}

export type Shell = { at: V3; turn: number; body: BufferGeometry };
/** Fires and lamps inside a place, in its own frame: where, and how far their light reaches. */
export const FIRES: Partial<Record<PlaceId, [number, number, number, number][]>> = { reading: [[0, 1, -1.9, 8.5], [1.02, 1.55, -0.7, 5]], workshop: [[0, 2.45, 0.4, 9.5]], house: [[1.15, 2.35, 3.75, 6.5]], cinema: [[0, 2.6, 3.4, 13]], garden: [[0, 1.62, -0.15, 7.5]] };

/** The part of a place that is the same whatever its entries say. It grows only when `stage` does. */
export function shell(id: PlaceId, stage: number): Shell | null {
  const { at, turn } = PLAN[id], k = new Works(true, id.length * 31 + 5), done = (): Shell => ({ at, turn, body: k.done() });
  /** A frame that carries the roof: two rafters under the slates, meeting at the top. */
  const rafters = (w: number, eave: number, rise: number, z: number) => { const tilt = Math.atan2(rise, w / 2), run = Math.hypot(w / 2, rise); for (const s of [1, -1]) k.box(run, 0.17, 0.17, [s * w / 4, eave + rise / 2 - 0.1, z], [0, 0, -s * tilt]); };
  /** Two slopes that meet over the middle, running from front to back. */
  const gable = (w: number, d: number, eave: number, rise: number, t = 0.2) => { const run = Math.hypot(w / 2 + 0.45, rise * 1.1); for (const s of [1, -1]) k.box(run, t, d + 0.9, [s * (w / 4 + 0.1), eave + rise / 2, 0], [0, 0, -s * Math.atan2(rise, w / 2)]); };
  const beside = (from: number, to: number, y: number, z: number, h: (x: number) => number, wide = 0.22) => { const n = Math.round((to - from) / wide); for (let i = 0; i < n; i++) { const x = from + ((i + 0.5) * (to - from)) / n; k.box((to - from) / n - 0.004, h(x), 0.045, [x, y + h(x) / 2, z]); } };
  if (id === "reading") {
    k.of("stone").box(7.1, 0.38, 6.5, [0, -0.01, 0]).of("wood");
    for (let i = 0; i < 28; i++) k.box(0.236, 0.03, 6.1, [-3.24 + i * 0.24, 0.195, 0.1]);
    k.of("rubble").box(0.35, 3.2, 6, [-3.4, 1.5, 0]).box(0.35, 3.2, 6, [3.4, 1.5, 0]).box(7, 3.2, 0.35, [0, 1.5, -2.95]);
    k.of("plaster").box(0.03, 2.9, 5.7, [-3.21, 1.6, 0.1]).box(0.03, 2.9, 5.7, [3.21, 1.6, 0.1]);
    // Behind and above: boards up to the roof, and an open frame at the front
    k.of("timber"); beside(-3.4, 3.4, 3, -2.93, (x) => 2.05 - Math.abs(x) * 0.6);
    for (const x of [-3.3, 3.3]) k.box(0.24, 3, 0.24, [x, 1.5, 2.95]);
    for (const z of [2.95, 0.6, -1.6]) { rafters(6.9, 3.05, 2.2, z); k.box(6.8, 0.24, 0.22, [0, 3.02, z]).box(0.18, 1.95, 0.18, [0, 4.1, z]); for (const s of [1, -1]) k.box(1.5, 0.13, 0.13, [s * 0.66, 3.75, z], [0, 0, s * 0.62]); }
    k.of("slate"); gable(7, 6, 3.05, 2.3); k.of("timber").box(0.3, 0.16, 6.95, [0, 5.42, 0]);
    // The fireplace
    k.of("rubble").box(1.9, 5.8, 0.9, [0, 3, -3.15]).of("stone").box(2.1, 0.2, 0.95, [0, 5.95, -3.15]);
    for (const x of [-0.45, 0.45]) k.of("pottery").add(new CylinderGeometry(0.13, 0.17, 0.5, 10), [x, 6.25, -3.15]);
    k.of("stone").box(2.2, 0.17, 0.66, [0, 1.56, -2.6]).box(0.42, 1.28, 0.55, [-0.74, 0.84, -2.6]).box(0.42, 1.28, 0.55, [0.74, 0.84, -2.6]).box(2.2, 0.07, 1.1, [0, 0.23, -2.2]).box(1.12, 0.24, 0.5, [0, 1.36, -2.58]);
    k.of("iron").box(1.1, 1.2, 0.03, [0, 0.8, -2.68]).box(0.7, 0.04, 0.24, [0, 0.33, -2.5]);
    for (const [x, y, a] of [[-0.12, 0.4, 0.1], [0.14, 0.41, -0.14], [0, 0.52, 0.05]]) k.of("timber").add(new CylinderGeometry(0.06, 0.07, 0.62, 8), [x * 0.3, y, -2.5 + x * 0.5], [0, a * 2, Math.PI / 2]);
    k.of("fire"); for (const [x, h, z] of [[-0.24, 0.3, 0.04], [-0.12, 0.46, -0.04], [0.02, 0.6, 0], [0.14, 0.42, 0.05], [0.25, 0.27, -0.02]]) k.add(new LatheGeometry([[0.001, 0], [0.09, 0.06], [0.105, 0.16], [0.075, 0.36], [0.035, 0.66], [0.001, 1]].map(([a, b]) => new Vector2(a, b * h)), 10), [x, 0.42, -2.5 + z], [0, 0, -x * 0.35]);
    // On the shelf above it: a clock, two jugs
    k.of("wood").box(0.24, 0.3, 0.12, [0, 1.8, -2.5]).of("pottery").add(new CylinderGeometry(0.085, 0.085, 0.02, 18), [0, 1.83, -2.435], [Math.PI / 2, 0, 0]);
    for (const [x, h] of [[-0.75, 0.24], [0.68, 0.17], [0.86, 0.26]]) k.add(new CylinderGeometry(0.045, 0.075, h, 12), [x, 1.65 + h / 2, -2.52]);
    // Shelves on both sides
    for (const s of [1, -1]) bookcase(k, s);
    // A chair by the fire, a small table with a lamp, a rug
    const seat = new Works(true, 3).of("leather").box(0.62, 0.2, 0.66, [0, 0.4, 0.02]).box(0.74, 0.66, 0.17, [0, 0.66, 0.36], [0.16, 0, 0]).box(0.16, 0.32, 0.66, [-0.38, 0.5, 0.04]).box(0.16, 0.32, 0.66, [0.38, 0.5, 0.04]).of("wood");
    for (const x of [-0.36, 0.36]) for (const z of [-0.24, 0.32]) seat.box(0.05, 0.32, 0.05, [x, 0.16, z]);
    k.take(seat, [-1.05, 0.21, -0.75], [0, 0.55, 0]);
    k.of("wood").add(new CylinderGeometry(0.27, 0.27, 0.03, 20), [1.02, 0.76, -0.7]).add(new CylinderGeometry(0.03, 0.045, 0.55, 8), [1.02, 0.48, -0.7]).add(new CylinderGeometry(0.17, 0.19, 0.03, 14), [1.02, 0.225, -0.7]);
    k.of("iron").add(new CylinderGeometry(0.02, 0.07, 0.26, 10), [1.02, 0.9, -0.7]).of("paper").add(new CylinderGeometry(0.09, 0.17, 0.2, 18, 1, false), [1.02, 1.12, -0.7]);
    k.of("book").box(0.2, 0.035, 0.27, [0.9, 0.795, -0.58], [0, 0.4, 0]).of("rug").box(2.5, 0.016, 1.7, [0, 0.219, -0.95]);
    return done();
  }
  if (id === "workshop") {
    k.of("stone").box(9.5, 0.36, 7.3, [0, 0, 0]);
    k.of("timber").boards([-4.5, 3.5], [-4.5, -3.5], 0.15, 2.82).boards([4.5, -3.5], [4.5, 3.5], 0.15, 2.82); beside(-4.5, 4.5, 0.15, -3.5, (x) => 4.55 - Math.abs(x) * 0.41);
    for (const x of [-4.4, 4.4]) for (const z of [3.4, 0, -3.35]) k.box(0.24, 3, 0.24, [x * 0.985, 1.5, z]);
    for (const z of [3.4, 0, -3.3]) { rafters(9, 2.98, 1.8, z); k.box(9.2, 0.28, 0.24, [0, 2.95, z]).box(0.2, 1.6, 0.2, [0, 3.85, z]); for (const s of [1, -1]) k.box(1.7, 0.14, 0.14, [s * 0.76, 3.5, z], [0, 0, s * 0.5]).box(1, 0.12, 0.12, [s * 4.02, 2.55, z], [0, 0, s * -0.8]); }
    k.of("slate"); gable(9, 7, 2.95, 1.9); k.of("timber").box(0.32, 0.16, 7.95, [0, 4.93, 0]);
    // The bench along the back, with what is needed on it
    k.of("wood").box(3.4, 0.09, 0.72, [-2.5, 0.95, -2.98]).box(3.2, 0.05, 0.6, [-2.5, 0.42, -2.98]);
    for (const x of [-4.05, -0.95]) for (const z of [-3.25, -2.72]) k.box(0.1, 0.78, 0.1, [x, 0.55, z]);
    k.box(0.3, 0.09, 0.08, [-3.4, 1.045, -2.85], [0, 0.3, 0]).box(0.16, 0.14, 0.16, [-1.1, 1.06, -2.7]).of("iron").box(0.62, 0.1, 0.012, [-2.3, 1.05, -2.9], [0.2, 0.2, 0]).box(0.05, 0.05, 0.16, [-1.75, 1.03, -2.85], [0, 0.6, 0]);
    k.of("timber").box(2.6, 0.045, 0.24, [-2.5, 1.85, -3.36]).of("pottery"); for (let i = 0; i < 7; i++) k.add(new CylinderGeometry(0.07, 0.065, 0.14 + (i % 3) * 0.05, 12), [-3.6 + i * 0.36, 1.945 + (i % 3) * 0.025, -3.36]);
    // Saws and chisels on the wall
    for (let i = 0; i < 6; i++) k.of("iron").box(0.035, 0.24 + (i % 2) * 0.14, 0.012, [1.1 + i * 0.3, 1.86, -3.44]).of("wood").box(0.045, 0.13, 0.03, [1.1 + i * 0.3, 2.08, -3.44]);
    boatFrame(k, stage);
    k.of("iron").add(new CylinderGeometry(0.008, 0.008, 0.4, 5), [0, 2.75, 0.4]).add(new ConeGeometry(0.26, 0.15, 18, 1, true), [0, 2.6, 0.4]).of("paper").add(new SphereGeometry(0.085, 12, 9), [0, 2.52, 0.4]);
    return done();
  }
  if (id === "house") {
    // The ridge runs along the long side
    k.of("plaster").box(9.2, 6.8, 6.4, [0, 2.4, 0]).of("rubble").box(9.44, 1.9, 6.64, [0, -0.35, 0]).of("stone").box(9.54, 0.12, 6.74, [0, 0.63, 0]);
    for (let i = 0; i < 12; i++) for (const s of [1, -1]) for (const z of [1, -1]) k.box(i % 2 ? 0.62 : 0.4, 0.4, i % 2 ? 0.4 : 0.62, [s * (4.6 - (i % 2 ? 0.29 : 0.18)), 0.92 + i * 0.42, z * (3.2 - (i % 2 ? 0.18 : 0.29))]);
    const run = Math.hypot(3.65, 3.2), tilt = Math.atan2(3, 3.2);
    k.of("slate"); for (const s of [1, -1]) k.box(10.1, 0.22, run + 0.3, [0, 7.2, s * 1.72], [s * tilt, 0, 0]);
    k.box(10.1, 0.16, 0.34, [0, 8.86, 0]).of("plaster"); for (let i = 0; i < 9; i++) for (const s of [1, -1]) k.box(0.3, 0.32, 6.3 * (1 - (i + 0.55) / 9.4), [s * 4.44, 5.94 + i * 0.31, 0]);
    for (const [x, z] of [[2.8, -0.4], [-3.4, 0.5]]) { k.of("rubble").box(0.95, 3, 1.25, [x, 8.6, z]).of("stone").box(1.12, 0.18, 1.42, [x, 10.15, z]).of("pottery"); for (const e of [-0.3, 0.3]) k.add(new CylinderGeometry(0.12, 0.16, 0.5, 10), [x, 10.45, z + e]); }
    // Ten windows at the front wait for someone to light them
    const window = (x: number, y: number, z: number, wide = 1, high = 1.42, turned = 0) => {
      const w = new Works(true, Math.round(x * 10 + y * 7 + 90)).of("glass").box(wide, high, 0.03, [0, 0, 0.01]).of("paint");
      for (const s of [1, -1]) w.of("stone").box(0.17, high + 0.1, 0.12, [s * (wide / 2 + 0.07), 0, 0.03]);
      k.take(w.box(wide + 0.52, 0.2, 0.14, [0, high / 2 + 0.12, 0.04]).box(wide + 0.5, 0.12, 0.26, [0, -high / 2 - 0.08, 0.09]), [x, y, z], [0, turned, 0]);
    };
    for (let i = 0; i < 10; i++) window(-3.6 + (i % 5) * 1.8, i < 5 ? 1.75 : 4.05, 3.21, 0.98, 1.4);
    // The middle one downstairs is the upper half of the front door
    k.of("paint").box(1.04, 0.92, 0.1, [0, 0.56, 3.33]).of("iron").add(new SphereGeometry(0.035, 8, 6), [0.4, 0.84, 3.42]).of("stone");
    for (const s of [1, -1]) k.box(0.2, 1.1, 0.24, [s * 0.62, 0.5, 3.32]);
    k.box(1.9, 0.18, 0.9, [0, 0.03, 3.75]).box(2.4, 0.18, 1.3, [0, -0.13, 3.85]);
    window(4.61, 4.05, 0.7, 0.8, 1.2, Math.PI / 2); window(-4.61, 4.05, -0.9, 0.8, 1.2, -Math.PI / 2); window(4.61, 1.75, -1.1, 0.8, 1.2, Math.PI / 2);
    // Benches along the wall and climbing pots
    k.of("timber").box(1.5, 0.06, 0.36, [2.7, 0.52, 3.62]).box(0.08, 0.5, 0.3, [2.1, 0.26, 3.62]).box(0.08, 0.5, 0.3, [3.3, 0.26, 3.62]);
    k.of("iron").box(0.03, 0.03, 0.42, [0.9, 2.62, 3.42]).add(new ConeGeometry(0.13, 0.1, 8), [0.9, 2.54, 3.6]).of("paper").add(new CylinderGeometry(0.07, 0.055, 0.2, 8), [0.9, 2.4, 3.6]);
    k.of("pottery"); for (const [x, h] of [[-1.3, 0.42], [1.35, 0.36], [4.3, 0.4]]) k.add(new CylinderGeometry(h * 0.52, h * 0.38, h, 14), [x, h / 2, 3.75]);
    return done();
  }
  if (id === "cinema") {
    k.of("linen").box(7, 4, 0.06, [0, 2.8, 0]).of("film").box(7, 4, 0.012, [0, 2.8, 0.04]);
    k.of("timber").box(7.5, 0.18, 0.2, [0, 4.89, 0]).box(7.5, 0.18, 0.2, [0, 0.71, 0]);
    for (const x of [-3.62, 3.62]) k.box(0.2, 5.6, 0.22, [x, 2.4, 0]).box(0.14, 4.3, 0.14, [x, 1.7, -1.15], [0.55, 0, 0]);
    benches(k); hoards(k, stage);
    return done();
  }
  if (id === "garden") {
    for (const [x, z, top] of BEDS.slice(0, 2 + stage * 2)) {
      k.of("soil").box(5.2, 0.9, 2, [x, top - 0.45, z]).of("timber");
      for (const e of [1, -1]) for (const y of [0, 1, 2]) k.box(5.36, 0.262, 0.06, [x, top - 0.06 - y * 0.27, z + e * 1.04]).box(0.06, 0.262, 2.06, [x + e * 2.66, top - 0.06 - y * 0.27, z]);
      for (const a of [1, -1]) for (const e of [1, -1]) k.box(0.09, 0.95, 0.09, [x + a * 2.62, top - 0.36, z + e * 1.0]);
    }
    // A lantern on a post between the beds, a woven fence behind, a watering can and a spade left in the soil
    k.of("timber").box(0.08, 2.1, 0.08, [0.02, 0.95, -0.15]).box(0.5, 0.06, 0.06, [0.18, 1.96, -0.15]).of("iron").box(0.012, 0.16, 0.012, [0.36, 1.86, -0.15]).of("paper").add(new CylinderGeometry(0.1, 0.085, 0.24, 10), [0.36, 1.66, -0.15]).of("iron").add(new ConeGeometry(0.15, 0.09, 10), [0.36, 1.82, -0.15]);
    for (let i = 0; i < 17; i++) k.of("timber").add(new CylinderGeometry(0.03, 0.036, 1.7, 6), [-6 + i * 0.75, 0.25, -6.1]);
    for (let r = 0; r < 6; r++) for (let i = 0; i < 16; i++) k.box(0.77, 0.045, 0.03, [-5.62 + i * 0.75, 0.22 + r * 0.14, -6.1 + (((i + r) % 2) - 0.5) * 0.075], [0, 0, (((i * 3 + r) % 5) - 2) * 0.012]);
    k.of("iron").add(new CylinderGeometry(0.13, 0.14, 0.28, 14), [0.05, 0.03, 2.55]).add(new CylinderGeometry(0.02, 0.026, 0.36, 7), [0.3, 0.11, 2.55], [0, 0, -0.8]).box(0.17, 0.26, 0.015, [0, 0.06, 0.3], [0.1, 0.4, 0]).of("wood").add(new CylinderGeometry(0.017, 0.017, 0.85, 7), [-0.02, 0.58, 0.24], [-0.1, 0.4, 0.05]);
    return done();
  }
  if (id === "tower") {
    // The hill falls away under it, so it stands on a round footing of rough stone, with a step in front of a floor of slabs
    k.of("rubble").add(new CylinderGeometry(3.12, 3.45, 3.3, 28, 1), [0, -0.38, 0]).of("stone").add(new CylinderGeometry(3.2, 3.2, 0.14, 28, 1), [0, 1.22, 0]);
    return done();
  }
  if (id === "bridge") {
    // While it is being built, timber frames carry the arches, as masons do it. The finished bridge stands on rings of stone
    for (const a of ARCHES) {
      const n = stage > 1 ? Math.round(a.half * 3.4) : 16, rise = a.top - 0.9, on = (t: number, out: number): [number, number] => [a.mid - Math.cos(t * Math.PI) * (a.half + out), 0.9 + Math.sin(t * Math.PI) * (rise + out)];
      for (let i = 0; i < n; i++) {
        const out = stage > 1 ? 0.31 : -0.08, [x0, y0] = on(i / n, out), [x1, y1] = on((i + 1) / n, out), L = Math.hypot(x1 - x0, y1 - y0), lean = Math.atan2(y1 - y0, x1 - x0), at: V3 = [(x0 + x1) / 2, (y0 + y1) / 2, 0];
        if (stage > 1) k.of("stone").add(hewn(0.05, 0.03, 0.008), at, [0, 0, lean], [L * 1.03, 0.62, 4.74]); else k.of("timber").box(L + 0.05, 0.11, 4.3, at, [0, 0, lean]);
      }
      if (stage > 1) continue;
      for (const z of [-1.7, 0, 1.7]) { k.box(a.half * 2, 0.24, 0.22, [a.mid, 0.95, z]); for (const t of [0.22, 0.5, 0.78]) { const [x, y] = on(t, -0.16); k.box(0.2, y - 0.95, 0.2, [x, (y + 0.95) / 2, z]).box(0.2, 3.4, 0.2, [a.mid + (x - a.mid) * 0.9, -0.7, z]); } }
    }
    if (stage > 1) k.of("rubble").add(bridge(BRIDGE.length, BRIDGE.spans));
    return done();
  }
  if (id === "table") {
    const table = (dx: number, dz: number, seed: number) => {
      const L = 8.4, c = Math.cos(turn), n = Math.sin(turn), r = rng(seed), t = new Works(true, seed).of("wood");
      for (let i = 0; i < 5; i++) t.box(L - r() * 0.05, 0.045, 0.194, [0, 0.765, -0.392 + i * 0.196]);
      for (let q = -L / 2 + 0.6; q < L / 2; q += 1.8) { t.box(0.09, 0.09, 0.86, [q, 0.7, 0]).box(0.09, 0.07, 0.7, [q, 0.12, 0]); for (const e of [-0.27, 0.27]) t.box(0.085, 1.3, 0.085, [q, 0.07, e], [e * 0.2, 0, 0]); }
      t.box(L - 1.2, 0.08, 0.06, [0, 0.3, 0]).of("linen").box(L - 0.8, 0.008, 0.42, [0, 0.792, 0]);
      for (let i = 0; i < 11; i++) for (const s of [1, -1]) {
        const x = -3.7 + i * 0.74 + (r() - 0.5) * 0.12; t.of("pottery").add(new CylinderGeometry(0.125, 0.085, 0.022, 18), [x, 0.8, s * 0.33]);
        if (r() < 0.75) t.add(new CylinderGeometry(0.036, 0.03, 0.09, 10), [x + 0.19, 0.833, s * (0.26 + r() * 0.08)]);
      }
      for (let i = 0; i < 9; i++) { const x = -3.5 + i * 0.87 + (r() - 0.5) * 0.3, z = (r() - 0.5) * 0.2; if (i % 3 === 0) t.of("wax").add(new CylinderGeometry(0.02, 0.022, 0.2, 8), [x, 0.9, z]).of("fire").add(new SphereGeometry(0.012, 7, 6), [x, 1.02, z], [0, 0, 0], [1, 2.2, 1]); else if (i % 3 === 1) t.of("pottery").add(new CylinderGeometry(0.05, 0.075, 0.24, 14), [x, 0.915, z]).add(new CylinderGeometry(0.045, 0.028, 0.05, 12), [x, 1.05, z]); else t.of("wood").add(new CylinderGeometry(0.17, 0.11, 0.08, 18), [x, 0.835, z]).of("rug").add(new IcosahedronGeometry(0.055, 1), [x + 0.05, 0.89, z]).add(new IcosahedronGeometry(0.05, 1), [x - 0.05, 0.89, z + 0.03]); }
      k.take(t, [dx * c - dz * n, 0, dx * n + dz * c]);
    };
    table(0, 0, 4);
    if (stage > 1) table(2.35, 2.55, 9);
    return done();
  }
  return id === "library" ? { at, turn, body: library(stage).stone } : null; // the rest is nothing but its pieces
}
