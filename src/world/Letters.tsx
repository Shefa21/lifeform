// In Wrapped, the pieces of a place leave it for a moment to form a few large words in the air, such as "14 hours", and then fly back.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type Material, type PerspectiveCamera } from "three";
import { linesOf } from "./journey";
import { aloft } from "./lit";
import { tintOf } from "./objects";
import { pieceShapes } from "./places";
import { PLAN, type Part } from "./plan";
import { rng } from "./terrain";
import { sizeOf, type Entry, type PlaceId } from "./town";
import type { Travel } from "./travel";

export type Words = { text: string; place: PlaceId; pieces: Entry[]; /** Turned off to let them fly back. */ up: boolean };

/** Seconds: how long one takes to get there, and how long after the first one the last one leaves. */
const OUT = 1.5, SPREAD = 1.1, BACK = 0.6;
const ROWS = 14, MOST = 1500, AWAY = 3.2;

/** The words as points on a grid: x to the right, y up, in steps, around the middle. */
export function dotsOf(text: string, font: string): { dots: [number, number][]; wide: number; high: number } {
  const lines = linesOf(text), cap = 110, step = cap / ROWS, c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true })!;
  const set = () => { x.font = `800 ${Math.round(cap * 1.4)}px ${font}`; x.fillStyle = "#fff"; x.textBaseline = "alphabetic"; }, gap = step * 1.1;
  set();
  // A capital's real height in this font, so that a row is a row in every font
  const real = cap / (x.measureText("H").actualBoundingBoxAscent || cap), wides = lines.map((l) => [...l].reduce((n, ch) => n + x.measureText(ch).width * real + gap, 0));
  const lead = cap * 1.5, w = Math.ceil(Math.max(...wides)), h = Math.ceil(lead * lines.length + cap * 0.3);
  c.width = w; c.height = h; set(); x.scale(real, real);
  lines.forEach((l, i) => { let at = (w - wides[i]) / 2; for (const ch of l) { x.fillText(ch, at / real, (cap * 1.1 + i * lead) / real); at += x.measureText(ch).width * real + gap; } });
  const px = x.getImageData(0, 0, w, h).data, dots: [number, number][] = [];
  for (let j = 0; (j + 1) * step <= h; j++) for (let i = 0; (i + 1) * step <= w; i++) {
    let on = 0;
    for (const a of [0.2, 0.5, 0.8]) for (const b of [0.2, 0.5, 0.8]) on += px[(Math.floor((j + b) * step) * w + Math.floor((i + a) * step)) * 4 + 3] / 255 / 9;
    if (on > 0.48) dots.push([i + 0.5 - w / step / 2, h / step / 2 - j - 0.5]);
  }
  return { dots, wide: w / step, high: h / step };
}

/** How a shape is turned and scaled to become one stroke of a letter: its flat side towards you. */
function facing(size: Vector3, step: number) {
  const d = size.toArray(), thin = d.indexOf(Math.min(...d)), most = Math.max(...d), k = (step * 1.1) / most;
  const s = d.map((v, i) => Math.max(1e-4, i === thin ? Math.min(v * k, step * 0.5) : Math.max(v * k, step * 0.84)) / Math.max(v, 1e-5));
  const turn = new Quaternion().setFromEuler(thin === 0 ? new Euler(0, Math.PI / 2, 0) : thin === 1 ? new Euler(Math.PI / 2, 0, 0) : new Euler());
  return { scale: new Vector3(...s), turn };
}

type Mark = { from: Vector3; fromTurn: Quaternion; fromSize: Vector3; to: Vector3; toTurn: Quaternion; toSize: Vector3; bend: Vector3; wait: number };

