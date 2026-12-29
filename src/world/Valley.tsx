"use client";
// The whole valley: land, forest, shore, lake, light and film. What entries build stands in Town.tsx.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  BufferAttribute, BufferGeometry, CanvasTexture, ConeGeometry, Euler, HalfFloatType, IcosahedronGeometry, InstancedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoToneMapping, OrthographicCamera, PlaneGeometry, Quaternion,
  RepeatWrapping, Scene as World, SRGBColorSpace, TextureLoader, Vector3, Vector4, WebGLRenderTarget, type DirectionalLight, type Group, type InstancedMesh, type Material, type Texture, type WebGLRenderer,
} from "three";
import { BloomEffect, EffectComposer, EffectPass, NoiseEffect, BlendFunction, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";
import { air, foliage, key } from "./air";
import Explore from "./Explore";
import { isClear, LIBRARY, PLAN, SHADE, TABLE, TALL, toLocal } from "./plan";
import { daisy, fir, library, lupin, oak, reeds, stone, tuft, type Stone, type Tree } from "./shapes";
import { bark, boulder, clay, CONTACT, dome, greyLand, greyWater, lake, land, masonry, panes, paper, slate, type Pictures } from "./surfaces";
import { height, landGeometry, noise2, readGround, rng, shoreDistance, smooth, type Ground, type Pixels } from "./terrain";
import { stageOf, type PlaceId, type Town as Built } from "./town";
import { Chosen, Town, type Paint } from "./Buildings";
import type { Travel } from "./travel";

/** grey: plain shapes, to judge places and movement. real: materials, water and weather. */
export type Look = "grey" | "real";
/** True while travelling or looking far aside: then everything around the whole valley is drawn, not only the first view. */
const Away = createContext(false);

// ---- Quality: starts from a guess, then steps down if frames come too slowly ----
export type Tier = "high" | "medium" | "low" | "lowest";
const TIERS = {
  high: { dpr: 2, pixels: 2e6, mirror: 1024, every: 1, samples: 4, grass: 1, trees: 1, shadow: 2048, calm: false, rows: 1 },
  medium: { dpr: 1.4, pixels: 9e5, mirror: 512, every: 2, samples: 4, grass: 0.6, trees: 0.8, shadow: 2048, calm: false, rows: 2 },
  low: { dpr: 1, pixels: 5e5, mirror: 384, every: 2, samples: 0, grass: 0.35, trees: 0.6, shadow: 1024, calm: true, rows: 2 },
  // The same as low, drawn smaller and enlarged
  lowest: { dpr: 0.72, pixels: 3e5, mirror: 256, every: 3, samples: 0, grass: 0.25, trees: 0.5, shadow: 1024, calm: true, rows: 2 },
};
const ORDER: Tier[] = ["high", "medium", "low", "lowest"];
type Quality = (typeof TIERS)[Tier];

// ---- Loading ----
type Kit = { pictures: Pictures; ground: Ground; stones: Stone[] };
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
async function load(base: string): Promise<Kit> {
  const loader = new TextureLoader(), names: Record<keyof Pictures, string> = { rock: "rock", moss: "moss", soil: "soil", pebbles: "pebbles", wall: "wall", roof: "roof", bark: "bark", foliage: "foliage", sky: "sky", ripples: "ripples", noise: "noise", stonesColour: "stones-colour", stonesNormal: "stones-normal", landNormal: "land-normal", landCover: "land-cover" };
  const picture = async (name: keyof Pictures) => {
    const t = await loader.loadAsync(`${base}${names[name]}.webp`);
    if (["rock", "moss", "soil", "pebbles", "wall", "roof", "bark", "foliage", "stonesColour"].includes(name)) t.colorSpace = SRGBColorSpace;
    if (["rock", "moss", "soil", "pebbles", "wall", "roof", "bark", "ripples", "noise"].includes(name)) { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = name === "noise" ? 1 : 4; }
    if (name === "landNormal" || name === "landCover") { t.flipY = false; t.anisotropy = 2; }
    if (name === "sky") { t.generateMipmaps = false; t.minFilter = LinearFilter; }
    return [name, t] as const;
  };
  const json = async (name: string) => (await fetch(`${base}${name}.json`)).json();
  const [list, h, c, sky, stones] = await Promise.all([Promise.all((Object.keys(names) as (keyof Pictures)[]).map(picture)), pixels(`${base}land-height.webp`), pixels(`${base}land-cover.webp`), json("sky"), json("stones")]);
  const pictures = Object.fromEntries(list) as Pictures;
  air.uNoise.value = pictures.noise;
  (sky as number[][]).forEach((v, i) => air.uSH.value[i].fromArray(v));
  return { pictures, ground: readGround(h, c), stones };
}

// ---- Many of one thing ----
type Spot = { place?: PlaceId; x: number; y: number; z: number; s: number; turn?: number; wide?: number; tilt?: number; tint?: [number, number, number]; sun?: number };
/** `home`: how many of them, from the start of the list, the first view can show. */
function Many({ geometry, material, spots, home, shadow = false, layer = 0, part = 1 }: { geometry: BufferGeometry; material: Material; spots: Spot[]; home?: number; shadow?: boolean; layer?: 0 | 1; part?: number }) {
  const ref = useRef<InstancedMesh>(null), away = useContext(Away);
  const own = useMemo(() => {
    const g = new BufferGeometry(), aux = new Float32Array(spots.length * 4);
    g.index = geometry.index;
    for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a);
    spots.forEach((p, i) => aux.set([...(p.tint ?? [1, 1, 1]), p.sun ?? 0], i * 4));
    g.setAttribute("aux", new InstancedBufferAttribute(aux, 4));
    return g;
  }, [geometry, spots]);
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), mesh = ref.current!;
    spots.forEach((p, i) => mesh.setMatrixAt(i, m.compose(new Vector3(p.x, p.y, p.z), q.setFromEuler(e.set(p.tilt ?? 0, p.turn ?? 0, (p.tilt ?? 0) * 0.6)), new Vector3(p.s * (p.wide ?? 1), p.s, p.s * (p.wide ?? 1)))));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere(); // so that it is skipped when out of view
    mesh.boundingSphere!.radius += 2;
  }, [spots]);
  if (!spots.length) return null;
  return <instancedMesh ref={ref} args={[own, material, spots.length]} count={Math.ceil((away ? spots.length : (home ?? spots.length)) * part)} layers={layer} castShadow={shadow} receiveShadow />;
}

