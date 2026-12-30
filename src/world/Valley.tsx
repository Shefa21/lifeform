"use client";
// The whole valley: land, forest, shore, lake, light and film. What entries build stands in Town.tsx.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  BufferAttribute, BufferGeometry, ConeGeometry, DataTexture, HalfFloatType, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, NoToneMapping, type Object3D, OrthographicCamera, PlaneGeometry, RedFormat,
  RepeatWrapping, Scene as World, Sphere, SRGBColorSpace, Texture, TextureLoader, Vector3, Vector4, WebGLRenderTarget, type Camera, type DirectionalLight, type Group, type Material, type WebGLRenderer,
} from "three";
import { BloomEffect, EffectComposer, EffectPass, FXAAEffect, NoiseEffect, BlendFunction, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";
import { air, foliage, key, LAMPS } from "./air";
import { HOURS, passTime, setHour, turning, turnTo, type Hour, type Mood } from "./light";
import type { Lit } from "./lit";
import { Letters, type Words } from "./Letters";
import { Shining } from "./Shining";
import Explore from "./Explore";
import { around, type Crowd, type Made, type Order } from "./make";
import { dayIndex, groveAt, lifeOf, PEAKS, risen, shares, valleyLand, yearIndex } from "./nature";
import { LIBRARY, LIFE, PLAN, TABLE, toLocal, toWorld } from "./plan";
import { FIRES } from "./places";
import { site } from "./site";
import { crop, daisy, fir, library, lupin, oak, reeds, stone, tuft, type Stone, type Tree } from "./shapes";
import { built, shining, written } from "./built";
import { bark, boulder, clay, dome, greyLand, grown, greyWater, lake, land, masonry, panes, slate, type Pictures } from "./surfaces";
import { FAN, height, readGround, type Pixels } from "./terrain";
import { hand } from "./indoors";
import { monthsOf, stageOf, wallsOf, type PlaceId, type Town as Built } from "./town";
import { workshop, type Workshop } from "./workshop";
import { without } from "./arrive";
import { Arriving, Chosen, Town, type Paint } from "./Buildings";
import { STILLS, type Shape } from "./still";
import type { Travel } from "./travel";

/** grey: plain shapes, to judge places and movement. real: materials, water and weather. */
export type Look = "grey" | "real";
/** True while travelling or looking far aside: then everything around the whole valley is drawn, not only the first view. */
const Away = createContext(false);

// ---- Quality: starts from a guess, then steps down if frames come too slowly ----
export type Tier = "high" | "medium" | "low" | "lowest";
const TIERS = {
  high: { dpr: 2, pixels: 2e6, mirror: 1024, every: 1, samples: 4, grass: 1, trees: 1, near: 74, shadow: 2048, calm: false, rows: 1 },
  medium: { dpr: 1.4, pixels: 9e5, mirror: 512, every: 2, samples: 4, grass: 0.6, trees: 0.8, near: 46, shadow: 2048, calm: false, rows: 2 },
  low: { dpr: 1.25, pixels: 5e5, mirror: 384, every: 2, samples: 0, grass: 0.35, trees: 0.6, near: 40, shadow: 1024, calm: true, rows: 2 },
  // The same as low, drawn smaller and enlarged
  lowest: { dpr: 0.72, pixels: 3e5, mirror: 256, every: 3, samples: 0, grass: 0.25, trees: 0.5, near: 40, shadow: 1024, calm: true, rows: 2 },
};
const ORDER: Tier[] = ["high", "medium", "low", "lowest"];
type Quality = (typeof TIERS)[Tier];

// ---- Loading ----
type Kit = { pictures: Pictures; stones: Stone[]; shop: Workshop; deep: [Uint8Array, Uint8Array]; carved: [Pixels, Pixels] };
async function pixels(url: string): Promise<Pixels> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
}
/** Lets the page breathe: taps and scrolling go first, then the next piece of work. */
const breathe = () => new Promise<void>((done) => setTimeout(done));
/** Unpacks a picture away from the page where the browser can, so that nothing stutters. */
async function unpack(url: string, upright: boolean): Promise<Texture> {
  if (typeof createImageBitmap === "function") try {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(url);
    const t = new Texture(await createImageBitmap(await answer.blob(), { imageOrientation: upright ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" }) as unknown as HTMLImageElement);
    t.flipY = false; t.needsUpdate = true;
    return t;
  } catch { /* the slower way below */ }
  const t = await new TextureLoader().loadAsync(url);
  t.flipY = upright;
  return t;
}
export async function load(base: string): Promise<Kit> {
  const names: Record<keyof Pictures, string> = { rock: "rock", moss: "moss", soil: "soil", pebbles: "pebbles", wall: "wall", roof: "roof", bark: "bark", foliage: "foliage", sky: "sky", ripples: "ripples", noise: "noise", stonesColour: "stones-colour", stonesNormal: "stones-normal", landNormal: "land-normal", landCover: "land-cover" };
  const picture = async (name: keyof Pictures) => {
    const map = name === "landNormal" || name === "landCover", t = await unpack(`${base}${names[name]}.webp`, !map);
    if (["rock", "moss", "soil", "pebbles", "wall", "roof", "bark", "foliage", "stonesColour"].includes(name)) t.colorSpace = SRGBColorSpace;
    if (["rock", "moss", "soil", "pebbles", "wall", "roof", "bark", "ripples", "noise"].includes(name)) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = name === "noise" ? 1 : 4; }
    if (map) t.anisotropy = 2;
    if (name === "sky") { t.generateMipmaps = false; t.minFilter = LinearFilter; }
    return [name, t] as const;
  };
  const json = async (name: string) => (await fetch(`${base}${name}.json`)).json();
  const [list, h, c, sky, stones] = await Promise.all([Promise.all((Object.keys(names) as (keyof Pictures)[]).map(picture)), pixels(`${base}land-height.webp`), pixels(`${base}land-cover.webp`), json("sky"), json("stones")]);
  const pictures = Object.fromEntries(list) as Pictures;
  air.uNoise.value = pictures.noise;
  (sky as number[][]).forEach((v, i) => air.uSH.value[i].fromArray(v));
  const shop = workshop(h, c);
  return { pictures, stones, shop, deep: await shop.depths, carved: [h, c] };
}

// ---- Many of one thing ----
function Many({ geometry, material, crowd, shadow = false, layer = 0, part = 1 }: { geometry: BufferGeometry; material: Material; crowd: Crowd; shadow?: boolean; layer?: 0 | 1; part?: number }) {
  const away = useContext(Away);
  const mesh = useMemo(() => {
    const g = new BufferGeometry();
    g.index = geometry.index;
    for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a);
    g.setAttribute("aux", new InstancedBufferAttribute(crowd.aux, 4));
    const m = new InstancedMesh(g, material, 0);
    m.instanceMatrix = new InstancedBufferAttribute(crowd.matrix, 16);
    m.boundingSphere = new Sphere(new Vector3(...crowd.ball.slice(0, 3)), crowd.ball[3]); // so that it is skipped when out of view
    m.receiveShadow = true;
    return m;
  }, [geometry, material, crowd]);
  useEffect(() => () => { mesh.geometry.dispose(); mesh.dispose(); }, [mesh]);
  if (!crowd.count) return null;
  return <primitive object={mesh} count={Math.ceil((away ? crowd.count : crowd.home) * part)} layers={layer} castShadow={shadow} />;
}

// ---- Forest ----
// Distant trees are pictures of the real ones, taken once when the World opens: colour and surface direction, so they still take light.
async function portraits(gl: WebGLRenderer, trees: Tree[], map: Texture, half: number) {
  const cam = new OrthographicCamera(-half, half, 1.01, -0.03, 0.1, 10), out: Texture[] = [];
  cam.position.z = 5;
  for (const capture of ["colour", "normal"] as const) {
    const rt = new WebGLRenderTarget(2048, 1024, { samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }), leaf = foliage({ map, capture }), wood = foliage({ capture });
    rt.texture.anisotropy = 2;
    const begin = () => { gl.setRenderTarget(rt); gl.setClearColor(capture === "colour" ? 0x2c3824 : 0x80c0c0, 0); }, end = () => { gl.setRenderTarget(null); gl.setClearColor(0, 1); };
    for (const [i, t] of trees.entries()) {
      const w = new World(), g = t.wood.clone(), n = g.attributes.position.count;
      g.setAttribute("color", new BufferAttribute(new Float32Array(n * 3).map((_, k) => [0.055, 0.042, 0.032][k % 3]), 3));
      g.setAttribute("uv", new BufferAttribute(new Float32Array(n * 2), 2));
      w.add(new Mesh(t.leaf, leaf), new Mesh(g, wood));
      rt.viewport.set(i * 512, 0, 512, 1024); rt.scissor.set(i * 512, 0, 512, 1024); rt.scissorTest = true;
      begin();
      gl.render(w, cam);
      end();
      g.dispose();
      await breathe();
    }
    leaf.dispose(); wood.dispose();
    out.push(rt.texture);
  }
  return { map: out[0], normals: out[1] };
}
const card = (half: number) => {
  const g = new PlaneGeometry(half * 2, 1.04);
  g.translate(0, 0.49, 0);
  g.setAttribute("color", new BufferAttribute(new Float32Array(12).fill(1), 3));
  return g;
};

/** The trees being visited: whole trees, with grass and flowers around them. */
type Visit = { trees: ReturnType<typeof groveAt>[]; grass: Crowd; flowers: Crowd };
const single = (g: ReturnType<typeof groveAt>): Crowd => { const c = Math.cos(g.turn), s = Math.sin(g.turn), w = g.tall * g.wide; return { matrix: new Float32Array([c * w, 0, -s * w, 0, 0, g.tall, 0, 0, s * w, 0, c * w, 0, g.x, g.y - 0.12, g.z, 1]), aux: new Float32Array(g.kind === "leaf" ? [0.56, 0.65, 0.46, 0] : [1, 1, 1, 0]), count: 1, home: 1, ball: [g.x, g.y + g.tall / 2, g.z, g.tall] }; };
function useVisit(town: Built, travel: Travel, near: number): Visit | null {
  const [date, setDate] = useState<string | null>(null);
  useEffect(() => { const set = () => { if (travel.look?.kind === "day") setDate(travel.look.date); else if (!travel.look) setDate(null); }; return travel.watch(set); }, [travel]);
  return useMemo(() => {
    if (!date || !town.days.has(date)) { air.uVisit.value.set(9999, 0, 9999, 0); return null; }
    const index = dayIndex(date), all = [...new Set([...town.days.keys()].filter((d) => dayIndex(d) === index).map(yearIndex))].map((y) => groveAt(index, y)), far = Math.hypot(all[0].x, all[0].z) >= near;
    air.uVisit.value.set(far ? all[0].x : 9999, far ? all[0].z : 0, far && all[1] ? all[1].x : 9999, far && all[1] ? all[1].z : 0);
    return { trees: far ? all.slice(0, 2) : [], ...around(index, lifeOf(town.days.keys())) };
  }, [date, town, near]);
}

/** Everything that grows and every stone, shaped once when the World opens, a little at a time while the worker is busy. */
export async function shape(kit: Kit, gl: WebGLRenderer) {
  const step = async <T,>(f: () => T) => { const r = f(); await breathe(); return r; }, all = async <T,>(list: (() => T)[]) => { const out: T[] = []; for (const f of list) out.push(await step(f)); return out; };
  const map = kit.pictures.foliage;
  const firTrees = await all([() => fir(41, 25, 0.175), () => fir(43, 21, 0.2), () => fir(47, 28, 0.15), () => fir(53, 19, 0.165)]), oaks = await all([() => oak(2, 7, 150, 0.15), () => oak(3, 6, 130, 0.16), () => oak(5, 8, 150, 0.14), () => oak(8, 6, 120, 0.17)]);
  const a = await portraits(gl, firTrees, map, 0.26), b = await portraits(gl, oaks, map, 0.52);
  const forest = {
    firCard: card(0.26), oakCard: card(0.52), firPic: foliage({ ...a, flat: true, thin: 0.25 }), oakPic: foliage({ ...b, flat: true, thin: 0.35, tone: 0.42 }),
    firs: firTrees.slice(0, 3), leafy: await all([() => oak(21, 8, 640, 0.108), () => oak(26, 7, 560, 0.114), () => oak(33, 9, 700, 0.102)]), shade: await all([() => oak(12, 11, 1500, 0.074), () => oak(17, 9, 900, 0.086)]),
    needles: foliage({ map, thin: 0.25, sway: 0.16 }), leaves: foliage({ map, thin: 0.75, sway: 0.2 }), wood: bark(kit.pictures, new Vector4(0.42, 0.42, 0.42, 1.7)),
    young: await all([() => oak(61, 6, 190, 0.17), () => oak(67, 5, 160, 0.18)]), crops: await all([() => crop(0), () => crop(1), () => crop(2)]),
    grass: tuft(5, 13, 0.85, 0.05, 2), flower: lupin(2), blades: foliage({ thin: 0.7, sway: 0.05, gloss: 0.5 }), crop: foliage({ thin: 0.6, sway: 0.03, gloss: 0.06 }), petals: foliage({ thin: 1, sway: 0.03 }),
  };
  const shore = {
    stones: await all(kit.stones.map((s) => () => stone(s))), pebbles: await all(kit.stones.slice(0, 3).map((s) => () => stone(s, true))), rock: boulder(kit.pictures), sedge: await all([() => reeds(1, 26, 0.2), () => reeds(2, 20, 0.17), () => reeds(3, 30, 0.24)]), tufts: [tuft(1, 34, 0.5, 0.034), tuft(2, 28, 0.42, 0.04), tuft(3, 40, 0.55, 0.03)], far: [tuft(5, 13, 0.85, 0.05, 2), tuft(6, 11, 0.75, 0.056, 2)],
    lupins: await all([() => lupin(1), () => lupin(2), () => lupin(3)]), daisies: [daisy(1), daisy(4), daisy(9)], blades: foliage({ thin: 0.7, sway: 0.05, gloss: 0.5 }), stems: foliage({ thin: 0.5, sway: 0.045, gloss: 0.35 }), petals: foliage({ thin: 1, sway: 0.03 }), plain: clay(0.3),
  };
  // Hand the pictures to the graphics chip one by one, instead of all of them with the first frame
  for (const t of Object.values(kit.pictures)) await step(() => gl.initTexture(t));
  return { forest, shore };
}
type Shapes = Awaited<ReturnType<typeof shape>>;

function Forest({ make, made, grey, town, travel, near }: { make: Shapes["forest"]; made: Made; grey: boolean; town: Built; travel: Travel; near: number }) {
  const visit = useVisit(town, travel, near);
  const plain = useMemo(() => { const cone = new ConeGeometry(0.17, 0.92, 7), ball = new IcosahedronGeometry(0.42, 1), m = clay(0.3); cone.translate(0, 0.52, 0); ball.translate(0, 0.58, 0); return { cone, ball, m }; }, []);
  if (grey) return <group>{[...made.firs, ...made.needled].map((l, i) => <Many key={`f${i}`} geometry={plain.cone} material={plain.m} crowd={l} />)}{[...made.broad, ...made.leafy, ...made.shade].map((l, i) => <Many key={`b${i}`} geometry={plain.ball} material={plain.m} crowd={l} />)}</group>;
  const whole = (list: Crowd[], trees: Tree[], leaf: Material, name: string) => list.map((l, i) => <group key={name + i}><Many geometry={trees[i].leaf} material={leaf} crowd={l} shadow /><Many geometry={trees[i].wood} material={make.wood} crowd={l} shadow /></group>);
  return (
    <group>
      {made.firs.map((l, i) => <Many key={`f${i}`} geometry={make.firCard} material={make.firPic} crowd={l} />)}
      {made.broad.map((l, i) => <Many key={`b${i}`} geometry={make.oakCard} material={make.oakPic} crowd={l} />)}
      {whole(made.needled, make.firs, make.needles, "n")}{whole(made.leafy, make.leafy, make.leaves, "l")}
      {/* The two trees the lamps hang from */}
      {whole(made.shade, make.shade, make.leaves, "s")}
      {visit && <>
        {visit.trees.map((g) => <group key={g.year}>{whole([single(g)], [(g.kind === "leaf" ? make.leafy : make.firs)[(g.index + g.year) % 3]], g.kind === "leaf" ? make.leaves : make.needles, "v")}</group>)}
        <Many geometry={make.grass} material={make.blades} crowd={visit.grass} layer={1} /><Many geometry={make.flower} material={make.petals} crowd={visit.flowers} layer={1} />
      </>}
    </group>
  );
}

// ---- Shore ----
function Shore({ make, made, q, grey }: { make: Shapes["shore"]; made: Made; q: Quality; grey: boolean }) {
  const s = made.shore;
  if (grey) return <group>{s.rocks.map((c, i) => <Many key={i} geometry={make.pebbles[i % 3]} material={make.plain} crowd={c} shadow />)}</group>;
  return (
    <group>
      {s.rocks.map((c, i) => <Many key={`r${i}`} geometry={make.stones[i]} material={make.rock} crowd={c} shadow />)}
      {s.pebbles.map((c, i) => <Many key={`p${i}`} geometry={make.pebbles[i]} material={make.rock} crowd={c} layer={1} part={q.grass} />)}
      {s.sedge.map((c, i) => <Many key={`s${i}`} geometry={make.sedge[i]} material={make.stems} crowd={c} />)}
      {s.grass.map((c, i) => <Many key={`g${i}`} geometry={make.tufts[i]} material={make.blades} crowd={c} layer={1} part={q.grass} />)}
      {s.meadow.map((c, i) => <Many key={`m${i}`} geometry={make.far[i % 2]} material={make.blades} crowd={c} layer={1} part={q.grass} />)}
      {s.lupins.map((c, i) => <Many key={`l${i}`} geometry={make.lupins[i]} material={make.petals} crowd={c} layer={1} />)}
      {s.daisies.map((c, i) => <Many key={`d${i}`} geometry={make.daisies[i]} material={make.petals} crowd={c} layer={1} />)}
    </group>
  );
}

// ---- The land, as far as it has risen ----
function Land({ made, material, away }: { made: Made; material: Material; away: boolean }) {
  const parts = useMemo(() => {
    const { position, normal, fan, grow, home, wedges } = made.land, shared = { position: new BufferAttribute(position, 3), normal: new BufferAttribute(normal, 3), fan: new BufferAttribute(fan, 3), grow: new BufferAttribute(grow, 4) };
    const cut = (index: Uint32Array, ball?: readonly number[]) => { const g = new BufferGeometry(); for (const [k, a] of Object.entries(shared)) g.setAttribute(k, a); g.setIndex(new BufferAttribute(index, 1)); g.boundingSphere = ball ? new Sphere(new Vector3(...ball.slice(0, 3)), ball[3]) : new Sphere(new Vector3(), 9000); return g; };
    return { home: cut(home), wedges: wedges.map((w) => cut(w.index, w.ball)) };
  }, [made]);
  useEffect(() => () => { parts.home.dispose(); parts.wedges.forEach((g) => g.dispose()); }, [parts]);
  return <><mesh geometry={parts.home} material={material} receiveShadow frustumCulled={false} visible={!away} />{parts.wedges.map((g, i) => <mesh key={i} geometry={g} material={material} receiveShadow visible={away} />)}</>;
}
const picture = (data: Uint8Array, w: number, h: number, mips: boolean) => { const t = new DataTexture(data as Uint8Array<ArrayBuffer>, w, h, RedFormat); t.magFilter = LinearFilter; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = mips; t.unpackAlignment = 1; t.anisotropy = mips ? 4 : 1; t.needsUpdate = true; return t; };

// ---- What entries have built ----
const Inside = lazy(() => import("./Inside"));
/** Wrapped leads the way: nobody else moves the camera, and pieces can form words. */
export type Guide = { letters: Words | null; font: string };
function Places({ kit, make, town: whole, travel, grey, indoors, lit, guide }: { lit: Lit | null; guide?: Guide; kit: Kit; make: Shapes["forest"]; town: Built; travel: Travel; grey: boolean; indoors: boolean }) {
  // The spot of a new piece stays empty until it has been set down
  const coming = useSyncExternalStore(travel.watch, () => travel.arriving?.id ?? null), town = useMemo(() => (coming ? without(whole, coming) : whole), [whole, coming]), gl = useThree((s) => s.gl);
  useEffect(() => { if (!coming) return; return () => { setTimeout(() => { gl.shadowMap.needsUpdate = true; }, 60); }; }, [coming, gl]); // its shadow, once it stands there
  const stage = town.places.library ? stageOf("library", town.places.library.reach) : 0, table = !!town.places.table, hall = useRef<Group>(null), [near, setNear] = useState(false);
  useFrame(() => { const now = travel.place === "library" && travel.s > 0.5; if (now !== near) setNear(now);
    // The lamps of the place you walk up to light the grass around it, and fade as you leave
    const at = travel.place, k = at && town.places[at] && !grey && wallsOf(at, town.places[at]!.reach) === null ? Math.min(1, travel.s) : 0;
    for (const i of [0, 1]) { const f = at && FIRES[at]?.[i], lamp = air.uLamp.value[LAMPS - 2 + i]; if (!f || !k) { lamp.set(0, -999, 0, 1); continue; } lamp.set(...toWorld(PLAN[at].at, PLAN[at].turn, [f[0], f[1], f[2]]), f[3] * 1.35); air.uLampCol.value[LAMPS - 2 + i].setRGB(1.7 * k, 0.92 * k, 0.4 * k); }
  });
  // Buildings rise from the ground with their first entries
  const walls = town.places.library ? wallsOf("library", town.places.library.reach) : null, rising = useMemo(() => (walls === null ? null : site("library", walls)), [walls]);
  useEffect(() => () => rising?.dispose(), [rising]);
  const ink = useMemo(() => built(kit.pictures, false, written), [kit]);
  useEffect(() => () => ink.dispose(), [ink]);
  const paint = useMemo<Paint>(() => {
    const some = (picked = false, lit = false) => (grey ? clay(picked || lit ? 0.7 : 0.42) : built(kit.pictures, picked, lit)), body = some(), leaf = foliage({ map: kit.pictures.foliage, thin: 0.75, sway: 0.2, lit: shining }), crop = foliage({ thin: 0.6, sway: 0.03, gloss: 0.06, lit: shining });
    return { piece: body, picked: some(true), lit: some(false, true), litGrows: { plant: make.crops.map((geometry) => [{ geometry, material: crop }]), sapling: make.young.map((t) => [{ geometry: t.leaf, material: leaf }, { geometry: t.wood, material: make.wood }]) }, grows: { plant: make.crops.map((geometry) => [{ geometry, material: make.crop }]), sapling: make.young.map((t) => [{ geometry: t.leaf, material: make.leaves }, { geometry: t.wood, material: make.wood }]) } };
  }, [grey, kit, make]);
  const made = useMemo(() => (stage && !rising ? library(stage) : null), [stage, rising]);
  const mats = useMemo(() => ({ stone: masonry(kit.pictures, 5.2), roof: slate(kit.pictures), glass: panes() }), [kit]);
  useEffect(() => { hand.uOpen.value = walls === null ? 0 : 1; }, [walls]);
  // Warm light that falls from windows and lamps onto what is near them
  useLayoutEffect(() => {
    const c = Math.cos(LIBRARY.turn), n = Math.sin(LIBRARY.turn), by = LIBRARY.at, y = height(TABLE.x, TABLE.z), lamp = (i: number, x: number, h: number, z: number, reach: number, k: number) => { air.uLamp.value[i].set(x, h, z, reach); air.uLampCol.value[i].setRGB(1.0 * k, 0.56 * k, 0.24 * k); };
    const lib = (i: number, x: number, h: number, z: number, reach: number, k: number) => lamp(i, by[0] + x * c + z * n, by[1] + h, by[2] - x * n + z * c, reach, k), on = stage && !grey && walls === null ? 1 : 0, eat = table ? 1 : 0;
    lib(0, -17.5, 4.5, 0, 26, 3.4 * on); lib(1, -6.5, 4, 11, 19, 2.6 * on); lib(2, 5.5, 4, 14, 20, 2.2 * on);
    lamp(3, -7.4, y + 2.9, -45, 13, 2 * eat); lamp(4, -4, y + 2.7, -44.4, 12, 2 * eat); lamp(5, -12.6, y + 3.2, -43.6, 11, 1.3 * eat);
  }, [stage, table, grey, walls]);
  return (
    <group>
      <group visible={!indoors}><Town town={town} paint={paint} hide={SKIP} lit={lit?.ids} />{lit && <Shining lit={lit} lamp={paint.lit} still={travel.still} />}</group>{guide?.letters && <Letters words={guide.letters} travel={travel} material={ink} font={guide.font} />}
      <Chosen travel={travel} paint={paint} />
      <Arriving travel={travel} paint={paint} rising={!!travel.place && !!town.places[travel.place] && wallsOf(travel.place, town.places[travel.place]!.reach) !== null} />
      {(made || rising) && (
        <group ref={hall} position={LIBRARY.at} rotation={[0, LIBRARY.turn, 0]}>
          {rising && <mesh geometry={rising} material={paint.piece} castShadow receiveShadow />}
          {made && <mesh visible={!indoors} geometry={made.stone} material={grey ? paint.piece : mats.stone} castShadow receiveShadow />}
          {made && <mesh visible={!indoors} geometry={made.roof} material={grey ? paint.piece : mats.roof} castShadow receiveShadow />}
          {made && !grey && <mesh geometry={made.lit} material={mats.glass} />}
          {near && <Suspense fallback={null}><Inside travel={travel} books={town.places.library!.pieces} wall={kit.pictures.wall} begun={!!rising} lit={lit?.ids} /></Suspense>}
        </group>
      )}
    </group>
  );
}
const SKIP: PlaceId[] = ["library"];

/** This month's fog. It gathers slowly, and thins as soon as the month does. */
function Fog({ town, still }: { town: Built; still: boolean }) {
  const first = useRef(true);
  useFrame((_, dt) => { const now = air.uThick.value; air.uThick.value = first.current || still ? town.fog : now + (town.fog - now) * Math.min(1, dt * 0.8); first.current = false; });
  return null;
}

/** Within the library the valley outside is not drawn at all: the old glass only lets the evening through. */
function useIndoors(town: Built) {
  // While the hall has no roof yet, the sky and the valley can be seen from inside
  const [indoors, set] = useState(false), camera = useThree((s) => s.camera), roofed = useRef(false);
  useEffect(() => { roofed.current = wallsOf("library", town.places.library?.reach ?? 1) === null; }, [town]);
  useFrame(() => { const [x, y, z] = toLocal(LIBRARY.at, LIBRARY.turn, camera.position.toArray()), now = Math.abs(x) < 11.4 && Math.abs(z) < 4.8 && y > 0.5 && y < 15 && !!roofed.current; if (now !== indoors) set(now); });
  return indoors;
}

function Lake({ kit, q, grey }: { kit: Kit; q: Quality; grey: boolean }) {
  const plain = useMemo(() => greyWater(), []);
  const water = useMemo(() => lake(kit.pictures, kit.deep, q.mirror, q.every), [kit, q]);
  useEffect(() => () => water.dispose(), [water]);
  return grey ? <mesh material={plain} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -500]}><planeGeometry args={[1400, 1400]} /></mesh> : <primitive object={water} />;
}

