// Everything entries have built: the buildings, and one small shape for each entry.
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef } from "react";
import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, Quaternion, SphereGeometry, Vector3, type InstancedMesh, type Material } from "three";
import { PLAN, type Part, type Shape } from "./plan";
import { Kit, library, type V3 } from "./shapes";
import { bright } from "./surfaces";
import type { Travel } from "./travel";
import { PLACE_IDS, sizeOf, stageOf, type PlaceId, type Town as Built } from "./town";

// ---- One shape for each kind of piece. Boxes are one metre and are stretched to size ----
export function pieceShapes(): Record<Shape, BufferGeometry> {
  const box = () => new Kit().add(new BoxGeometry(1, 1, 1)).done(), rod = (n: number) => new Kit().add(new CylinderGeometry(1, 1, 1, n)).done();
  const chair = new Kit().box(0.44, 0.05, 0.42, [0, 0.45, 0]).box(0.42, 0.09, 0.03, [0, 0.92, 0.2]).box(0.4, 0.06, 0.03, [0, 0.74, 0.2]);
  for (const x of [-0.19, 0.19]) { chair.box(0.04, 0.52, 0.04, [x, 0.7, 0.2]); for (const z of [-0.18, 0.18]) chair.box(0.045, 0.45, 0.045, [x, 0.22, z]); }
  const plant = new Kit();
  for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i % 2 ? 0.2 : 0.3; plant.add(new ConeGeometry(0.17, i % 2 ? 0.95 : 0.7, 5), [Math.cos(a) * r, i % 2 ? 0.46 : 0.34, Math.sin(a) * r], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]); }
  const sapling = new Kit().add(new CylinderGeometry(0.018, 0.035, 0.5, 6), [0, 0.25, 0]).add(new IcosahedronGeometry(0.24, 1), [0, 0.66, 0], [0, 0, 0], [1, 1.25, 1]).add(new IcosahedronGeometry(0.16, 1), [0.13, 0.5, 0.06]).add(new IcosahedronGeometry(0.15, 1), [-0.12, 0.54, -0.07]);
  return {
    block: box(), slab: box(), book: box(), plank: box(), post: box(), poster: box(), pane: box(), cord: rod(4), candle: rod(8), lamp: new Kit().add(new SphereGeometry(1, 14, 10)).done(),
    lantern: new Kit().add(new CylinderGeometry(0.42, 0.5, 0.86, 6), [0, 0, 0]).done(), chair: chair.done(), plant: plant.done(), sapling: sapling.done(), boat: boat(),
  };
}
const GLOWS: Shape[] = ["lamp", "candle", "pane", "lantern"];

/** A rowing boat one metre long, floating at y = 0. */
function boat() {
  const kit = new Kit();
  for (const side of [1, -1]) for (let i = 0; i < 7; i++) {
    const at = (t: number): [number, number, number] => { const x = t - 0.5, w = 0.19 * Math.sqrt(Math.max(0, 1 - 4 * x * x * 0.97)); return [x, 0.11 + x * x * 0.22, side * w]; };
    const a = at(i / 7), b = at((i + 1) / 7), len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    kit.box(len * 1.06, 0.15, 0.016, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.05, (a[2] + b[2]) / 2], [side * -0.25, Math.atan2(-(b[2] - a[2]), b[0] - a[0]), 0]);
  }
  kit.box(0.7, 0.02, 0.2, [0, 0.02, 0]);
  for (const x of [-0.18, 0.12]) kit.box(0.09, 0.015, 0.34, [x, 0.12, 0]);
  return kit.done();
}

