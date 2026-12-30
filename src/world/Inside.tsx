// The library's reading hall from within. Loaded only on the way in. Every book is one entry.
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef } from "react";
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, type Group, type InstancedMesh, LatheGeometry, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, type Texture, TorusGeometry, Vector2, Vector3 } from "three";
import { bookCloth, DESK, floorBoards, furniture, hand, HANGING, indoor, roofWood, stoneWall } from "./indoors";
import { shining } from "./built";
import { aloft } from "./lit";
import { clothOf } from "./objects";
import { bookAt, LIBRARY, PLAN, SHELF, toLocal } from "./plan";
import { hallLining, Kit } from "./shapes";
import { paper } from "./surfaces";
import { sizeOf, type Entry } from "./town";
import type { Travel } from "./travel";

export const CLOTH = ["#5a1f1c", "#23402f", "#1f2f4d", "#6b4a22", "#4a3324", "#7a5a2c", "#2b4c50", "#472338", "#8a6f45", "#2c2f35", "#70341f", "#4c5230"];
const PER = SHELF.rows * SHELF.across;
const cloth = (piece: number) => new Color(CLOTH[clothOf(piece)]).multiplyScalar(0.85 + ((piece * 0.618) % 1) * 0.4);

/** `begun`: only the first bookcase, while the hall is still being built. */
function room(begun: boolean) {
  const wood = new Kit(), glow = new Kit(), brass = new Kit(), tall = SHELF.rows * SHELF.rise + 0.55, len = SHELF.across * SHELF.gap + 0.14;
  for (let c = 0; c < (begun ? 1 : SHELF.cases); c++) {
    const { caseX: x, side } = bookAt(c * PER), z = side * (1.93 + len / 2);
    wood.mark = 0;
    wood.box(0.04, tall, len, [x, 0.5 + tall / 2, z]);
    for (const e of [0, len]) wood.box(0.84, tall, 0.06, [x, 0.5 + tall / 2, side * (1.93 + e)]);
    wood.mark = 1;
    for (let r = 0; r <= SHELF.rows; r++) wood.box(0.8, 0.032, len, [x, SHELF.base - 0.017 + r * SHELF.rise, z]);
    // Plinth and a stepped cornice
    wood.box(0.92, 0.3, len + 0.12, [x, 0.65, z]).box(0.94, 0.1, len + 0.14, [x, 0.5 + tall, z]).box(1.04, 0.07, len + 0.24, [x, 0.58 + tall, z]);
  }
  if (begun) return { wood: wood.done() };
  DESK.forEach(([x, , z], i) => {
    wood.mark = 0;
    wood.box(2.3, 0.06, 1.05, [x, 1.26, 0]).box(2.1, 0.1, 0.05, [x, 1.17, 0.42]).box(2.1, 0.1, 0.05, [x, 1.17, -0.42]);
    for (const a of [-1, 1]) for (const b of [-0.42, 0.42]) wood.add(new CylinderGeometry(0.045, 0.03, 0.74, 10), [x + a, 0.87, b]);
    for (const [dx, s] of [[-0.55, 1], [0.6, -1]] as const) { // chairs, not quite pushed in
      const cx = x + dx, cz = s * (0.82 + i * 0.04);
      wood.box(0.44, 0.045, 0.42, [cx, 0.96, cz]);
      for (const a of [-0.19, 0.19]) { wood.box(0.04, 0.46, 0.04, [cx + a, 0.73, cz - s * 0.18]).box(0.04, 1.02, 0.04, [cx + a, 1.01, cz + s * 0.19]); }
      wood.box(0.4, 0.09, 0.025, [cx, 1.45, cz + s * 0.19]).box(0.4, 0.06, 0.025, [cx, 1.24, cz + s * 0.19]);
    }
    const lz = z;
    brass.add(new CylinderGeometry(0.075, 0.09, 0.025, 20), [x, 1.302, lz]).add(new CylinderGeometry(0.011, 0.011, 0.36, 8), [x, 1.48, lz]);
    glow.add(new CylinderGeometry(0.075, 0.15, 0.17, 24, 1, true), [x, 1.72, lz]);
  });
  for (const [x, y, z] of HANGING) {
    brass.box(0.015, 9.6, 0.015, [x, y + 5, z]).add(new TorusGeometry(0.52, 0.018, 8, 40), [x, y - 0.02, z], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, px = x + Math.cos(a) * 0.52, pz = z + Math.sin(a) * 0.52;
      brass.add(new CylinderGeometry(0.035, 0.02, 0.05, 10), [px, y + 0.01, pz]);
      glow.add(new SphereGeometry(0.06, 12, 9), [px, y + 0.1, pz], [0, 0, 0], [1, 1.35, 1]);
    }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; brass.box(0.008, 0.95, 0.008, [x + Math.cos(a) * 0.26, y + 0.42, z + Math.sin(a) * 0.26], [Math.sin(a) * -0.55, 0, Math.cos(a) * 0.55]); }
  }
  // A ladder leaning on the first case, and an inkwell
  wood.mark = 0;
  for (const s of [-0.2, 0.2]) wood.box(0.05, 3.5, 0.035, [0 - 0.86, 2.15, -3.5 + s], [0, 0, -0.17]);
  wood.mark = 1;
  for (let i = 0; i < 9; i++) wood.box(0.06, 0.025, 0.4, [-1.13 + i * 0.06, 0.85 + i * 0.35, -3.5]);
  brass.add(new LatheGeometry([[0, 0], [0.035, 0], [0.04, 0.03], [0.018, 0.05], [0.02, 0.06]].map((p) => new Vector2(p[0], p[1])), 16), [-6.7, 1.29, -0.2]);
  // Open books on the desks: two leaves with a soft curve
  const leaf = new Kit();
  DESK.forEach(([x], i) => { for (const s of [-1, 1]) { const g = new BoxGeometry(0.16, 0.014, 0.24, 8, 1, 1), p = g.attributes.position; for (let v = 0; v < p.count; v++) { const t = (p.getX(v) / 0.16 + 0.5) * Math.PI; p.setY(v, p.getY(v) + Math.sin(t) * 0.014); } g.computeVertexNormals(); leaf.add(g, [x + 0.52 + s * 0.082, 1.3, -0.16 + i * 0.1], [0, 0.12, 0]); } });
  return { wood: wood.done(), glow: glow.done(), brass: brass.done(), leaf: leaf.done() };
}