/** Given the valley's canvas once for each light, to keep a picture of it. */
export type Portrait = (canvas: HTMLCanvasElement, shape: Shape, hour: Hour) => void;
const SIT = 5;
const WARM = 5;
/** Before anything is shown, the parts of the scene are drawn very small, a few at a time, so that no single frame has to do it all. */
function warm(gl: WebGLRenderer, scene: Object3D, camera: Camera, turn: number) {
  const later: Object3D[] = [], small = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  let i = 0;
  scene.traverseVisible((o) => { if ((o as Mesh).isMesh && i++ % WARM !== turn) later.push(o); });
  later.forEach((o) => { o.visible = false; });
  gl.shadowMap.needsUpdate = true;
  gl.setRenderTarget(small); gl.render(scene, camera); gl.setRenderTarget(null);
  later.forEach((o) => { o.visible = true; });
  small.dispose();
  return turn + 1;
}
// Filmic picture: restrained glow, tone, a little grain so that dusk never shows bands
function Film({ q, hour, travel, portrait, onReady, onSlow }: { q: Quality; hour: Mood; travel: Travel; portrait?: Portrait; onReady: () => void; onSlow: () => void }) {
  const { gl, scene, camera, size, viewport } = useThree();
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: HalfFloatType, multisampling: q.samples });
    c.addPass(new RenderPass(scene, camera));
    const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY });
    grain.blendMode.opacity.value = 0.035;
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), edges = new VignetteEffect({ offset: 0.28, darkness: 0.42 });
    // The glow costs as much as half the picture on a weak computer, so the two low levels go without it
    c.addPass(q.calm ? new EffectPass(camera, tone, edges, grain) : new EffectPass(camera, new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.9, luminanceSmoothing: 0.35, intensity: 0.62, radius: 0.74 }), tone, edges, grain));
    if (!q.samples) c.addPass(new EffectPass(camera, new FXAAEffect())); // soft edges, for very little
    return c;
  }, [gl, scene, camera, q]);
  useEffect(() => () => composer.dispose(), [composer]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size, viewport.dpr]);
  useFrame((s) => { air.uFine.value = ((q.samples ? 0.8 : 1.1) * 2) / s.camera.projectionMatrix.elements[5] / (s.size.height * s.viewport.dpr); });
  const n = useRef({ frames: 0, told: false, took: [] as number[], warmed: 0, prepared: false, sat: 0 });
  // The graphics chip prepares all materials on its own time. Only then is the first picture drawn
  useEffect(() => {
    const state = n.current, target = new WebGLRenderTarget(4, 4, { type: HalfFloatType }), go = () => { state.prepared = true; }, late = setTimeout(go, 6000);
    gl.setRenderTarget(target);
    const wait = gl.compileAsync(scene, camera);
    gl.setRenderTarget(null);
    wait.then(go, go);
    return () => { clearTimeout(late); target.dispose(); };
  }, [gl, scene, camera]);
  useEffect(() => { n.current.frames = 0; n.current.took = []; air.uCalm.value = q.calm ? 1 : 0; air.uCut.value = q.samples ? 0.06 : 0.5; }, [q]);
  useFrame((state, dt) => {
    const s = n.current, shadows = state.gl.shadowMap;
    if (!s.prepared || (s.warmed < WARM && warm(state.gl, state.scene, state.camera, s.warmed++) < WARM)) return;
    if (!s.frames) { shadows.autoUpdate = false; shadows.needsUpdate = true; } // nothing moves far, so shadows are drawn once
    composer.render(dt);
    s.frames++;
    if (!s.told && s.frames > 1) {
      // Behind the opening words, the valley sits for its pictures: a few frames for each light, so that shadows and water follow
      if (portrait && s.sat < SIT * HOURS.length) {
        const shape = state.size.width < state.size.height ? "tall" : "wide", sitting = HOURS[Math.floor(s.sat / SIT)], step = s.sat++ % SIT;
        if (!step) { travel.sit(STILLS[shape].pose); setHour(sitting); }
        if (step === SIT - 1) portrait(state.gl.domElement, shape, sitting);
        if (s.sat === SIT * HOURS.length) { travel.sit(null); setHour(hour); s.frames = -1; }
        return;
      }
      s.told = true; onReady();
    }
    // Keep watching the speed: 10 frames are enough to see that it is far too slow, 45 to see that it is a little slow.
    // Gaps over a third of a second mean the tab was asleep, not slow
    if (s.frames < 8 || dt > 0.34) return;
    s.took.push(dt);
    const middle = () => [...s.took].sort((a, b) => a - b)[s.took.length >> 1];
    if ((s.took.length === 10 && q.samples && middle() > 0.06) || (s.took.length === 45 && middle() > 0.036)) { s.took = []; onSlow(); }
    else if (s.took.length >= 45) s.took = [];
  }, 1);
  return null;
}

