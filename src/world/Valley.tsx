"use client";
// Step 1: composition only. One view, plain grey, real-world scale.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BackSide, BufferGeometry, Color, DoubleSide, Matrix4, MeshBasicMaterial, MeshStandardMaterial, NoToneMapping, PerspectiveCamera, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Euler, type DirectionalLight, type InstancedMesh } from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { bridge, broadleaf, conifer, figure, library, longTable, lump, reed, rope } from "./shapes";
import { height, landGeometry, noise2, rng, shoreDistance, slope, smooth } from "./terrain";

const grey = (v: number, extra = {}) => new MeshStandardMaterial({ color: new Color(v, v, v), roughness: 1, ...extra });
const MAT = {
  land: grey(0.2), stone: grey(0.4), roof: grey(0.16, { side: DoubleSide }), tree: grey(0.085, { side: DoubleSide }), leaf: grey(0.12, { side: DoubleSide }),
  reed: grey(0.07, { side: DoubleSide }), rock: grey(0.17), wood: grey(0.2), lit: new MeshBasicMaterial({ color: "#ffffff", side: DoubleSide, fog: false }),
};
const HAZE = new Color(0.4, 0.4, 0.4);
export const LIBRARY = { at: [15, 3.1, -128] as [number, number, number], turn: 0.56 };
const TABLE = { x: -6.4, z: -44.6, turn: 0.3, length: 8.4 };

type Spot = { x: number; y: number; z: number; s: number; turn?: number; wide?: number; tilt?: number };
// Layer 1 is seen by the viewer but left out of the reflection: small things the ripples would hide anyway
function Many({ geometry, material, spots, shadow = true, layer = 0 }: { geometry: BufferGeometry; material: MeshStandardMaterial; spots: Spot[]; shadow?: boolean; layer?: 0 | 1 }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion(), e = new Euler();
    spots.forEach((p, i) => ref.current!.setMatrixAt(i, m.compose(new Vector3(p.x, p.y, p.z), q.setFromEuler(e.set(p.tilt ?? 0, p.turn ?? 0, (p.tilt ?? 0) * 0.6)), new Vector3(p.s * (p.wide ?? 1), p.s, p.s * (p.wide ?? 1)))));
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh ref={ref} args={[geometry, material, spots.length]} layers={layer} castShadow={shadow} receiveShadow />;
}

// Trees stand where trees would: in stands, thinner on steep rock, none on the peaks or among the buildings.
function plant(wide: number) {
  const r = rng(91), near: Spot[][] = Array.from({ length: 7 }, () => []), far: Spot[][] = Array.from({ length: 3 }, () => []), broad: Spot[][] = Array.from({ length: 3 }, () => []);
  for (let i = 0; i < 30000; i++) {
    const a = (r() - 0.5) * 2 * wide, d = 66 + Math.pow(r(), 0.8) * 1750, x = Math.sin(a) * d, z = -Math.cos(a) * d, pick = r(), size = r();
    const stand = noise2(x * 0.011 + 7, z * 0.011) * 0.7 + noise2(x * 0.043, z * 0.043 + 5) * 0.3;
    if (stand < 0.4 + (d < 300 ? 0.08 : 0) + r() * 0.1) continue;
    const shore = shoreDistance(x, z);
    if (shore < 4 || Math.hypot(x - 18, z + 132) < 36 || (Math.abs(z + 196) < 15 && x > -70 && x < 45)) continue;
    const y = height(x, z), line = 330 + noise2(x * 0.004, z * 0.004) * 150;
    if (y > line || slope(x, z) > 1.25 + r() * 0.3) continue;
    const thin = 1 - smooth(line - 160, line, y) * 0.6, tall = (9 + Math.pow(size, 1.7) * 23) * thin;
    const spot = { x, y: y - 0.3, z, s: tall, turn: r() * 6.3, wide: 0.8 + r() * 0.5, tilt: (r() - 0.5) * 0.05 };
    if (d < 330) (pick < 0.13 && shore < 60 ? broad[i % 3] : near[i % 7]).push(pick < 0.13 && shore < 60 ? { ...spot, s: 7 + size * 8, wide: 1 } : spot);
    else far[i % 3].push({ ...spot, s: spot.s * 1.1, wide: spot.wide * 1.15 });
  }
  return { near, far, broad };
}