const bearing = (p: { x: number; z: number }) => Math.abs(Math.atan2(p.x, 0.2 - p.z));
/** Puts what the first view shows at the front of the list, and counts it. */
function split(list: Spot[], seen: (p: Spot) => boolean) { const a = list.filter(seen), b = list.filter((p) => !seen(p)); return { spots: [...a, ...b], home: a.length }; }

// ---- Forest ----
// Distant trees are pictures of the real ones, taken once when the World opens: colour and surface direction, so they still take light.
function portraits(gl: WebGLRenderer, trees: Tree[], map: Texture, half: number) {
  const cam = new OrthographicCamera(-half, half, 1.01, -0.03, 0.1, 10), out: Texture[] = [];
  cam.position.z = 5;
  for (const capture of ["colour", "normal"] as const) {
    const rt = new WebGLRenderTarget(2048, 1024, { samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }), leaf = foliage({ map, capture }), wood = foliage({ capture });
    rt.texture.anisotropy = 2;
    gl.setRenderTarget(rt);
    gl.setClearColor(capture === "colour" ? 0x2c3824 : 0x80c0c0, 0);
    gl.clear();
    trees.forEach((t, i) => {
      const w = new World(), g = t.wood.clone(), n = g.attributes.position.count;
      g.setAttribute("color", new BufferAttribute(new Float32Array(n * 3).map((_, k) => [0.055, 0.042, 0.032][k % 3]), 3));
      g.setAttribute("uv", new BufferAttribute(new Float32Array(n * 2), 2));
      w.add(new Mesh(t.leaf, leaf), new Mesh(g, wood));
      rt.viewport.set(i * 512, 0, 512, 1024); rt.scissor.set(i * 512, 0, 512, 1024); rt.scissorTest = true;
      gl.setRenderTarget(rt);
      gl.render(w, cam);
      g.dispose();
    });
    leaf.dispose(); wood.dispose();
    out.push(rt.texture);
  }
  gl.setRenderTarget(null);
  gl.setClearColor(0, 1);
  return { map: out[0], normals: out[1] };
}
const card = (half: number) => {
  const g = new PlaneGeometry(half * 2, 1.04);
  g.translate(0, 0.49, 0);
  g.setAttribute("color", new BufferAttribute(new Float32Array(12).fill(1), 3));
  return g;
};