function Light({ q, made }: { q: Quality; made: Made }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => { const again = setTimeout(() => { gl.shadowMap.needsUpdate = true; }, 60); return () => clearTimeout(again); }, [gl, made]);
  const ref = useRef<DirectionalLight>(null), d = key.dir.value;
  useLayoutEffect(() => {
    const l = ref.current!;
    l.target.position.set(4, 0, -92);
    l.target.updateMatrixWorld();
  }, []);
  // The light can change while the World is open: then the shadows are drawn again
  const cast = useRef({ from: new Vector3(), ago: 0 });
  useFrame((s, dt) => {
    const l = ref.current!, to = key.dir.value, c = cast.current;
    l.color.copy(key.col.value); c.ago += dt;
    // While it is moving, a few times a second is enough, and always once more when it has arrived
    if (c.from.equals(to) || (c.ago < 0.2 && turning())) return;
    c.from.copy(to); c.ago = 0; l.position.set(4 + to.x * 170, to.y * 170, -92 + to.z * 170); s.gl.shadowMap.needsUpdate = true;
  });
  return (
    <directionalLight ref={ref} color={key.col.value} position={[4 + d.x * 170, d.y * 170, -92 + d.z * 170]} intensity={Math.PI} castShadow shadow-mapSize={[q.shadow, q.shadow]} shadow-bias={-0.0008} shadow-normalBias={0.12} shadow-radius={5}
      shadow-camera-left={-105} shadow-camera-right={105} shadow-camera-top={80} shadow-camera-bottom={-60} shadow-camera-near={10} shadow-camera-far={380} />
  );
}