function Forest({ wide }: { wide: number }) {
  const { near, far, broad } = useMemo(() => plant(wide), [wide]);
  const shapes = useMemo(() => ({
    near: Array.from({ length: 7 }, (_, i) => conifer(i + 1, 9 + (i % 4) * 2, 8)),
    far: Array.from({ length: 3 }, (_, i) => conifer(i + 20, 3, 5)),
    broad: Array.from({ length: 3 }, (_, i) => broadleaf(i + 2, 30, 0)),
    hero: [conifer(41, 24, 13), conifer(43, 20, 12), conifer(47, 17, 11)],
    shade: [broadleaf(12, 230, 1), broadleaf(17, 130, 1)],
  }), []);
  const on = (x: number, z: number, s: number, turn: number, wideness = 1): Spot => ({ x, y: height(x, z) - 0.15, z, s, turn, wide: wideness });
  return (
    <group>
      {near.map((s, i) => <Many key={`n${i}`} geometry={shapes.near[i]} material={MAT.tree} spots={s} />)}
      {far.map((s, i) => <Many key={`f${i}`} geometry={shapes.far[i]} material={MAT.tree} spots={s} shadow={false} />)}
      {broad.map((s, i) => <Many key={`b${i}`} geometry={shapes.broad[i]} material={MAT.leaf} spots={s} />)}
      {/* The two trees the lamps hang from, and the stand behind them */}
      <Many geometry={shapes.shade[0]} material={MAT.leaf} spots={[on(-10.6, -47.5, 17, 0.6, 0.92)]} />
      <Many geometry={shapes.shade[1]} material={MAT.leaf} spots={[on(-17.5, -53, 12.5, 2.4, 0.95)]} />
      <Many geometry={shapes.hero[0]} material={MAT.tree} spots={[on(-22, -66, 25, 1, 0.95), on(38, -146, 27, 4, 1)]} />
      <Many geometry={shapes.hero[1]} material={MAT.tree} spots={[on(-28, -78, 19, 2, 1.1), on(48, -141, 21, 1, 1.2), on(33, -156, 23, 3, 1)]} />
      <Many geometry={shapes.hero[2]} material={MAT.tree} spots={[on(-17.5, -60, 12, 5, 1.25), on(1.5, -150, 15, 2, 1.2), on(55, -128, 13, 2, 1.3)]} />
    </group>
  );
}

