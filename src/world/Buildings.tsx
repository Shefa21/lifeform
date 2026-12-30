// Everything entries have built: the buildings, and one small shape for each entry.
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef } from "react";
import { Euler, InstancedBufferAttribute, Matrix4, Quaternion, Vector3, Color, type BufferGeometry, type Group, type InstancedMesh, type Material } from "three";
import { arrival } from "./arrive";
import { chosen, fires } from "./built";
import { aloft } from "./lit";
import { FIRES, GLOWS, GROWS, pieceShapes, shell, strake } from "./places";
import { HULLS, PLAN, toWorld, type Part, type Shape } from "./plan";
import { Kit, type V3 } from "./shapes";
import { site } from "./site";
import { tintOf } from "./objects";
import type { Travel } from "./travel";
import { PLACE_IDS, sizeOf, stageOf, wallsOf, type Entry, type PlaceId, type Town as Built } from "./town";

/** `grows`: what plants and young trees are drawn with, some kinds of each. Without it they are left out. */
export type Paint = { piece: Material; picked: Material; /** For pieces that are lit up for a goal. */ lit: Material; litGrows?: Paint["grows"]; grows?: Record<"plant" | "sapling", { geometry: BufferGeometry; material: Material }[][]> };
type One = { part: Part; tint: number };
const kindOf = (o: One, kinds: number) => Math.floor(((o.tint - 0.82) / 0.36) * kinds * 0.999);

export function Pieces({ parts, geometry, material, leafy = false, shadow = true }: { parts: One[]; geometry: BufferGeometry; material: Material; leafy?: boolean; shadow?: boolean }) {
  const ref = useRef<InstancedMesh>(null), room = Math.max(16, Math.ceil(parts.length / 64) * 64);
  const own = useMemo(() => { if (!leafy) return geometry; const g = geometry.clone(); g.setAttribute("aux", new InstancedBufferAttribute(new Float32Array(room * 4), 4)); return g; }, [geometry, leafy, room]);
  useEffect(() => () => { if (own !== geometry) own.dispose(); }, [own, geometry]);
  useLayoutEffect(() => {
    const mesh = ref.current!, m = new Matrix4(), q = new Quaternion(), e = new Euler(), c = new Color();
    parts.forEach(({ part, tint }, i) => {
      mesh.setMatrixAt(i, m.compose(new Vector3(...part.p), q.setFromEuler(e.set(part.tilt ?? 0, part.turn ?? 0, part.roll ?? 0, "YXZ")), new Vector3(...part.s)));
      if (leafy) (mesh.geometry.attributes.aux as InstancedBufferAttribute).setXYZW(i, tint * 0.95, tint, 0.82 + (1.2 - tint) * 0.3, 0); else mesh.setColorAt(i, c.setRGB(tint, tint, tint));
    });
    mesh.count = parts.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (leafy) mesh.geometry.attributes.aux.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts, own, leafy]);
  return <instancedMesh key={room} ref={ref} args={[own, material, room]} castShadow={shadow} receiveShadow />;
}
/** Leaves and stems of everything that grows. */
export const Growing = ({ parts, kinds }: { parts: One[]; kinds: { geometry: BufferGeometry; material: Material }[][] }) => kinds.map((layers, k) => { const own = parts.filter((o) => kindOf(o, kinds.length) === k); return own.length ? <group key={k}>{layers.map((l, i) => <Pieces key={i} parts={own} geometry={l.geometry} material={l.material} leafy />)}</group> : null; });