/** What has grown, worked out in the background. Until the new one is ready, the last one stays. */
function useMade(kit: Kit, town: Built, q: Quality, wide: number) {
  const [made, setMade] = useState<Made>(), [failed, setFailed] = useState<Error>();
  useEffect(() => {
    let on = true;
    const order: Order = { days: [...town.days.keys()], months: [...monthsOf(town.days.keys())], rows: q.rows, trees: q.trees, near: q.near, wide, tables: !!town.places.table, taken: ["path", "garden", "reading", "workshop", "house"].filter((id) => town.places[id as PlaceId]).join() };
    kit.shop.make(order).then((m) => on && setMade(m), (e) => on && setFailed(e));
    return () => { on = false; };
  }, [kit, town, q, wide]);
  if (failed) throw failed;
  return made;
}

/** Which month's mountain is under this line of sight. */
function useMountains(kit: Kit, town: Built, travel: Travel) {
  const ground = useMemo(() => readGround(...kit.carved), [kit]);
  useEffect(() => {
    const months = monthsOf(town.days.keys()), land = valleyLand(ground.at, risen(months)), part = new Float32Array(12);
    travel.see((eye, d) => {
      const flat = Math.hypot(d[0], d[2]);
      for (let t = 245 / flat; t < FAN.far / flat; t *= 1.018) {
        const x = eye[0] + d[0] * t, z = eye[2] + d[2] * t, here = land(x, z);
        if (here.y < eye[1] + d[1] * t || here.y < 12) continue;
        const range = here.over < 0 ? 1 : 0, far = Math.hypot(x, z), angle = Math.atan2(x, -z);
        if ((range ? here.b : here.a) < 0.05 || Math.abs(angle) > FAN.half + 0.1) return null;
        shares(range ? -angle : angle, range ? far / 1.55 : far, part);
        const m = PEAKS.reduce((best, _, i) => (part[i] > part[best] ? i : best), 0);
        return [...months.keys()].filter((k) => +k.slice(5, 7) - 1 === m && yearIndex(k) % 2 === range).pop() ?? null;
      }
      return null;
    });
    return () => travel.see(null);
  }, [ground, town, travel]);
}

