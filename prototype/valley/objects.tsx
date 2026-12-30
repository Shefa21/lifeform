// The photographer's table: every object an entry can become, with the World's own shapes and materials,
// on nothing. `await photograph()` keeps them all in public/today.
import { advance, Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ACESFilmicToneMapping, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, PerspectiveCamera, Vector3 } from "three";
import { air, key } from "../../src/world/air";
import { setHour } from "../../src/world/light";
import { built } from "../../src/world/built";
import { Growing, Pieces } from "../../src/world/Buildings";
import { CLOTH } from "../../src/world/Inside";
import { bookCloth, hand } from "../../src/world/indoors";
import { tintFor, VARIANTS, type Picture } from "../../src/world/objects";
import { pieceShapes } from "../../src/world/places";
import type { Part, V3 } from "../../src/world/plan";
import { load, shape } from "../../src/world/Valley";

type Set = { parts: Part[]; /** Where you stand: to the side, up, in front. */ from: V3; look: V3; high: number };
const one = (shape: Part["shape"], s: V3, p: V3 = [0, 0, 0], turn = 0, tilt = 0): Part => ({ shape, s, p, turn, tilt });
const SETS: Record<Picture, Set> = {
  cloth: { parts: [one("book", [0.2, 0.28, 0.055])], from: [-1, 0.42, 0.95], look: [0, 0, 0], high: 0.34 },
  book: { parts: [one("book", [0.2, 0.28, 0.055])], from: [-1, 0.42, 0.95], look: [0, 0, 0], high: 0.34 },
  stone: { parts: [one("block", [1.42, 0.87, 1.1])], from: [0.75, 0.5, 1], look: [0, 0, 0], high: 1.75 },
  block: { parts: [one("block", [1.36, 0.5, 0.75])], from: [0.75, 0.5, 1], look: [0, 0, 0], high: 1.6 },
  plank: { parts: [one("plank", [0.95, 0.07, 0.2], [0, 0, -0.12], 0.32), one("plank", [0.95, 0.07, 0.2], [0.02, 0, 0.13], 0.36), one("plank", [0.9, 0.07, 0.2], [0, 0.075, 0], 0.62)], from: [0.15, 0.75, 1], look: [0, 0.02, 0], high: 1.1 },
  chair: { parts: [one("chair", [1, 1, 1], [0, 0, 0], 2.5)], from: [0.1, 0.35, 1], look: [0, 0.5, 0], high: 1.22 },
  window: { parts: [one("pane", [0.9, 1.3, 0.06])], from: [0.4, 0.05, 1], look: [0, 0, 0], high: 1.42 },
  candle: { parts: [one("candle", [0.06, 0.24, 0.06], [0, 0.12, 0])], from: [0.2, 0.25, 1], look: [0, 0.17, 0], high: 0.42 },
  path: { parts: [one("slab", [0.95, 0.12, 0.62], [-0.2, 0.02, 0.72], 0.1), one("slab", [0.9, 0.12, 0.62], [-0.04, 0.02, 0.02], 0.02), one("slab", [0.88, 0.12, 0.6], [0.2, 0.02, -0.68], -0.12), one("post", [0.12, 0.7, 0.12], [0.62, 0.3, 0.2], 0.3)], from: [0.5, 0.62, 1], look: [0, 0.1, 0.06], high: 2.05 },
  step: { parts: [one("slab", [1.5, 0.34, 0.6])], from: [0.6, 0.5, 1], look: [0, 0, 0], high: 1.6 },
  poster: { parts: [one("poster", [0.49, 0.7, 0.025])], from: [0.35, 0.05, 1], look: [0, 0, 0], high: 0.76 },
  plant: { parts: [one("plant", [0.42, 0.68, 0.42])], from: [0.2, 0.4, 1], look: [0, 0.3, 0], high: 0.84 },
  lantern: { parts: [one("lantern", [0.4, 0.5, 0.4], [0, 0, 0], 0.3)], from: [0.1, 0.3, 1], look: [0, 0, 0], high: 0.62 },
  sapling: { parts: [one("sapling", [3, 3, 3])], from: [0.2, 0.08, 1], look: [0, 1.55, 0], high: 3.4 },
  boat: { parts: [one("boat", [3, 3, 3], [0, 0, 0], 0.5)], from: [0.1, 0.55, 1], look: [0, 0.2, 0], high: 2.9 },
};

/** The library's cloth, taken off its dim shelf and finished for the screen, which the World does afterwards. */
function clothByDay() {
  const m = bookCloth();
  m.fragmentShader = m.fragmentShader.replace("lampsAt(p, n) * shade;", "(vec3(.75, .72, .7) + vec3(1.5, 1.4, 1.25) * max(dot(n, normalize(vec3(-.45, .7, .6))), 0.));").replace("gl_FragColor = vec4(c, 1.);", "gl_FragColor = vec4(pow(c / (c * .55 + 1.), vec3(1. / 2.2)) * .9, 1.);");
  return m;
}