const SHOP = PLAN.workshop, shadeOf = (piece: number) => (piece * 0.618) % 1;
/** The boats: planks bent to the hull, one for each entry. */
function Boats({ pieces, material }: { pieces: Entry[]; material: Material }) {
  const body = useMemo(() => { const kit = new Kit(), on = pieces.filter((e) => e.piece! < HULLS.length * 64); for (const e of on) kit.add(strake(e.piece!, SHOP.spot(e.piece!, sizeOf(e.minutes)).parts[0].s[2], shadeOf(e.piece!))); return on.length ? kit.done() : null; }, [pieces]);
  useEffect(() => () => body?.dispose(), [body]);
  return body && <mesh geometry={body} material={material} position={SHOP.at} rotation={[0, SHOP.turn, 0]} castShadow receiveShadow />;
}

/** The piece being looked at, a little towards you and in a warmer light. */
export function Chosen({ travel, paint }: { travel: Travel; paint: Paint }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0), shapes = useMemo(() => pieceShapes(), []);
  useEffect(() => travel.watch(redraw), [travel]);
  const { place, entry } = travel, shown = place && place !== "library" && entry && entry.piece !== null && travel.stop === "piece" && !travel.arriving ? entry : null;
  const parts = useMemo(() => {
    if (!shown || !place) return [];
    const spot = PLAN[place].spot(shown.piece!, sizeOf(shown.minutes)), d = [0, 1, 2].map((i) => spot.eye[i] - spot.focus[i]), len = Math.hypot(...d), out = place === "reading" ? 0.075 : 0.012;
    return spot.parts.filter((p) => !GLOWS.includes(p.shape) && !GROWS.includes(p.shape) && p.shape !== "cord").map((p) => ({ tint: tintOf(shown.piece!), part: { ...p, p: [p.p[0] + (d[0] / len) * out, p.p[1], p.p[2] + (d[2] / len) * out] as V3, s: p.s.map((v) => v * 1.012 + 0.002) as V3 } }));
  }, [shown, place]);
  useLayoutEffect(() => { chosen.value = 0; }, [shown]);
  useFrame((_, dt) => { chosen.value = Math.min(1, chosen.value + dt * 2.2); });
  const bent = useMemo(() => { const o = parts.find((p) => p.part.bent); return o && shown ? strake(shown.piece!, o.part.s[2], shadeOf(shown.piece!), 0.012) : null; }, [parts, shown]);
  if (bent) return <mesh geometry={bent} material={paint.picked} position={SHOP.at} rotation={[0, SHOP.turn, 0]} />;
  return <group>{parts.map((o, i) => <Pieces key={o.part.shape + i} parts={[o]} geometry={shapes[o.part.shape]} material={paint.picked} shadow={false} />)}</group>;
}

/** A newly saved piece on its way to its spot. Once it is there, it is one of the others. */
export function Arriving({ travel, paint, rising }: { travel: Travel; paint: Paint; /** The building has no roof yet. */ rising: boolean }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0), shapes = useMemo(() => pieceShapes(), []), group = useRef<Group>(null);
  useEffect(() => travel.watch(redraw), [travel]);
  const { place, arriving } = travel, shown = place && place !== "library" ? arriving : null;
  const made = useMemo(() => {
    if (!shown || !place) return null;
    const spot = PLAN[place].spot(shown.piece!, sizeOf(shown.minutes)), tint = tintOf(shown.piece!), bent = spot.parts.find((p) => p.bent);
    return { spot, tint, foot: spot.parts[0].p, plank: bent ? strake(shown.piece!, bent.s[2], shadeOf(shown.piece!)) : null };
  }, [shown, place]);
  useEffect(() => () => made?.plank?.dispose(), [made]);
  useFrame(() => {
    const g = group.current; if (!g || !made || !place) return;
    // Out of sight until we are almost there
    g.visible = travel.s > travel.last - 0.3;
    const { off, size } = arrival(place, made.spot, travel.came), [x, y, z] = made.foot;
    g.scale.setScalar(size); g.position.set(x * (1 - size) + off[0], y * (1 - size) + off[1], z * (1 - size) + off[2]);
  });
  if (!made) return null;
  return (
    <group ref={group} visible={false}>
      {made.plank && <mesh geometry={made.plank} material={paint.piece} position={SHOP.at} rotation={[0, SHOP.turn, 0]} />}
      {made.spot.parts.filter((p) => !p.bent).map((part, i) => { const one = [{ part, tint: made.tint }], shape = part.shape === "pane" && rising ? "sash" : part.shape; return shape === "plant" || shape === "sapling" ? paint.grows && <Growing key={i} parts={one} kinds={paint.grows[shape]} /> : <Pieces key={i} parts={one} geometry={shapes[shape]} material={paint.piece} shadow={false} />; })}
    </group>
  );
}