/** Moves the light on with the user's clock. */
function Clock({ hour, travel }: { hour: Mood; travel: Travel }) {
  useEffect(() => { if (travel.still) setHour(hour); else turnTo(hour); }, [hour, travel]);
  useFrame((_, dt) => passTime(Math.min(dt, 0.1), travel.pose ? 0 : Math.min(1, travel.s)));
  return null;
}

function Scene({ hour, lit, guide, kit, q, look, town, travel, portrait, onReady, onSlow }: { hour: Mood; lit: Lit | null; guide?: Guide; portrait?: Portrait; kit: Kit; q: Quality; look: Look; town: Built; travel: Travel; onReady: () => void; onSlow: () => void }) {
  const size = useThree((s) => s.size), tall = size.width < size.height;
  // The first view shows a narrow slice on a phone and a wide one on a laptop. The rest is only drawn while travelling
  const made = useMade(kit, town, q, tall ? 0.46 : 0.86), gl = useThree((s) => s.gl), [shapes, setShapes] = useState<Shapes>(), [failed, setFailed] = useState<Error>();
  useEffect(() => { let on = true; shape(kit, gl).then((s) => on && setShapes(s), (e) => on && setFailed(e)); return () => { on = false; }; }, [kit, gl]);
  useMountains(kit, town, travel);
  if (failed) throw failed;
  return made && shapes ? <Whole {...{ hour, lit, guide, kit, shapes, made, q, look, town, travel, portrait, onReady, onSlow }} /> : null;
}
function Whole({ hour, lit, guide, kit, shapes, made, q, look, town, travel, portrait, onReady, onSlow }: { hour: Mood; lit: Lit | null; guide?: Guide; portrait?: Portrait; kit: Kit; shapes: Shapes; made: Made; q: Quality; look: Look; town: Built; travel: Travel; onReady: () => void; onSlow: () => void }) {
  const [away, setAway] = useState(false), grey = look === "grey", indoors = useIndoors(town);
  useState(() => setHour(hour)); // the right light from the first picture on
  const material = useMemo(() => (grey ? greyLand() : land(kit.pictures)), [kit, grey]);
  useLayoutEffect(() => {
    const contact = grown.uContact.value = picture(made.contact, 2048, 1024, true), life = grown.uGreen.value = picture(made.life, LIFE.w, LIFE.d, false);
    return () => { contact.dispose(); life.dispose(); };
  }, [made]);
  const sky = useMemo(() => dome(kit.pictures.sky), [kit]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <Away.Provider value={away}>
      <Clock hour={hour} travel={travel} />
      <Light q={q} made={made} />
      <Fog town={town} still={travel.still} />
      <group visible={!indoors}>
        <mesh material={sky} frustumCulled={false}><sphereGeometry args={[10, 48, 32]} /></mesh>
        <Land made={made} material={material} away={away} />
        <Forest make={shapes.forest} made={made} grey={grey} town={town} travel={travel} near={q.near} /><Shore make={shapes.shore} made={made} q={q} grey={grey} /><Lake kit={kit} q={q} grey={grey} />
      </group>
      <Places lit={lit} guide={guide} kit={kit} make={shapes.forest} town={town} travel={travel} grey={grey} indoors={indoors} />
      <Explore town={town} travel={travel} lit={lit} hands={!guide} onAway={setAway} /><Film q={q} hour={hour} travel={travel} portrait={portrait} onReady={onReady} onSlow={onSlow} />
    </Away.Provider>
  );
}