// Trees stand where trees would: in stands, thinner on steep rock, none on the peaks or among the buildings.
function plant(ground: Ground, share: number) {
  const wide = 2.1;
  const r = rng(91), firs: Spot[] = [], broad: Spot[] = [], tries = Math.round(72000 * wide * share);
  for (let i = 0; i < tries; i++) {
    const a = (r() - 0.5) * 2 * wide, d = 62 + Math.pow(r(), 0.72) * 1900, x = Math.sin(a) * d, z = -Math.cos(a) * d, pick = r(), size = r();
    const stand = noise2(x * 0.011 + 7, z * 0.011) * 0.65 + noise2(x * 0.043, z * 0.043 + 5) * 0.35;
    if ((Math.abs(a) > 1 && r() < 0.62) || (d > 900 && r() < 0.45)) continue; // far ones are specks, and those far aside are only seen while travelling
    if (stand < 0.33 + (d < 300 ? 0.1 : -0.05 * smooth(300, 800, d)) + r() * 0.1) continue;
    if (d < 520) { if (shoreDistance(x, z) < 4 || isClear(x, z)) continue; }
    const y = ground.at(x, z), line = 350 + noise2(x * 0.004, z * 0.004) * 170;
    if (y > line || ground.slope(x, z) > 1.75 + r() * 0.7) continue;
    const thin = 1 - smooth(line - 170, line, y) * 0.62, leafy = pick < 0.1 && d < 420 && y < 40, tall = leafy ? 8 + size * 8 : (10 + Math.pow(size, 1.6) * 21) * thin;
    (leafy ? broad : firs).push({ x, y: y - 0.4, z, s: tall, wide: 0.85 + r() * 0.4, tint: [leafy ? r() * 0.35 : r(), r() * r() * (leafy ? 0.4 : 1), 0], sun: d > 240 ? ground.cover(x, z, 2) : 0 });
  }
  // Bushes along the shores and at the feet of the forest, so that no bank ends in a bare edge
  for (let i = 0; i < 5200; i++) {
    const a = (r() - 0.5) * 2.6, d = 24 + Math.pow(r(), 0.8) * 230, x = Math.sin(a) * d, z = -Math.cos(a) * d, off = shoreDistance(x, z), y = height(x, z);
    if (off < 1.4 || y > 24 || (isClear(x, z) && !(off < 4.6 && Math.hypot(x - 18, z + 132) < 34 && Math.hypot(x - 5, z + 109) > 6)) || noise2(x * 0.07 + 30, z * 0.07) < (isClear(x, z) ? 0.36 : 0.52) + smooth(5, 26, off) * 0.14 - r() * 0.08 || (d < 60 && x > -24)) continue;
    const s = isClear(x, z) ? 1.3 + r() * 1.2 : 2.2 + r() * r() * 3.4;
    broad.push({ x, y: y - s * 0.34, z, s, wide: 1.1 + r() * 0.5, tint: [r() * 0.3, r() * 0.5, 0], sun: 0 });
  }
  const near = (p: Spot, q: Spot) => p.x * p.x + p.z * p.z - q.x * q.x - q.z * q.z; // nearest first, so hidden ones cost little
  // Slices, nearest ones first
  const slice = (list: Spot[], n: number) => { const out: Spot[][] = Array.from({ length: n * 2 }, () => []); for (const p of list.sort(near)) out[Math.min(n - 1, Math.floor((Math.atan2(p.x, -p.z) / 2.1 / 2 + 0.5) * n)) + (p.x * p.x + p.z * p.z < 90000 ? 0 : n)].push(p); return out.filter((l) => l.length); };
  return { firs: slice(firs, 14), broad: slice(broad, 5) };
}

function Forest({ kit, grey, share }: { kit: Kit; grey: boolean; share: number }) {
  const gl = useThree((s) => s.gl);
  const { firs, broad } = useMemo(() => plant(kit.ground, share), [kit, share]);
  const make = useMemo(() => {
    const map = kit.pictures.foliage, firTrees = [fir(41, 25, 0.175), fir(43, 21, 0.2), fir(47, 28, 0.15), fir(53, 19, 0.165)], oaks = [oak(2, 7, 150, 0.15), oak(3, 6, 130, 0.16), oak(5, 8, 150, 0.14), oak(8, 6, 120, 0.17)];
    const a = portraits(gl, firTrees, map, 0.26), b = portraits(gl, oaks, map, 0.52);
    return {
      firCard: card(0.26), oakCard: card(0.52), firPic: foliage({ ...a, flat: true, thin: 0.25 }), oakPic: foliage({ ...b, flat: true, thin: 0.35, tone: 0.42 }),
      hero: firTrees.slice(0, 3), shade: [oak(12, 11, 1500, 0.074), oak(17, 9, 900, 0.086)], needles: foliage({ map, thin: 0.25, sway: 0.16 }), leaves: foliage({ map, thin: 0.75, sway: 0.2 }), wood: bark(kit.pictures, new Vector4(0.42, 0.42, 0.42, 1.7)),
    };
  }, [gl, kit]);
  const on = (x: number, z: number, s: number, turn: number, wideness = 1, tint: [number, number, number] = [1, 1, 1]): Spot => ({ x, y: height(x, z) - 0.15, z, s, turn, wide: wideness, tint });
  const spots = useMemo(() => ({ hero: TALL.map((l) => l.map(([x, z, s, t, w]) => on(x, z, s, t, w))), shade: SHADE.map(([x, z, s, t, w], i) => [on(x, z, s, t, w, [[0.36, 0.43, 0.4], [0.38, 0.43, 0.36]][i] as [number, number, number])]) }), []);
  const plain = useMemo(() => { const cone = new ConeGeometry(0.17, 0.92, 7), ball = new IcosahedronGeometry(0.42, 1), m = clay(0.3); cone.translate(0, 0.52, 0); ball.translate(0, 0.58, 0); return { cone, ball, m }; }, []);
  if (grey) return <group>{firs.map((l, i) => <Many key={`f${i}`} geometry={plain.cone} material={plain.m} spots={l} />)}{broad.map((l, i) => <Many key={`b${i}`} geometry={plain.ball} material={plain.m} spots={l} />)}{spots.hero.map((l, i) => <Many key={i} geometry={plain.cone} material={plain.m} spots={l} shadow />)}{spots.shade.map((l, i) => <Many key={i} geometry={plain.ball} material={plain.m} spots={l} shadow />)}{make.shade.map((t, i) => <Many key={`w${i}`} geometry={t.wood} material={plain.m} spots={spots.shade[i]} />)}</group>;
  return (
    <group>
      {firs.map((l, i) => <Many key={`f${i}`} geometry={make.firCard} material={make.firPic} spots={l} />)}
      {broad.map((l, i) => <Many key={`b${i}`} geometry={make.oakCard} material={make.oakPic} spots={l} />)}
      {make.hero.map((t, i) => <group key={i}><Many geometry={t.leaf} material={make.needles} spots={spots.hero[i]} shadow /><Many geometry={t.wood} material={make.wood} spots={spots.hero[i]} shadow /></group>)}
      {/* The two trees the lamps hang from */}
      {make.shade.map((t, i) => <group key={i}><Many geometry={t.leaf} material={make.leaves} spots={spots.shade[i]} shadow /><Many geometry={t.wood} material={make.wood} spots={spots.shade[i]} shadow /></group>)}
    </group>
  );
}