function Studio({ kit, shapes, show }: { kit: Awaited<ReturnType<typeof load>>; shapes: Awaited<ReturnType<typeof shape>>; show: [Picture, number] }) {
  const [name, i] = show, set = SETS[name], shapesOf = useMemo(() => pieceShapes(), []);
  const { piece, cloth } = useMemo(() => ({ piece: built(kit.pictures), cloth: clothByDay() }), [kit]);
  const make = shapes.forest, tint = name === "plant" || name === "sapling" ? 0.82 + ((i + 0.5) / VARIANTS[name]) * 0.36 : name === "chair" || name === "boat" ? tintFor([0.1, 0.29, 0.48, 0.66, 0.87][i] + 1, 5) : tintFor(i, VARIANTS[name]);
  useFrame((s) => {
    const camera = s.camera as PerspectiveCamera, far = set.high * 6, eye = new Vector3(...set.from).normalize().multiplyScalar(far).add(new Vector3(...set.look));
    camera.position.copy(eye); camera.fov = (Math.atan(set.high / 2 / far) * 360) / Math.PI; camera.aspect = 1; camera.near = 0.05; camera.lookAt(...set.look); camera.updateProjectionMatrix();
    air.uFine.value = 0.0001; hand.uEye.value.copy(eye); hand.uOpen.value = 1; s.gl.setClearColor(0, 0);
  });
  const book = useMemo(() => {
    if (name !== "cloth") return null;
    const m = new InstancedMesh(shapesOf.book, cloth, 1), c = new Color(CLOTH[i]).multiplyScalar(1.05), [w, h, d] = set.parts[0].s;
    m.setMatrixAt(0, new Matrix4().makeScale(w, h, d)); m.instanceColor = new InstancedBufferAttribute(new Float32Array([c.r, c.g, c.b]), 3); return m;
  }, [name, i, cloth, shapesOf, set]);
  if (book) return <primitive object={book} />;
  return <group>{set.parts.map((part, n) => { const parts = [{ part, tint }]; return part.shape === "plant" ? <Growing key={n} parts={parts} kinds={make.crops.map((geometry) => [{ geometry, material: make.crop }])} /> : part.shape === "sapling" ? <Growing key={n} parts={parts} kinds={make.young.map((t) => [{ geometry: t.leaf, material: make.leaves }, { geometry: t.wood, material: make.wood }])} /> : <Pieces key={name + n} parts={parts} geometry={shapesOf[part.shape]} material={piece} />; })}</group>;
}
function Room({ show }: { show: [Picture, number] }) {
  const gl = useThree((s) => s.gl), [all, setAll] = useState<{ kit: Awaited<ReturnType<typeof load>>; shapes: Awaited<ReturnType<typeof shape>> }>();
  useEffect(() => { load("/world/").then(async (kit) => { const shapes = await shape(kit, gl); setHour("day"); setAll({ kit, shapes }); document.documentElement.dataset.ready = "1"; }); }, [gl]);
  return all ? <><directionalLight position={[-2.2, 3.4, 3]} color={key.col.value} intensity={Math.PI} /><Studio {...all} show={show} /></> : null;
}
function Page() {
  const [show, setShow] = useState<[Picture, number]>(["book", 0]);
  useEffect(() => { Object.assign(window, { setShow }); }, []);
  return <Canvas dpr={1} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true, toneMapping: ACESFilmicToneMapping }} camera={{ far: 100 }}><Room show={show} /></Canvas>;
}
createRoot(document.getElementById("root")!).render(<Page />);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
Object.assign(window, {
  /** Photographs everything, or only what is named. Cuts away the empty edges, stands it on the lower edge and keeps it as a square */
  async photograph(only?: Picture[], keep = true) {
    const canvas = document.querySelector("canvas")!, set = (window as unknown as { setShow: (s: [Picture, number]) => void }).setShow, sheet = document.createElement("div"); let bytes = 0;
    for (let i = 0; i < 300 && !document.documentElement.dataset.ready; i++) { await wait(50); advance(performance.now()); }
    for (const name of only ?? (Object.keys(VARIANTS) as Picture[])) for (let i = 0; i < VARIANTS[name]; i++) {
      set([name, i]);
      for (let k = 0; k < 3; k++) { await wait(16); advance(performance.now()); }
      const full = document.createElement("canvas"), x = full.getContext("2d", { willReadFrequently: true })!; full.width = canvas.width; full.height = canvas.height; x.drawImage(canvas, 0, 0);
      const d = x.getImageData(0, 0, full.width, full.height).data; let l = full.width, r = 0, t = full.height, b = 0;
      for (let y = 0; y < full.height; y++) for (let q = 0; q < full.width; q++) if (d[(y * full.width + q) * 4 + 3] > 12) { l = Math.min(l, q); r = Math.max(r, q + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
      const size = 224, k = size / Math.max(r - l, b - t), out = document.createElement("canvas"), o = out.getContext("2d")!; out.width = out.height = size; o.imageSmoothingQuality = "high"; o.filter = ["plant", "sapling"].includes(name) ? "brightness(1.55) saturate(.9)" : name === "book" ? "brightness(1.25)" : "brightness(1.08)";
      o.drawImage(full, l, t, r - l, b - t, (size - (r - l) * k) / 2, size - (b - t) * k, (r - l) * k, (b - t) * k);
      const file = await new Promise<Blob>((done) => out.toBlob((f) => done(f!), "image/webp", 0.86)); bytes += file.size;
      if (keep) await fetch(`/keep/${name}-${i}.webp`, { method: "POST", body: file });
      const shown = new Image(); shown.src = URL.createObjectURL(file); shown.style.cssText = "width:112px;height:112px;margin:6px"; sheet.append(shown);
    }
    sheet.style.cssText = "position:fixed;inset:0;background:#131b25;z-index:9;display:flex;flex-wrap:wrap;align-content:flex-start"; document.body.append(sheet);
    return `${sheet.children.length} pictures, ${Math.round(bytes / 1024)} KB`;
  },
});