/** Draws no more pixels than the level allows, however large the screen is. */
const onResize = (f: () => void) => { addEventListener("resize", f); return () => removeEventListener("resize", f); };
const sharpness = (q: Quality) => Math.round(100 * Math.min(q.dpr, Math.max(1, devicePixelRatio), Math.sqrt(q.pixels / (innerWidth * innerHeight)))) / 100;

function canDraw() {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

const nothing = () => {};
const guess = (): Tier => {
  const n = navigator as Navigator & { deviceMemory?: number }, small = Math.min(screen.width, screen.height) < 500;
  if ((n.deviceMemory ?? 8) <= 3 || n.hardwareConcurrency <= 4) return "low";
  if (small) return "medium";
  // Graphics built into the processor cannot hold the highest level on a large screen
  const gl = document.createElement("canvas").getContext("webgl2"), info = gl?.getExtension("WEBGL_debug_renderer_info"), name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return /intel|uhd|iris|radeon\(tm\) graphics|swiftshader|llvmpipe|basic render/i.test(name) ? "medium" : "high";
};

export default function Valley({ town, travel, hour, lit = null, guide, portrait, base = "/world/", look = "real", tier, onReady = nothing, onTier = nothing }: { town: Built; travel: Travel; hour: Mood; /** What is lit up, for a goal or in a Wrapped. */ lit?: Lit | null; guide?: Guide; portrait?: Portrait; base?: string; look?: Look; tier?: Tier; onReady?: () => void; onTier?: (t: Tier) => void }) {
  const [failed, setFailed] = useState(() => !canDraw()), [kit, setKit] = useState<Kit>(), [level, setLevel] = useState<Tier>(() => tier ?? guess());
  useEffect(() => { let on = true; let kept: Kit | undefined; load(base).then((k) => { if (on) setKit(kept = k); else k.shop.close(); }, () => on && setFailed(true)); return () => { on = false; kept?.shop.close(); }; }, [base]);
  useEffect(() => onTier(level), [level, onTier]);
  const q = TIERS[level], slower = useCallback(() => { if (!tier) setLevel((l) => ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(l) + 1)]); }, [tier]);
  const dpr = useSyncExternalStore(onResize, () => sharpness(q), () => 1);
  if (failed) throw new Error("The valley cannot be drawn here"); // whoever shows the World offers the list instead
  return (
    <Canvas shadows="percentage" dpr={dpr} camera={{ near: 0.25, far: 9000, fov: 56, position: [0, 1.55, 0] }} gl={{ alpha: false, antialias: false, powerPreference: "high-performance", toneMapping: NoToneMapping }} onCreated={(s) => {
      s.gl.localClippingEnabled = true;
      // The browser can take the graphics away while the World is open, mostly on phones. Then the list is offered too
      s.gl.domElement.addEventListener("webglcontextlost", () => setFailed(true), { once: true });
    }} style={{ touchAction: "none" }} aria-hidden>
      {kit && <Scene hour={hour} lit={lit} guide={guide} kit={kit} q={q} look={look} town={town} travel={travel} portrait={portrait} onReady={onReady} onSlow={slower} />}
    </Canvas>
  );
}