// ---- Shore ----
const BIG: [number, number, number][] = [[1.5, -6.5, 0.36], [2.35, -7.6, 0.58], [0.72, -6.1, 0.2], [3.2, -8.8, 0.62], [1.7, -9.4, 0.27], [0.15, -7.3, 0.17], [2.9, -11.6, 0.42], [-3.9, -13.5, 0.5], [-5.2, -21, 0.7]];
function shore(wide: number) {
  const r = rng(17), rocks: Spot[][] = Array.from({ length: 8 }, () => []), pebbles: Spot[][] = [[], [], []], sedge: Spot[][] = [[], [], []], grass: Spot[][] = [[], [], []], meadow: Spot[][] = [[], [], [], []], lupins: Spot[][] = [[], [], []], daisies: Spot[][] = [[], [], []];
  const spread = (w: number) => { const a = r() * 6.3, d = Math.sqrt(-Math.log(1 - r() * 0.95)) * w; return [Math.cos(a) * d, Math.sin(a) * d]; };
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
  for (const [cx, cz, w, n] of clumps) for (let i = 0; i < n; i++) { const [a, b] = spread(w * 0.62), x = cx + a, z = cz + b; sedge[i % 3].push({ x, y: Math.max(-0.45, height(x, z)) - 0.05, z, s: 1 + r() * 0.75, turn: r() * 6.3, tint: [0.8 + r() * 0.4, 0.9 + r() * 0.2, 0.7 + r() * 0.3] }); }
  // Grass follows damp ground on the left and thins out among the stones
  for (let i = 0; i < 3000 && grass[0].length < 230; i++) {
    const x = -7 + r() * 13, z = -1.2 - r() * 7.5, y = height(x, z), here = noise2(x * 0.9 + 3, z * 0.9) * 0.7 + noise2(x * 3.1, z * 3.1) * 0.4 + smooth(0.7, -1, x) * 0.45 - smooth(0.4, 1.4, x) * smooth(4, 2.4, x) * 0.42;
    if (y < 0.09 || here < 0.62) continue;
    grass[i % 3].push({ x, y, z, s: (0.13 + r() * 0.24) * (0.7 + smooth(0.1, 0.5, y) * 0.6), turn: r() * 6.3, wide: 1.1 + r() * 0.5, tint: [0.8 + r() * 0.5, 0.9 + r() * 0.25, 0.75 + r() * 0.3] });
  }
  for (let i = 0; i < 24000; i++) {
    const lib = i % 3 === 0, x = lib ? -12 + r() * 62 : -30 + r() * 31, z = lib ? -104 - r() * 46 : -8 - r() * 60, d = shoreDistance(x, z);
    if (d < 0.5 || d > 30 || noise2(x * 0.16, z * 0.16) + r() * 0.6 < 0.42 || Math.hypot(x, z) < 8) continue;
    if ( height(x, z) < 0.14) continue;
    const place = PLAN.path.clear.some(([a, b], k) => { const [c, e] = PLAN.path.clear[Math.min(k + 1, PLAN.path.clear.length - 1)]; return [0, 0.25, 0.5, 0.75].some((t) => Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t) < 0.95); }) ? "path" : Math.abs(x + 16.5) < 6.6 && Math.abs(z + 30) < 4.6 ? "garden" : undefined;
    // Taller where it is damp, short and dry in between, with single stems standing out
    const lush = smooth(0.35, 0.7, noise2(x * 0.13 + 8, z * 0.13)), s = ((lib ? 0.3 : 0.12) + lush * 0.3 + Math.pow(r(), 5) * 0.4) * (0.7 + noise2(x * 0.5, z * 0.5) * 0.6);
    meadow[(i % 2) + (lib ? 2 : 0)].push({ place, x, y: height(x, z), z, s, turn: r() * 6.3, wide: Math.min(2.2, 0.62 / s), tint: lush > 0.5 ? [0.6 + r() * 0.35, 0.8 + r() * 0.3, 0.68 + r() * 0.3] : [0.85 + r() * 0.3, 0.8 + r() * 0.2, 0.66 + r() * 0.24] });
  }
  const colours: [number, number, number][] = [[0.12, 0.075, 0.2], [0.19, 0.085, 0.155], [0.085, 0.085, 0.2], [0.27, 0.16, 0.21], [0.17, 0.115, 0.24], [0.13, 0.06, 0.15]];
  const beds: [number, number, number, number][] = [[-0.98, -3.75, 0.2, 5], [-1.75, -4.1, 0.34, 7], [-3.2, -5.4, 0.6, 9], [2.35, -4.5, 0.3, 5], [3.6, -5, 0.5, 8], [-9.6, -33, 1.6, 16], [-3.4, -41.5, 0.8, 9], [-13.5, -38, 2, 14]];
  for (const [cx, cz, w, n] of beds) for (let i = 0; i < n; i++) { const [a, b] = spread(w), x = cx + a, z = cz + b, y = height(x, z), far = cz < -20; if (y > 0.1) lupins[i % 3].push({ x, y, z, s: (0.26 + Math.pow(r(), 1.3) * 0.62) * (far ? 1.4 : 1), wide: (far ? 1.3 : 0.85) + r() * 0.35, turn: r() * 6.3, tilt: (r() - 0.5) * 0.14, tint: colours[(r() * 6) | 0] }); }
  for (let i = 0; i < 74; i++) { const [a, b] = spread(0.62), left = i % 5 < 3, x = (left ? -0.8 : 2.9) + a * (left ? 1.2 : 1.6), z = (left ? -2.9 : -4.1) + b; if (height(x, z) > 0.1) daisies[i % 3].push({ x, y: height(x, z), z, s: 0.12 + r() * 0.13, wide: 0.55 + r() * 0.2, turn: (r() - 0.5) * 3.4, tilt: (r() - 0.5) * 0.5, tint: [1, 1, 1] }); }
  // Small stones need little detail, and what this screen can never show is left out
  for (const list of rocks) for (let i = list.length - 1; i >= 0; i--) if (list[i].s < 0.13 || list[i].s < -list[i].z * 0.014) pebbles[i % 3].push(...list.splice(i, 1));
  const seen = (list: Spot[]) => split(list, (p) => bearing(p) < wide * 0.62 + 2.2 / Math.hypot(p.x, p.z));
  return { rocks: rocks.map(seen), pebbles: pebbles.map(seen), sedge: sedge.map(seen), grass: grass.map(seen), meadow: meadow.map((l) => split(l, (p) => p.z > -75 && bearing(p) < wide * 0.62 + 2.2 / Math.hypot(p.x, p.z))), lupins: lupins.map(seen), daisies: daisies.map(seen) };
}