// ---- The buildings that hold the pieces. They arrive with the first entry ----
type Shell = { at: V3; turn: number; body: BufferGeometry; glow?: BufferGeometry };
/** The part that is the same however many entries there are. */
export function shell(id: PlaceId, stage: number): Shell | null {
  const { at, turn } = PLAN[id], k = new Kit(), glow = new Kit(), done = (lit = false): Shell => ({ at, turn, body: k.done(), glow: lit ? glow.done() : undefined });
  const gable = (w: number, d: number, eave: number, rise: number, t = 0.2) => { const run = Math.hypot(w / 2 + 0.45, rise * 1.1); for (const s of [1, -1]) k.box(run, t, d + 0.9, [s * (w / 4 + 0.1), eave + rise / 2, 0], [0, 0, -s * Math.atan2(rise, w / 2)]); };
  if (id === "reading") {
    k.box(7, 0.4, 6.4, [0, 0, 0]).box(0.35, 3.2, 6, [-3.4, 1.5, 0]).box(0.35, 3.2, 6, [3.4, 1.5, 0]).box(7, 3.2, 0.35, [0, 1.5, -2.95]);
    gable(7, 6, 3.05, 2.3); k.box(1.9, 5.6, 0.9, [0, 2.9, -3.15]).box(2.1, 0.18, 0.6, [0, 1.55, -2.6]).box(0.45, 1.4, 0.55, [-0.72, 0.9, -2.6]).box(0.45, 1.4, 0.55, [0.72, 0.9, -2.6]);
    for (const s of [1, -1]) { for (let i = 0; i < 7; i++) k.box(1.76, 0.03, 0.3, [s * 2.16, 0.3 + i * 0.36, -2.6]); for (const x of [1.28, 3.05]) k.box(0.05, 2.5, 0.3, [s * x, 1.4, -2.6]); }
    k.box(0.75, 0.42, 0.7, [-0.95, 0.42, -0.6], [0, 0.5, 0]).box(0.75, 0.7, 0.16, [-1.1, 0.85, -0.28], [0, 0.5, 0]);
    glow.add(new SphereGeometry(0.3, 10, 8), [0, 0.42, -2.75], [0, 0, 0], [1.15, 0.8, 0.5]);
    return done(true);
  }
  if (id === "workshop") {
    k.box(9.4, 0.36, 7.2, [0, 0, 0]).box(0.2, 2.9, 7, [-4.5, 1.5, 0]).box(0.2, 2.9, 7, [4.5, 1.5, 0]).box(9, 2.9, 0.2, [0, 1.5, -3.5]);
    for (const x of [-4.4, 4.4]) k.box(0.28, 3, 0.28, [x, 1.5, 3.4]);
    k.box(9.3, 0.3, 0.28, [0, 2.95, 3.4]); gable(9, 7, 2.95, 1.9);
    for (const x of [-1.6, 0, 1.6]) k.box(0.2, 0.42, 1.5, [x, 0.38, 0.2]);
    k.box(3, 0.1, 0.7, [-2.6, 0.95, -3]).box(0.1, 0.8, 0.6, [-3.9, 0.55, -3]).box(0.1, 0.8, 0.6, [-1.3, 0.55, -3]);
    glow.add(new SphereGeometry(0.16, 10, 8), [0, 2.55, 0.4]);
    return done(true);
  }
  if (id === "house") {
    // The ridge runs along the long side
    const roofless = new Kit().box(9.2, 6.8, 6.4, [0, 2.4, 0]).box(9.7, 0.3, 6.9, [0, 0.1, 0]);
    const run = Math.hypot(3.65, 3.2);
    for (const s of [1, -1]) roofless.box(10.1, 0.24, run + 0.3, [0, 7.2, s * 1.72], [s * Math.atan2(3, 3.2), 0, 0]);
    for (const s of [1, -1]) roofless.add(new CylinderGeometry(0, 4.4, 2.9, 4, 1), [s * 4.35, 7.1, 0], [0, 0, 0], [0.07, 1, 1]);
    roofless.box(1, 3, 1.3, [2.8, 9.2, -0.4]).box(1.1, 2, 0.12, [0, 1, 3.24]);
    for (let i = 0; i < 10; i++) roofless.box(1.25, 0.12, 0.2, [-3.6 + (i % 5) * 1.8, (i < 5 ? 1.75 : 4.05) - 0.82, 3.28]);
    return { at, turn, body: roofless.done() };
  }
  if (id === "cinema") {
    k.box(7, 4, 0.14, [0, 2.8, 0]).box(7.3, 0.16, 0.3, [0, 4.85, 0]).box(7.3, 0.16, 0.3, [0, 0.75, 0]);
    for (const x of [-3.6, 3.6]) k.box(0.2, 5.4, 0.3, [x, 2.4, 0]).box(0.14, 3.6, 0.14, [x, 1.5, -1.1], [0.6, 0, 0]);
    for (let i = 0; i < 6; i++) k.box(1.6, 0.4, 0.45, [-2.4 + (i % 3) * 2.4, 0.2, 5.4 + Math.floor(i / 3) * 1.7]);
    return done();
  }
  if (id === "garden") {
    for (let i = 0; i < 2; i++) for (const s of [-2.8, 2.8]) k.box(5.3, 0.3, 2.1, [s, 0.06, 1.2 - i * 2.7]);
    for (let i = 0; i < 9; i++) k.box(0.1, 0.95, 0.1, [-6 + i * 1.5, 0.45, -3.4]);
    k.box(12.2, 0.07, 0.05, [0, 0.55, -3.4]).box(12.2, 0.07, 0.05, [0, 0.85, -3.4]);
    return done();
  }
  if (id === "table") {
    const table = (dx: number, dz: number) => { const L = 8.4, c = Math.cos(turn), n = Math.sin(turn), x = dx * c - dz * n, z = dx * n + dz * c; k.box(L, 0.07, 0.98, [x, 0.75, z]); for (let q = -L / 2 + 0.5; q < L / 2; q += 2.1) for (const e of [-0.36, 0.36]) k.box(0.09, 0.76, 0.09, [x + q, 0.37, z + e]); };
    table(0, 0);
    if (stage > 1) table(2.35, 2.55);
    return done();
  }
  return id === "library" ? { at, turn, body: library(stage).stone } : null; // the rest is nothing but its pieces
}