const local = (e: Entry) => { const part = PLAN.library.spot(e.piece!, sizeOf(e.minutes)).parts[0]; return { p: new Vector3(...toLocal(LIBRARY.at, LIBRARY.turn, part.p)), s: new Vector3(...part.s), turn: part.turn! - LIBRARY.turn }; };

function Books({ books, chosen, lit = false }: { books: Entry[]; chosen: string | null; lit?: boolean }) {
  const ref = useRef<InstancedMesh>(null), room = Math.max(64, Math.ceil(books.length / 128) * 128), box = useMemo(() => new BoxGeometry(1, 1, 1), []), mat = useMemo(() => bookCloth(lit ? shining : undefined), [lit]);
  useLayoutEffect(() => {
    const mesh = ref.current!, m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0);
    books.forEach((e, i) => {
      const b = local(e);
      // The book in your hands has left its gap on the shelf
      mesh.setMatrixAt(i, m.compose(b.p, q.setFromAxisAngle(up, b.turn), e.id === chosen ? b.s.set(0, 0, 0) : b.s));
      mesh.setColorAt(i, cloth(e.piece!));
    });
    mesh.count = books.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [books, chosen, room]);
  return <instancedMesh key={room} ref={ref} args={[box, mat, room]} />;
}

/** Breaks a sentence into lines. Splits between words, and inside a word only between whole letters, so Bangla stays correct. */
function linesOf(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []; let line = "";
  const letters = (w: string) => (typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(w)].map((s) => s.segment) : [w]);
  for (const word of text.trim().split(/\s+/)) {
    if (ctx.measureText(line ? `${line} ${word}` : word).width <= width) { line = line ? `${line} ${word}` : word; continue; }
    if (line) lines.push(line);
    line = "";
    for (const l of ctx.measureText(word).width > width ? letters(word) : [word]) { if (line && ctx.measureText(line + l).width > width) { lines.push(line); line = ""; } line += l; }
  }
  return line ? [...lines, line] : lines;
}