// Soft dark patches where things touch the ground
function contacts(s: ReturnType<typeof shore>, tables: boolean) {
  const c = document.createElement("canvas"), n = 1024;
  c.width = n * 2; c.height = n;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, n * 2, n);
  const dot = (area: typeof CONTACT.near, half: 0 | 1, wx: number, wz: number, r: number, dark: number) => {
    const px = ((wx - area.x) / area.z) * n + half * n, py = ((wz - area.y) / area.w) * n, pr = (r / area.z) * n;
    if (px + pr < half * n || px - pr > (half + 1) * n || pr < 0.5) return;
    const g = x.createRadialGradient(px, py, pr * 0.25, px, py, pr);
    g.addColorStop(0, `rgba(0,0,0,${dark})`); g.addColorStop(0.55, `rgba(0,0,0,${dark * 0.45})`); g.addColorStop(1, "rgba(0,0,0,0)");
    x.save(); x.beginPath(); x.rect(half * n, 0, n, n); x.clip(); x.fillStyle = g; x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill(); x.restore();
  };
  const all = (...kinds: { spots: Spot[] }[][]) => kinds.flat().flatMap((k) => k.spots);
  for (const p of all(s.rocks, s.pebbles)) dot(CONTACT.near, 0, p.x, p.z, p.s * 1.9, 0.72);
  for (const p of all(s.grass)) dot(CONTACT.near, 0, p.x, p.z, p.s * 0.85, 0.42);
  for (const p of all(s.lupins, s.sedge)) dot(CONTACT.near, 0, p.x, p.z, 0.26, 0.4);
  for (const p of all(s.meadow)) dot(CONTACT.table, 1, p.x, p.z, p.s * 1.1, 0.3);
  const cos = Math.cos(TABLE.turn), sin = Math.sin(TABLE.turn);
  if (tables) for (let i = -4; i <= 4; i += 0.7) for (const side of [-0.85, 0, 0.85]) dot(CONTACT.table, 1, TABLE.x + i * cos + side * sin, TABLE.z - i * sin + side * cos, 1, side ? 0.4 : 0.5);
  dot(CONTACT.table, 1, -10.6, -47.5, 2.6, 0.8); dot(CONTACT.table, 1, -10.6, -47.5, 8, 0.35); dot(CONTACT.table, 1, -17.5, -53, 6, 0.4);
  const t = new CanvasTexture(c);
  t.flipY = false; t.anisotropy = 4;
  return t;
}