/** `hide`: places drawn elsewhere, such as the library with its books. */
export function Town({ town, paint, hide = [], lit }: { town: Built; paint: Paint; hide?: PlaceId[]; /** The entries that are lit up. */ lit?: Set<string> }) {
  const shapes = useMemo(() => pieceShapes(), []);
  const built = PLACE_IDS.map((id) => [id, town.places[id] ? stageOf(id, town.places[id]!.reach) : 0, town.places[id] ? wallsOf(id, town.places[id]!.reach) : null] as const), key = built.map((b) => `${b[1]}:${b[2] ?? ""}`).join();
  const shells = useMemo(() => built.filter(([id, stage]) => stage && !hide.includes(id)).map(([id, stage, walls]) => (walls === null ? { id, done: true, ...shell(id, stage) } : { id, done: false, at: PLAN[id].at, turn: PLAN[id].turn, body: site(id, walls) })), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const lit = shells.flatMap(({ id, done }) => (done ? FIRES[id] ?? [] : []).map(([x, y, z, reach]) => [...toWorld(PLAN[id].at, PLAN[id].turn, [x, y, z]), reach]));
    fires.uFire.value.forEach((v, i) => { if (lit[i]) v.fromArray(lit[i]); else v.set(0, -999, 0, 1); });
  }, [shells]);
  const parts = useMemo(() => {
    const by = {} as Record<Shape, One[]>, shine = {} as Record<Shape, One[]>;
    for (const id of PLACE_IDS) {
      if (hide.includes(id)) continue;
      for (const e of town.places[id]?.pieces ?? []) for (const part of PLAN[id].spot(e.piece!, sizeOf(e.minutes)).parts) if (!part.bent) ((lit?.has(e.id) ? shine : by)[part.shape === "pane" && wallsOf(id, town.places[id]!.reach) !== null ? "sash" : part.shape] ??= []).push({ part, tint: tintOf(e.piece!) });
    }
    return { by, shine };
  }, [town, hide, lit]);
  const shine = useRef<Group>(null);
  useFrame(() => { if (shine.current) shine.current.visible = !aloft.value; });
  const boats = town.places.workshop?.pieces, [dark, bright] = useMemo(() => [boats?.filter((e) => !lit?.has(e.id)) ?? [], boats?.filter((e) => lit?.has(e.id)) ?? []], [boats, lit]);
  return (
    <group>
      {shells.map((s) => s.body && <mesh key={s.id} position={s.at} rotation={[0, s.turn!, 0]} geometry={s.body} material={paint.piece} castShadow receiveShadow />)}
      {dark.length > 0 && <Boats pieces={dark} material={paint.piece} />}
      {([[parts.by, paint.piece, paint.grows], [parts.shine, paint.lit, paint.litGrows ?? paint.grows]] as const).map(([of, material, grows], i) => <group key={i} ref={i ? shine : undefined}>{i > 0 && bright.length > 0 && <Boats pieces={bright} material={material} />}{(Object.keys(of) as Shape[]).map((shape) => shape === "plant" || shape === "sapling" ? grows && <Growing key={shape + i} parts={of[shape]} kinds={grows[shape]} /> : <Pieces key={shape + i} parts={of[shape]} geometry={shapes[shape]} material={material} shadow={!GLOWS.includes(shape) && shape !== "cord"} />)}</group>)}
    </group>
  );
}