const light = (eye: Vector3, strength: number) => { hand.uEye.value.copy(eye); hand.uHand.value = strength; };

function cover(text: string, colour: Color, ratio: number) {
  const c = document.createElement("canvas"), W = (c.width = 640), H = (c.height = Math.round(640 / ratio)), x = c.getContext("2d")!;
  x.fillStyle = `#${colour.getHexString()}`; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) { x.fillStyle = i % 2 ? "rgba(255,240,215,.035)" : "rgba(0,0,0,.06)"; x.fillRect((i * 7919) % W, (i * 104729) % H, 3 + (i % 5), 1); } // woven cloth
  const edge = x.createLinearGradient(0, 0, 90, 0); edge.addColorStop(0, "rgba(0,0,0,.35)"); edge.addColorStop(0.55, "rgba(0,0,0,.05)"); edge.addColorStop(0.72, "rgba(0,0,0,.3)"); edge.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = edge; x.fillRect(0, 0, 90, H);
  const gilt = "#d9b26a"; x.strokeStyle = gilt; x.lineWidth = 4; x.strokeRect(100, 40, W - 140, H - 80); x.lineWidth = 1.5; x.strokeRect(112, 52, W - 164, H - 104);
  const family = getComputedStyle(document.body).fontFamily || "serif", wide = W - 230, room = H - 190;
  let size = 60, lines: string[] = [];
  for (; size > 20; size -= 3) { x.font = `600 ${size}px ${family}`; lines = linesOf(x, text, wide); if (lines.length * size * 1.42 <= room && (size < 34 || text.split(/\s+/).every((w) => x.measureText(w).width <= wide))) break; } // smaller words before broken words
  x.fillStyle = gilt; x.textAlign = "center"; x.textBaseline = "middle";
  const step = size * 1.42, top = H / 2 - ((lines.length - 1) * step) / 2;
  lines.forEach((l, i) => x.fillText(l, (W + 60) / 2, top + i * step));
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** The chosen book leaves its shelf, comes to you and turns its cover, which carries the sentence. */
function InHand({ entry, travel }: { entry: Entry; travel: Travel }) {
  const group = useRef<Group>(null), out = useRef(0);
  const made = useMemo(() => {
    const b = local(entry), colour = cloth(entry.piece!), pages = new Kit(), boards = new Kit(), [w, h, d] = b.s.toArray();
    pages.box(w - 0.008, h - 0.01, d - 0.008, [0.001, 0, 0]);
    for (const s of [1, -1]) boards.box(w, h, 0.004, [0, 0, s * (d / 2 - 0.002)]);
    boards.box(0.005, h, d, [-w / 2 + 0.002, 0, 0]);
    // The canvas is lit like the cloth around it
    const picture = cover(entry.text, colour, w / h);
    return { ...b, w, h, d, picture, pages: pages.done(), boards: boards.done(), front: new PlaneGeometry(w, h),
      cloth: indoor("col = uCol;", { uCol: { value: new Vector3(colour.r, colour.g, colour.b) } }), paper: indoor("col = vec3(.62, .52, .38) * (.75 + .25 * step(.5, fract(vL.z * 420.)));"), ink: new MeshBasicMaterial({ map: picture, color: new Color(0.62, 0.5, 0.38) }) };
  }, [entry]);
  useEffect(() => () => { made.picture.dispose(); [made.pages, made.boards, made.front, made.cloth, made.paper, made.ink].forEach((x) => x.dispose()); }, [made]);
  useFrame(({ camera, size }, dt) => {
    const g = group.current; if (!g) return;
    camera.updateMatrixWorld();
    // A new book starts in your hands and goes to its gap. Any other comes from its gap to your hands
    const fresh = travel.arriving?.id === entry.id, want = travel.stop === "piece" && travel.shelved !== entry.id ? 1 : 0, near = Math.max(0, Math.min(1, (travel.s - 2.55) / 0.4));
    out.current = travel.still ? want : fresh ? 1 : out.current + (want * near - out.current) * Math.min(1, dt * (travel.shelved === entry.id ? 3 : 5));
    const t = out.current, ease = t * t * (3 - 2 * t), parent = g.parent!;
    // In front of the eye, a little above the middle where the words on the screen leave room
    const tall = size.height > size.width, at = new Vector3(0, (tall ? 0.07 : 0.06) - (fresh ? 0.75 * (1 - near) ** 2 : 0), -(tall ? 0.72 : 0.8)).applyMatrix4(camera.matrixWorld);
    parent.worldToLocal(at);
    light(parent.worldToLocal(camera.position.clone()), t);
    const away = new Vector3(Math.cos(made.turn), 0, -Math.sin(made.turn)).multiplyScalar(-0.24 * Math.min(1, t * 2.5)); // first straight out of the row
    g.position.copy(made.p).add(away).lerp(at, ease * ease);
    const hold = parent.getWorldQuaternion(new Quaternion()).invert().multiply(camera.getWorldQuaternion(new Quaternion())).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.24)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.05));
    g.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), made.turn).slerp(hold, ease);
  }, 0.5);
  return (
    <group ref={group}>
      <mesh geometry={made.pages} material={made.paper} /><mesh geometry={made.boards} material={made.cloth} />
      <mesh geometry={made.front} material={made.ink} position={[0, 0, made.d / 2 + 0.0006]} />
    </group>
  );
}