function Shore({ kit, spots, q, grey, town }: { kit: Kit; spots: ReturnType<typeof shore>; q: Quality; grey: boolean; town: Built }) {
  // Grass gives way where a path or a garden bed has come
  const taken = ["path", "garden"].filter((id) => town.places[id as PlaceId]).join();
  const meadow = useMemo(() => spots.meadow.map((m) => { const free = (p: Spot) => !p.place || !taken.includes(p.place); return { spots: m.spots.filter(free), home: m.spots.slice(0, m.home).filter(free).length }; }), [spots, taken]);
  const make = useMemo(() => ({
    stones: kit.stones.map((s) => stone(s)), pebbles: kit.stones.slice(0, 3).map((s) => stone(s, true)), rock: boulder(kit.pictures), sedge: [reeds(1, 26, 0.2), reeds(2, 20, 0.17), reeds(3, 30, 0.24)], tufts: [tuft(1, 34, 0.5, 0.034), tuft(2, 28, 0.42, 0.04), tuft(3, 40, 0.55, 0.03)], far: [tuft(5, 13, 0.85, 0.05, 2), tuft(6, 11, 0.75, 0.056, 2)],
    lupins: [lupin(1), lupin(2), lupin(3)], daisies: [daisy(1), daisy(4), daisy(9)], blades: foliage({ thin: 0.7, sway: 0.05, gloss: 0.5 }), stems: foliage({ thin: 0.5, sway: 0.045, gloss: 0.35 }), petals: foliage({ thin: 1, sway: 0.03 }), plain: clay(0.3),
  }), [kit]);
  if (grey) return <group>{spots.rocks.map((s, i) => <Many key={i} geometry={make.pebbles[i % 3]} material={make.plain} {...s} shadow />)}</group>;
  return (
    <group>
      {spots.rocks.map((s, i) => <Many key={`r${i}`} geometry={make.stones[i]} material={make.rock} {...s} shadow />)}
      {spots.pebbles.map((s, i) => <Many key={`p${i}`} geometry={make.pebbles[i]} material={make.rock} {...s} layer={1} part={q.grass} />)}
      {spots.sedge.map((s, i) => <Many key={`s${i}`} geometry={make.sedge[i]} material={make.stems} {...s} />)}
      {spots.grass.map((s, i) => <Many key={`g${i}`} geometry={make.tufts[i]} material={make.blades} {...s} layer={1} part={q.grass} />)}
      {meadow.map((s, i) => <Many key={`m${i}`} geometry={make.far[i % 2]} material={make.blades} spots={s.spots} home={i > 1 && q.grass === 1 ? undefined : s.home} layer={1} part={q.grass} />)}
      {spots.lupins.map((s, i) => <Many key={`l${i}`} geometry={make.lupins[i]} material={make.petals} {...s} layer={1} />)}
      {spots.daisies.map((s, i) => <Many key={`d${i}`} geometry={make.daisies[i]} material={make.petals} {...s} layer={1} />)}
    </group>
  );
}