export function Letters({ words, travel, material, font }: { words: Words; travel: Travel; material: Material; font: string }) {
  const { text, place, pieces, up } = words, { scene } = useThree(), shapes = useMemo(() => pieceShapes(), []);
  const made = useRef<{ mesh: InstancedMesh; marks: Mark[] } | null>(null), t = useRef(0);
  useEffect(() => () => { aloft.value = false; if (made.current) { made.current.mesh.removeFromParent(); made.current.mesh.dispose(); } made.current = null; t.current = 0; }, [text, place, pieces, material]);

  useFrame((state, dt) => {
    const time = Math.min(dt, 0.1);
    if (!made.current) {
      if (!up || !travel.settled || travel.s !== travel.target || travel.place !== place) return; // standing quite still, as the words hang close by
      const cam = state.camera as PerspectiveCamera, tan = Math.tan((cam.fov * Math.PI) / 360) * AWAY, { dots, wide, high } = dotsOf(text, font);
      if (!dots.length) return;
      const every = Math.max(1, dots.length / MOST), list = Array.from({ length: Math.floor(dots.length / every) }, (_, i) => dots[Math.floor(i * every)]);
      const step = Math.min((tan * cam.aspect * 1.8) / wide, (tan * 0.95) / high), r = rng(text.length * 31 + pieces.length);
      const right = new Vector3(1, 0, 0).applyQuaternion(cam.quaternion), top = new Vector3(0, 1, 0).applyQuaternion(cam.quaternion), ahead = new Vector3(0, 0, -1).applyQuaternion(cam.quaternion), middle = cam.position.clone().add(new Vector3(0, tan * 0.3, -AWAY).applyQuaternion(cam.quaternion));
      const parts = pieces.map((e): Part => { const p = PLAN[place].spot(e.piece!, sizeOf(e.minutes)).parts[0]; return p.shape === "plant" || p.shape === "sapling" ? { shape: "lamp", p: p.p, s: [0.06, 0.06, 0.06] } : p; });
      const shape = parts[0].shape, geometry = shapes[shape];
      geometry.computeBoundingBox();
      const natural = geometry.boundingBox!.getSize(new Vector3()), mesh = new InstancedMesh(geometry, material, list.length), tint = new Color();
      const marks = list.map(([x, y], i): Mark => {
        // Everyone in turn. With more strokes than pieces, some of them bring a copy
        const n = i % pieces.length, p = parts[n], f = facing(natural.clone().multiply(new Vector3(...p.s)), step), tone = tintOf(pieces[n].piece!);
        mesh.setColorAt(i, tint.setRGB(tone, tone, tone));
        return {
          from: new Vector3(...p.p), fromTurn: new Quaternion().setFromEuler(new Euler(p.tilt ?? 0, p.turn ?? 0, p.roll ?? 0, "YXZ")), fromSize: new Vector3(...p.s),
          to: middle.clone().addScaledVector(right, x * step).addScaledVector(top, y * step).addScaledVector(ahead, (r() - 0.5) * step * 0.5), toTurn: cam.quaternion.clone().multiply(new Quaternion().setFromEuler(new Euler((r() - 0.5) * 0.14, (r() - 0.5) * 0.2, (r() - 0.5) * 0.06))).multiply(f.turn), toSize: f.scale.multiply(new Vector3(...p.s)),
          bend: right.clone().multiplyScalar((r() - 0.5) * 1.6).addScaledVector(top, 0.25 + r() * 0.8), wait: r(),
        };
      });
      mesh.frustumCulled = false;
      scene.add(mesh);
      made.current = { mesh, marks }; t.current = 0; aloft.value = true;
    }
    // Forwards while they are wanted, and the same way back, a little faster
    const whole = OUT + SPREAD, was = t.current;
    t.current = up ? Math.min(whole, was + time) : Math.max(0, was - (time * whole) / (BACK + 0.3));
    const { mesh, marks } = made.current, m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), now = state.clock.elapsedTime;
    mesh.visible = aloft.value = t.current > 0;
    marks.forEach((k, i) => {
      const a = Math.max(0, Math.min(1, (t.current - k.wait * SPREAD) / OUT)), e = a < 0.5 ? 4 * a * a * a : 1 - (-2 * a + 2) ** 3 / 2, over = Math.sin(Math.PI * e);
      p.lerpVectors(k.from, k.to, e).addScaledVector(k.bend, over);
      if (a === 1) p.y += Math.sin(now * 0.9 + k.to.x * 2) * 0.004;
      q.slerpQuaternions(k.fromTurn, k.toTurn, e); s.lerpVectors(k.fromSize, k.toSize, e);
      mesh.setMatrixAt(i, m.compose(p, q, s));
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return null;
}