export default function Inside({ travel, books, wall, begun, lit }: { travel: Travel; books: Entry[]; wall: Texture; begun: boolean; /** The entries that are lit up. */ lit?: Set<string> }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => travel.watch(redraw), [travel]);
  const made = useMemo(() => ({ ...room(begun), lining: begun ? null : hallLining(), floor: begun ? null : new PlaneGeometry(23.2, 9.7).rotateX(-Math.PI / 2) }), [begun]);
  const mats = useMemo(() => ({ wall: stoneWall(wall), roof: roofWood(), wood: furniture(), floor: floorBoards(), glow: paper(), leaf: indoor("col = vec3(.66, .57, .42) * (1. - .35 * step(.5, fract(vP.z * 55.)) * step(.35, uvn(vP.xz)));".replace("uvn(vP.xz)", "n2(vP.xz * 3.)")), brass: indoor("col = vec3(.3, .17, .06); gloss = .9; hard = 22.;") }), [wall]);
  useEffect(() => () => { [made.wood, made.glow, made.brass, made.leaf, made.lining?.walls, made.lining?.wood, made.floor].forEach((g) => g?.dispose()); }, [made]);
  const shine = useRef<Group>(null);
  useFrame(() => { if (shine.current) shine.current.visible = !aloft.value; });
  const [dark, bright] = useMemo(() => [books.filter((e) => !lit?.has(e.id)), books.filter((e) => lit?.has(e.id))], [books, lit]);
  const chosen = travel.place === "library" && travel.entry && travel.entry.piece !== null ? travel.entry : null;
  return (
    <group>
      {made.lining && <><mesh geometry={made.lining.walls} material={mats.wall} /><mesh geometry={made.lining.wood} material={mats.roof} /></>}
      {made.floor && <mesh geometry={made.floor} material={mats.floor} position={[0, 0.51, 0]} />}
      <mesh geometry={made.wood} material={mats.wood} />
      {made.glow && <><mesh geometry={made.brass} material={mats.brass} /><mesh geometry={made.leaf} material={mats.leaf} /><mesh geometry={made.glow} material={mats.glow} /></>}
      <Books books={dark} chosen={chosen?.id ?? null} />
      <group ref={shine}>{bright.length > 0 && <Books books={bright} chosen={chosen?.id ?? null} lit />}</group>
      {chosen && <InHand key={chosen.id} entry={chosen} travel={travel} />}
    </group>
  );
}