// ---- What entries have built ----
const Inside = lazy(() => import("./Inside"));
function Places({ kit, town, travel, grey, indoors }: { kit: Kit; town: Built; travel: Travel; grey: boolean; indoors: boolean }) {
  const stage = town.places.library ? stageOf("library", town.places.library.reach) : 0, table = !!town.places.table, hall = useRef<Group>(null), [near, setNear] = useState(false);
  useFrame(() => { const now = travel.place === "library" && travel.s > 0.5; if (now !== near) setNear(now); });
  const paint = useMemo<Paint>(() => { const body = clay(grey ? 0.42 : 0.3), piece = clay(grey ? 0.55 : 0.38), glow = paper(); return { body: () => body, piece: () => piece, glow }; }, [grey]);
  const made = useMemo(() => (stage ? library(stage) : null), [stage]);
  const mats = useMemo(() => ({ stone: masonry(kit.pictures, 5.2), roof: slate(kit.pictures), glass: panes() }), [kit]);
  // Warm light that falls from windows and lamps onto what is near them
  useLayoutEffect(() => {
    const c = Math.cos(LIBRARY.turn), n = Math.sin(LIBRARY.turn), by = LIBRARY.at, y = height(TABLE.x, TABLE.z), lamp = (i: number, x: number, h: number, z: number, reach: number, k: number) => { air.uLamp.value[i].set(x, h, z, reach); air.uLampCol.value[i].setRGB(1.0 * k, 0.56 * k, 0.24 * k); };
    const lib = (i: number, x: number, h: number, z: number, reach: number, k: number) => lamp(i, by[0] + x * c + z * n, by[1] + h, by[2] - x * n + z * c, reach, k), on = stage && !grey ? 1 : 0, eat = table ? 1 : 0;
    lib(0, -17.5, 4.5, 0, 26, 3.4 * on); lib(1, -6.5, 4, 11, 19, 2.6 * on); lib(2, 5.5, 4, 14, 20, 2.2 * on);
    lamp(3, -7.4, y + 2.9, -45, 13, 2 * eat); lamp(4, -4, y + 2.7, -44.4, 12, 2 * eat); lamp(5, -12.6, y + 3.2, -43.6, 11, 1.3 * eat);
  }, [stage, table, grey]);
  return (
    <group>
      <group visible={!indoors}><Town town={town} paint={paint} skip={SKIP} hide={SKIP} /></group>
      <Chosen travel={travel} />
      {made && (
        <group ref={hall} position={LIBRARY.at} rotation={[0, LIBRARY.turn, 0]}>
          <mesh visible={!indoors} geometry={made.stone} material={grey ? paint.body("library") : mats.stone} castShadow receiveShadow />
          <mesh visible={!indoors} geometry={made.roof} material={grey ? paint.body("library") : mats.roof} castShadow receiveShadow />
          {!grey && <mesh geometry={made.lit} material={mats.glass} />}
          {near && <Suspense fallback={null}><Inside travel={travel} books={town.places.library!.pieces} wall={kit.pictures.wall} /></Suspense>}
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
function useIndoors() {
  const [indoors, set] = useState(false), camera = useThree((s) => s.camera);
  useFrame(() => { const [x, y, z] = toLocal(LIBRARY.at, LIBRARY.turn, camera.position.toArray()), now = Math.abs(x) < 11.4 && Math.abs(z) < 4.8 && y > 0.5 && y < 15; if (now !== indoors) set(now); });
  return indoors;
}

function Lake({ kit, q, grey }: { kit: Kit; q: Quality; grey: boolean }) {
  const plain = useMemo(() => greyWater(), []);
  const water = useMemo(() => lake(kit.pictures, q.mirror, q.every), [kit, q]);
  useEffect(() => () => water.dispose(), [water]);
  return grey ? <mesh material={plain} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -500]}><planeGeometry args={[1400, 1400]} /></mesh> : <primitive object={water} />;
}

// Filmic picture: restrained glow, tone, a little grain so that dusk never shows bands
function Film({ q, onReady, onSlow }: { q: Quality; onReady: () => void; onSlow: () => void }) {
  const { gl, scene, camera, size, viewport } = useThree();
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: HalfFloatType, multisampling: q.samples });
    c.addPass(new RenderPass(scene, camera));
    const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY });
    grain.blendMode.opacity.value = 0.035;
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), edges = new VignetteEffect({ offset: 0.28, darkness: 0.42 });
    // The glow costs as much as half the picture on a weak computer, so the two low levels go without it
    c.addPass(q.calm ? new EffectPass(camera, tone, edges, grain) : new EffectPass(camera, new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.9, luminanceSmoothing: 0.35, intensity: 0.62, radius: 0.74 }), tone, edges, grain));
    return c;
  }, [gl, scene, camera, q]);
  useEffect(() => () => composer.dispose(), [composer]);
  useEffect(() => composer.setSize(size.width, size.height), [composer, size, viewport.dpr]);
  const n = useRef({ frames: 0, told: false, took: [] as number[] });
  useEffect(() => { n.current.frames = 0; n.current.took = []; air.uCalm.value = q.calm ? 1 : 0; air.uCut.value = q.samples ? 0.06 : 0.5; }, [q]);
  useFrame((state, dt) => {
    const s = n.current, shadows = state.gl.shadowMap;
    if (!s.frames) { shadows.autoUpdate = false; shadows.needsUpdate = true; } // nothing moves far, so shadows are drawn once
    composer.render(dt);
    s.frames++;
    if (!s.told && s.frames > 1) { s.told = true; onReady(); }
    // Keep watching the speed: 10 frames are enough to see that it is far too slow, 45 to see that it is a little slow.
    // Gaps over a third of a second mean the tab was asleep, not slow
    if (s.frames < 8 || dt > 0.34) return;
    s.took.push(dt);
    const middle = () => [...s.took].sort((a, b) => a - b)[s.took.length >> 1];
    if ((s.took.length === 10 && q.dpr > 1 && middle() > 0.06) || (s.took.length === 45 && middle() > 0.036)) { s.took = []; onSlow(); }
    else if (s.took.length >= 45) s.took = [];
  }, 1);
  return null;
}