// ---- Drawing ----
export type Paint = { body: (id: PlaceId) => Material; piece: (s: Shape) => Material; glow: Material };
const white = new Color(1, 1, 1);

function Pieces({ shape, parts, geometry, material }: { shape: Shape; parts: { part: Part; tint: number }[]; geometry: BufferGeometry; material: Material }) {
  const ref = useRef<InstancedMesh>(null), room = Math.max(16, Math.ceil(parts.length / 64) * 64);
  useLayoutEffect(() => {
    const mesh = ref.current!, m = new Matrix4(), q = new Quaternion(), e = new Euler(), c = new Color();
    parts.forEach(({ part, tint }, i) => {
      mesh.setMatrixAt(i, m.compose(new Vector3(...part.p), q.setFromEuler(e.set(part.tilt ?? 0, part.turn ?? 0, part.roll ?? 0, "YXZ")), new Vector3(...part.s)));
      mesh.setColorAt(i, c.copy(white).multiplyScalar(tint));
    });
    mesh.count = parts.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts, room]);
  return <instancedMesh key={room} ref={ref} args={[geometry, material, room]} castShadow={!GLOWS.includes(shape) && shape !== "cord"} receiveShadow />;
}

/** The piece being looked at, a little towards you and lit from close by. */
export function Chosen({ travel }: { travel: Travel }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0), shapes = useMemo(() => pieceShapes(), []), mat = useMemo(() => bright(), []);
  useEffect(() => travel.watch(redraw), [travel]);
  const { place, entry } = travel;
  if (!place || !entry || entry.piece === null || travel.stop !== "piece") return null;
  const spot = PLAN[place].spot(entry.piece, sizeOf(entry.minutes)), d = [0, 1, 2].map((i) => spot.eye[i] - spot.focus[i]), len = Math.hypot(...d), out = place === "library" || place === "reading" ? 0.075 : 0.012;
  return <group>{spot.parts.filter((p) => !GLOWS.includes(p.shape) && p.shape !== "cord").map((p, i) => <mesh key={i} geometry={shapes[p.shape]} material={mat} position={[p.p[0] + (d[0] / len) * out, p.p[1], p.p[2] + (d[2] / len) * out]} rotation={[p.tilt ?? 0, p.turn ?? 0, p.roll ?? 0, "YXZ"]} scale={p.s.map((v) => v * 1.015 + 0.002) as V3} />)}</group>;
}

/** `skip`: places drawn elsewhere, such as the realistic library. `hide`: shapes left out, such as books when the shelves are out of sight. */
export function Town({ town, paint, skip = [], hide = [] }: { town: Built; paint: Paint; skip?: PlaceId[]; hide?: PlaceId[] }) {
  const shapes = useMemo(() => pieceShapes(), []);
  const built = PLACE_IDS.map((id) => [id, town.places[id] ? stageOf(id, town.places[id]!.reach) : 0] as const), key = built.map((b) => b[1]).join();
  const shells = useMemo(() => built.filter(([id, stage]) => stage && !skip.includes(id)).map(([id, stage]) => ({ id, ...shell(id, stage) })), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const parts = useMemo(() => {
    const by = {} as Record<Shape, { part: Part; tint: number }[]>;
    for (const id of PLACE_IDS) {
      if (hide.includes(id)) continue;
      for (const e of town.places[id]?.pieces ?? []) for (const part of PLAN[id].spot(e.piece!, sizeOf(e.minutes)).parts) (by[part.shape] ??= []).push({ part, tint: 0.82 + ((e.piece! * 0.618) % 1) * 0.36 });
    }
    return by;
  }, [town, hide]);
  return (
    <group>
      {shells.map((s) => s.body && (
        <group key={s.id} position={s.at} rotation={[0, s.turn!, 0]}>
          <mesh geometry={s.body} material={paint.body(s.id)} castShadow receiveShadow />
          {s.glow && <mesh geometry={s.glow} material={paint.glow} />}
        </group>
      ))}
      {(Object.keys(parts) as Shape[]).map((shape) => <Pieces key={shape} shape={shape} parts={parts[shape]} geometry={shapes[shape]} material={GLOWS.includes(shape) ? paint.glow : paint.piece(shape)} />)}
    </group>
  );
}