function Foreground() {
  const parts = useMemo(() => {
    const r = rng(17), rocks: Spot[][] = [[], [], [], []], reeds: Spot[][] = [[], [], [], [], []], pebbles: Spot[] = [];
    // Wet stones: a few big ones set by hand, then many small ones around them
    const big: [number, number, number][] = [[1.5, -6.5, 0.36], [2.35, -7.6, 0.58], [0.72, -6.1, 0.2], [3.2, -8.8, 0.62], [1.7, -9.4, 0.27], [0.15, -7.3, 0.17], [2.9, -11.6, 0.42], [-3.9, -13.5, 0.5], [-5.2, -21, 0.7]];
    big.forEach(([x, z, s], i) => rocks[i % 4].push({ x, y: Math.max(-0.12, height(x, z)) + s * 0.1, z, s, turn: i * 1.9, wide: 1.25, tilt: 0.16 * ((i % 3) - 1) }));
    for (let i = 0; i < 620; i++) {
      const c = big[(r() * 5) | 0], a = r() * 6.3, d = Math.pow(r(), 0.7) * 2.6, x = i < 340 ? c[0] + Math.cos(a) * d : 0.35 + Math.pow(r(), 0.8) * 5, z = i < 340 ? c[1] + Math.sin(a) * d * 0.8 + 0.8 : -2.4 - r() * 3.6;
      const s = 0.02 + Math.pow(r(), 3) * 0.16, y = height(x, z);
      if (y > -0.14 && x > -0.25 + r() * 0.6) (s > 0.09 ? rocks[i % 4] : pebbles).push({ x, y: y + s * 0.2, z, s, turn: r() * 6, wide: 1.2, tilt: (r() - 0.5) * 0.5 });
    }
    for (let i = 0; i < 46; i++) { // stones along the library's shore
      const x = -8 + r() * 44, z = -112 - r() * 28, d = shoreDistance(x, z);
      if (Math.abs(d) < 2.4) rocks[i % 4].push({ x, y: Math.max(-0.1, height(x, z)), z, s: 0.5 + r() * 1.1, turn: r() * 6, wide: 1.2 });
    }
    // Reeds grow in clumps in the shallows, on the left only
    const clumps: [number, number, number, number][] = [[-1.7, -6.6, 0.4, 85], [-2.5, -7.9, 0.6, 110], [-1.3, -7.6, 0.24, 38], [-3.6, -9.6, 0.8, 150], [-4.6, -13, 1, 130], [-5.6, -18, 1.2, 130], [3.9, -9.5, 0.4, 46], [-0.95, -5.7, 0.16, 20], [-1.75, -4.6, 0.3, 46], [-1.15, -3.9, 0.12, 9]];
    for (const [cx, cz, w, n] of clumps) for (let i = 0; i < n; i++) {
      const a = r() * 6.3, d = Math.sqrt(-Math.log(1 - r() * 0.95)) * w * 0.62, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      reeds[i % 5].push({ x, y: Math.max(-0.5, height(x, z)) - 0.05, z, s: (0.8 + r() * 0.95) * (1 - d / (w * 4)), turn: r() * 6.3, wide: 1 });
    }
    return { rocks, reeds, pebbles };
  }, []);
  const shapes = useMemo(() => ({ rocks: [3, 5, 8, 11].map((s) => lump(s, 3, 0.36)), pebble: lump(9, 1, 0.3), reeds: [reed(0.16, true), reed(0.42, false), reed(0.27, false), reed(0.62, false), reed(0.09, true)] }), []);
  return (
    <group>
      {parts.rocks.map((s, i) => <Many key={`r${i}`} geometry={shapes.rocks[i]} material={MAT.rock} spots={s} />)}
      <Many geometry={shapes.pebble} material={MAT.rock} spots={parts.pebbles} layer={1} />
      {parts.reeds.map((s, i) => <Many key={`w${i}`} geometry={shapes.reeds[i]} material={MAT.reed} spots={s} />)}
    </group>
  );
}