function Light({ q, town }: { q: Quality; town: Built }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => { const again = setTimeout(() => { gl.shadowMap.needsUpdate = true; }, 60); return () => clearTimeout(again); }, [gl, town]);
  const ref = useRef<DirectionalLight>(null), d = key.dir.value;
  useLayoutEffect(() => {
    const l = ref.current!;
    l.target.position.set(4, 0, -92);
    l.target.updateMatrixWorld();
  }, []);
  return (
    <directionalLight ref={ref} color={key.col.value} position={[4 + d.x * 170, d.y * 170, -92 + d.z * 170]} intensity={Math.PI} castShadow shadow-mapSize={[q.shadow, q.shadow]} shadow-bias={-0.0008} shadow-normalBias={0.12} shadow-radius={5}
      shadow-camera-left={-105} shadow-camera-right={105} shadow-camera-top={80} shadow-camera-bottom={-60} shadow-camera-near={10} shadow-camera-far={380} />
  );
}

function Scene({ kit, q, look, town, travel, onReady, onSlow }: { kit: Kit; q: Quality; look: Look; town: Built; travel: Travel; onReady: () => void; onSlow: () => void }) {
  const size = useThree((s) => s.size), tall = size.width < size.height, grey = look === "grey", tables = !!town.places.table;
  // The first view shows a narrow slice on a phone and a wide one on a laptop. The rest is only drawn while travelling
  const wide = tall ? 0.46 : 0.86, [away, setAway] = useState(false);
  const spots = useMemo(() => shore(wide), [wide]);
  const mesh = useMemo(() => landGeometry(kit.ground, Math.min(1, wide + 0.12), q.rows), [kit, wide, q.rows]);
  const material = useMemo(() => (grey ? greyLand() : land(kit.pictures, contacts(spots, tables))), [kit, spots, grey, tables]);
  const sky = useMemo(() => dome(kit.pictures.sky), [kit]);
  const indoors = useIndoors();
  useEffect(() => () => { mesh.home.dispose(); mesh.wedges.forEach((g) => g.dispose()); }, [mesh]);
  return (
    <Away.Provider value={away}>
      <Light q={q} town={town} />
      <Fog town={town} still={travel.still} />
      <group visible={!indoors}>
      <mesh material={sky} frustumCulled={false}><sphereGeometry args={[10, 48, 32]} /></mesh>
      <mesh geometry={mesh.home} material={material} receiveShadow frustumCulled={false} visible={!away} />
      {mesh.wedges.map((g, i) => <mesh key={i} geometry={g} material={material} receiveShadow visible={away} />)}
      <Forest kit={kit} grey={grey} share={q.trees} /><Shore kit={kit} spots={spots} q={q} grey={grey} town={town} /><Lake kit={kit} q={q} grey={grey} />
      </group>
      <Places kit={kit} town={town} travel={travel} grey={grey} indoors={indoors} />
      <Explore travel={travel} onAway={setAway} /><Film q={q} onReady={onReady} onSlow={onSlow} />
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

export default function Valley({ town, travel, base = "/world/", look = "real", tier, onReady = nothing, onTier = nothing }: { town: Built; travel: Travel; base?: string; look?: Look; tier?: Tier; onReady?: () => void; onTier?: (t: Tier) => void }) {
  const [failed, setFailed] = useState(() => !canDraw()), [kit, setKit] = useState<Kit>(), [level, setLevel] = useState<Tier>(() => tier ?? guess());
  useEffect(() => { let on = true; load(base).then((k) => on && setKit(k), () => on && setFailed(true)); return () => { on = false; }; }, [base]);
  useEffect(() => onTier(level), [level, onTier]);
  const q = TIERS[level], slower = useCallback(() => { if (!tier) setLevel((l) => ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(l) + 1)]); }, [tier]);
  const dpr = useSyncExternalStore(onResize, () => sharpness(q), () => 1);
  if (failed) throw new Error("The valley cannot be drawn here"); // whoever shows the World offers the list instead
  return (
    <Canvas shadows="percentage" dpr={dpr} camera={{ near: 0.25, far: 9000, fov: 56, position: [0, 1.55, 0] }} gl={{ antialias: false, powerPreference: "high-performance", toneMapping: NoToneMapping }} style={{ touchAction: "none" }} aria-hidden>
      {kit && <Scene kit={kit} q={q} look={look} town={town} travel={travel} onReady={onReady} onSlow={slower} />}
    </Canvas>
  );
}