function Places() {
  const s = useMemo(() => {
    const y = height(TABLE.x, TABLE.z), c = Math.cos(TABLE.turn), n = Math.sin(TABLE.turn);
    const lines = [rope([-10.2, y + 5.3, -47.3], [-2.9, y + 3.9, -47], 0.95, 6, 3), rope([-10.2, y + 4.7, -46.9], [-2.7, y + 3.9, -42.4], 1, 8, 8), rope([-10.9, y + 5, -47.2], [-14.6, y + 4.3, -41], 0.9, 4, 5)];
    const people = [[TABLE.x + c * 4.9, TABLE.z - n * 4.9 + 0.9, 0.7], [TABLE.x + c * 5.4, TABLE.z - n * 5.4 + 1.3, 3.9]];
    return { y, lines, people, lib: library(), span: bridge(43, 4), table: longTable(TABLE.length), body: figure() };
  }, []);
  const by = LIBRARY.at;
  return (
    <group>
      <group position={by} rotation={[0, LIBRARY.turn, 0]}>
        <mesh geometry={s.lib.stone} material={MAT.stone} castShadow receiveShadow />
        <mesh geometry={s.lib.roof} material={MAT.roof} castShadow receiveShadow />
        <mesh geometry={s.lib.lit} material={MAT.lit} />
        <mesh geometry={s.body} material={MAT.reed} position={[-6.6, -0.3, 11.6]} />
      </group>
      <mesh geometry={s.span} material={MAT.stone} position={[-13.5, 0, -196]} rotation={[0, 0.1, 0]} castShadow receiveShadow />
      <mesh geometry={s.table} material={MAT.wood} position={[TABLE.x, s.y, TABLE.z]} rotation={[0, TABLE.turn, 0]} castShadow receiveShadow />
      {[[-2.9, -47], [-2.7, -42.4], [-14.6, -41]].map(([x, z]) => <mesh key={z} material={MAT.wood} position={[x, height(x, z) + 1.95, z]} castShadow><cylinderGeometry args={[0.05, 0.075, 4.3, 6]} /></mesh>)}
      {s.people.map(([x, z, t], i) => <mesh key={i} geometry={s.body} material={MAT.reed} position={[x, height(x, z), z]} rotation={[0, t, 0]} castShadow />)}
      {s.lines.map((l, i) => (
        <group key={i}>
          <mesh geometry={l.cord} material={MAT.reed} />
          {l.bulbs.map((b, k) => <mesh key={k} position={b.p} scale={b.r} material={MAT.lit}><sphereGeometry args={[1, 12, 9]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

function Sky() {
  const material = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); float up = max(n.y, 0.);
      float glow = pow(max(dot(n, normalize(vec3(.16,.13,-1.))), 0.), 9.);
      float v = mix(.47, .13, pow(smoothstep(0., .8, up), .62)) + glow * .3 * (1. - up);
      gl_FragColor = vec4(vec3(v), 1.);
      #include <colorspace_fragment>
    }`,
  }), []);
  return <mesh material={material} renderOrder={-1} frustumCulled={false}><sphereGeometry args={[7000, 32, 20]} /></mesh>;
}

function Lake() {
  const water = useMemo(() => {
    const m = new Reflector(new PlaneGeometry(1400, 1400), {
      textureWidth: 1024, textureHeight: 1024, clipBias: 0.002, multisample: 2,
      shader: {
        name: "Lake", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
        vertexShader: "uniform mat4 textureMatrix; varying vec4 u; varying vec3 w; void main(){ u = textureMatrix * vec4(position,1.); w = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w,1.); }",
        fragmentShader: `uniform sampler2D tDiffuse; varying vec4 u; varying vec3 w;
          void main(){ vec3 v = cameraPosition - w; float dist = length(v); float f = pow(1. - clamp(v.y / dist, 0., 1.), 4.);
            vec2 p = u.xy / u.w; vec3 c = vec3(0.);
            float r = (sin(w.z * 2.3 + sin(w.x * .7) * 1.4) * .5 + sin(w.z * 5.1 - w.x * 1.1) * .3) * .0016;
            for (int i = 0; i < 7; i++) c += texture2D(tDiffuse, p + vec2(r, (float(i) - 3.) * .0021)).rgb;
            c = mix(vec3(.018), c / 7. * .86, .1 + .9 * f);
            gl_FragColor = vec4(mix(c, vec3(.4), 1. - exp(-dist * .00055)), 1.);
            #include <colorspace_fragment>
          }`,
      },
    });
    m.rotation.x = -Math.PI / 2;
    m.position.z = -500;
    return m;
  }, []);
  useEffect(() => () => water.dispose(), [water]);
  return <primitive object={water} />;
}

// Stand still, look around a little. Enough to feel the depth without leaving the one view.
function Eye({ onReady }: { onReady: () => void }) {
  const { gl, size, invalidate } = useThree();
  const look = useRef({ x: 0, y: 0, tx: 0, ty: 0 }), told = useRef(false);
  const still = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useEffect(() => {
    const el = gl.domElement;
    let from: [number, number] | null = null;
    const start = (e: PointerEvent) => { from = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const l = look.current, clip = (v: number) => Math.max(-1, Math.min(1, v));
      l.tx = clip(l.tx - ((e.clientX - from[0]) / size.width) * 1.6);
      l.ty = clip(l.ty + ((e.clientY - from[1]) / size.height) * 1.6);
      from = [e.clientX, e.clientY];
      invalidate();
    };
    const end = () => (from = null);
    const key = (e: KeyboardEvent) => {
      const d = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.25], ArrowDown: [0, -0.25] }[e.key];
      if (!d) return;
      look.current.tx = Math.max(-1, Math.min(1, look.current.tx + d[0]));
      look.current.ty = Math.max(-1, Math.min(1, look.current.ty + d[1]));
      invalidate();
    };
    el.addEventListener("pointerdown", start); el.addEventListener("pointermove", move); el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); addEventListener("keydown", key);
    return () => { el.removeEventListener("pointerdown", start); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", end); el.removeEventListener("pointercancel", end); removeEventListener("keydown", key); };
  }, [gl, size, invalidate]);
  useFrame((state) => {
    const l = look.current, cam = state.camera as PerspectiveCamera, tall = size.width < size.height;
    l.x += (l.tx - l.x) * (still ? 1 : 0.12); l.y += (l.ty - l.y) * (still ? 1 : 0.12);
    const fov = tall ? 56 : 42;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.set(l.x * 1.1, 1.55 + l.y * 0.22, 0.2);
    cam.rotation.set((tall ? 0.098 : 0.112) + l.y * 0.05, (tall ? 0.012 : 0.05) - l.x * 0.11, 0, "YXZ");
    if (Math.abs(l.tx - l.x) + Math.abs(l.ty - l.y) > 0.002) invalidate();
    if (!told.current) {
      told.current = true;
      cam.layers.enable(1);
      state.gl.shadowMap.autoUpdate = false; // nothing moves, so shadows are drawn once
      state.gl.shadowMap.needsUpdate = true;
      onReady();
    }
  });
  return null;
}

function Light() {
  const ref = useRef<DirectionalLight>(null);
  useLayoutEffect(() => {
    const l = ref.current!;
    l.target.position.set(4, 0, -92);
    l.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <hemisphereLight args={["#ffffff", "#3c3c3c", 1.15]} />
      <directionalLight ref={ref} position={[-124, 78, -40]} intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.12}
        shadow-camera-left={-105} shadow-camera-right={105} shadow-camera-top={80} shadow-camera-bottom={-60} shadow-camera-near={10} shadow-camera-far={330} />
    </>
  );
}

function Land({ wide }: { wide: number }) {
  const g = useMemo(() => landGeometry(wide + 0.12, wide > 0.6 ? 440 : 260, 400), [wide]);
  useEffect(() => () => g.dispose(), [g]);
  return <mesh geometry={g} material={MAT.land} receiveShadow castShadow frustumCulled={false} />;
}

function Scene({ onReady }: { onReady: () => void }) {
  const size = useThree((s) => s.size), tall = size.width < size.height;
  // Only what the view can ever show is made: a narrow slice on a phone, a wide one on a laptop
  const wide = tall ? 0.46 : 0.86;
  return (
    <>
      <fogExp2 attach="fog" args={[HAZE, 0.00033]} />
      <Light /><Sky /><Land wide={wide} /><Forest wide={wide} /><Foreground /><Places /><Lake /><Eye onReady={onReady} />
    </>
  );
}

export default function Valley({ onReady = () => {} }: { onReady?: () => void }) {
  return (
    <Canvas frameloop="demand" shadows="percentage" dpr={[1, 2]} camera={{ near: 0.25, far: 9000, fov: 56, position: [0, 1.55, 0] }} gl={{ antialias: true, toneMapping: NoToneMapping }} style={{ touchAction: "none" }} aria-hidden>
      <Scene onReady={onReady} />
    </Canvas>
  );
}
