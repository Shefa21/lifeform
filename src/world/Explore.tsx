// Hands and camera: drag to look, scroll or pinch to travel, tap or click to enter, Esc to go back.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Vector3, type PerspectiveCamera } from "three";
import { air } from "./air";
import { toward, type Lit } from "./lit";
import { groveOf } from "./nature";
import { PLAN } from "./plan";
import { PLACE_IDS, sizeOf, type Entry, type Town } from "./town";
import type { Aim, Travel } from "./travel";

const v = new Vector3(), HOME_TALL = { yaw: 0.012, pitch: 0.098 }, HOME_WIDE = { yaw: 0.05, pitch: 0.112 };
const pointer = (el: HTMLElement, kind: string) => { el.style.cursor = kind; };
const ZOOMS = { tall: [56, 70, 68, 60], wide: [42, 44, 50, 42] };
// How far you can look around at each stop: sideways and up or down
const REACH: Record<string, [number, number]> = { valley: [0.62, 0.16], place: [0.8, 0.35], inside: [1.25, 0.5], piece: [0.3, 0.25], day: [0.7, 0.3], month: [0.6, 0.2] };

export default function Explore({ town, travel, lit, hands = true, onAway }: { /** Off while Wrapped leads the way. */ hands?: boolean; town: Town; travel: Travel; lit: Lit | null; onAway: (away: boolean) => void }) {
  const { gl, size, invalidate, camera } = useThree();
  const look = useRef({ x: 0, y: 0, tx: 0, ty: 0, away: false, slow: false });

  useEffect(() => {
    const el = gl.domElement, fingers = new Map<number, [number, number]>(), tall = size.width < size.height;
    let start: { x: number; y: number; time: number; moved: boolean } | null = null, spread = 0, resting = 0;
    // Where a point in the valley is on the screen, and how many pixels one metre takes up there
    const screen = (p: readonly number[]) => {
      v.set(p[0], p[1], p[2]).applyMatrix4(camera.matrixWorldInverse);
      const depth = -v.z;
      if (depth < 0.2) return null;
      v.applyMatrix4(camera.projectionMatrix);
      return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height, metre: size.height / (2 * depth * Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360)), depth };
    };
    type Hit = { to: Aim; entry?: Entry };
    const trees = [...town.days.keys()].map((date) => ({ date, g: groveOf(date) }));
    /** What is under the finger. Small things have a large area: at least 26 pixels around them, 18 for a mouse. */
    const under = (x: number, y: number, touch: boolean, wide = 1): Hit | null => {
      const least = (touch ? 26 : 18) * wide, { place, stop } = travel;
      let best: Hit | null = null, close = Infinity;
      if (place && stop !== "valley" && (stop !== "place" || !PLAN[place].inside)) {
        for (const e of travel.pieces()) {
          const s = screen(PLAN[place].spot(e.piece!, sizeOf(e.minutes)).focus);
          if (!s || s.depth > 60) continue;
          const d = Math.hypot(s.x - x, s.y - y);
          if (d < Math.max(least, s.metre * 0.12) && d + s.depth * 0.6 < close) { close = d + s.depth * 0.6; best = { to: place, entry: e }; }
        }
        if (best || stop !== "place") return best;
      }
      for (const id of PLACE_IDS) {
        if (!travel.town.places[id]) continue;
        const p = PLAN[id], s = screen(p.tap);
        if (!s) continue;
        const d = Math.hypot(s.x - x, s.y - y) / Math.max(least * 1.3, s.metre * p.reach);
        if (d < Math.min(wide, close)) { close = d; best = { to: id }; }
      }
      // Trees: the nearest one of those under the finger
      const small = (touch ? 20 : 11) * Math.min(wide, 3);
      for (const { date, g } of trees) {
        const s = screen([g.x, g.y + g.tall * 0.5, g.z]);
        if (!s) continue;
        const d = Math.hypot((s.x - x) / Math.max(small, s.metre * g.tall * (g.kind === "leaf" ? 0.42 : 0.24)), (s.y - y) / Math.max(small, s.metre * g.tall * 0.55));
        if (d < Math.min(1, close)) { close = d; best = { to: { kind: "day", date } }; }
      }
      if (best) return best;
      // Mountains, also when the finger is just beside the edge of one
      for (const [a, b] of [[0, 0], [0, 14], [16, 8], [-16, 8], [0, 34]]) {
        v.set(((x + a) / size.width) * 2 - 1, 1 - ((y + b) / size.height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
        const month = travel.mountain?.(camera.position.toArray(), v.toArray());
        if (month) return { to: { kind: "month", date: month } };
      }
      return null;
    };
    const tap = (x: number, y: number, touch: boolean) => {
      const hit = under(x, y, touch);
      if (!hit) return;
      if (hit.entry) travel.open(hit.entry);
      else if (hit.to === travel.place && travel.stop === "place") travel.enter();
      else travel.go(hit.to);
    };
    const zoom = (by: number, x: number, y: number) => {
      const toward = by > 0 && !travel.place && !travel.look ? under(x, y, true, 9)?.to : undefined;
      if (by > 0 && travel.place && !travel.entry && travel.target >= travel.last - 0.01) {
        if (travel.s < travel.last - 0.2) return; // arrive first, then choose
        const hit = under(x, y, true, 5); if (hit?.entry) travel.open(hit.entry); return; }
      travel.zoom(by, toward);
      clearTimeout(resting);
      resting = window.setTimeout(() => { travel.rest(by > 0); invalidate(); }, 260);
      invalidate();
    };
    const turn = (dx: number, dy: number) => {
      const l = look.current, r = REACH[travel.stop], fov = ((camera as PerspectiveCamera).fov * Math.PI) / 180;
      l.slow = false;
      l.tx = Math.max(-r[0], Math.min(r[0], l.tx + (dx / size.height) * fov * 1.15));
      l.ty = Math.max(-r[1], Math.min(r[1], l.ty + (dy / size.height) * fov * 1.15));
      invalidate();
    };
    const down = (e: PointerEvent) => {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      el.setPointerCapture(e.pointerId);
      if (fingers.size === 1) start = { x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false };
      else { const [a, b] = [...fingers.values()]; spread = Math.hypot(a[0] - b[0], a[1] - b[1]); if (start) start.moved = true; }
    };
    const move = (e: PointerEvent) => {
      const was = fingers.get(e.pointerId), box = el.getBoundingClientRect();
      if (!was) { if (e.pointerType === "mouse") pointer(el, under(e.clientX - box.left, e.clientY - box.top, false) ? "pointer" : "grab"); return; }
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) {
        const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoom(Math.log2(now / Math.max(spread, 1)) * 0.95, (a[0] + b[0]) / 2 - box.left, (a[1] + b[1]) / 2 - box.top);
        spread = now;
      } else if (start) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) start.moved = true;
        if (start.moved) { pointer(el, "grabbing"); turn(e.clientX - was[0], e.clientY - was[1]); }
      }
    };
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      pointer(el, "grab");
      const box = el.getBoundingClientRect();
      if (start && !start.moved && !fingers.size && e.type === "pointerup" && e.timeStamp - start.time < 600) tap(e.clientX - box.left, e.clientY - box.top, e.pointerType !== "mouse");
      if (!fingers.size) start = null;
      invalidate();
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); const box = el.getBoundingClientRect(); zoom(-Math.max(-100, Math.min(100, e.deltaMode ? e.deltaY * 20 : e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0034), e.clientX - box.left, e.clientY - box.top); };
    const press = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      const arrows: Record<string, [number, number]> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
      if (e.key === "Escape") travel.back();
      else if (arrows[e.key]) { e.preventDefault(); turn(...arrows[e.key]); }
      else return;
      invalidate();
    };
    const stopTouch = (e: Event) => e.preventDefault(); // keeps the phone from zooming the page instead
    travel.setHome(tall ? HOME_TALL : HOME_WIDE);
    if (!hands) return;
    pointer(el, "grab");
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("gesturestart", stopTouch); addEventListener("keydown", press);
    return () => { clearTimeout(resting); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("wheel", wheel); el.removeEventListener("gesturestart", stopTouch); removeEventListener("keydown", press); };
  }, [gl, size, invalidate, camera, travel, town, hands]);

  // Looking around starts afresh at every stop
  useEffect(() => { let was = ""; return travel.watch(() => { const now = travel.stop === "valley" ? "valley" : travel.stop + travel.place + travel.look?.date + travel.entry?.id; if (now !== was) { was = now; look.current.tx = look.current.ty = 0; look.current.slow = false; } }); }, [travel]);

  // When a goal lights up, turn to where most of it is, and back when its lights go out, unless the visitor has turned since
  const tall = size.width < size.height, half = Math.atan(Math.tan((ZOOMS[tall ? "tall" : "wide"][0] * Math.PI) / 360) * (size.width / size.height));
  useEffect(() => { const l = look.current; if (travel.stop !== "valley" || travel.pose || (!lit && !l.slow)) return; l.tx = !lit ? 0 : toward(lit, tall ? HOME_TALL.yaw : HOME_WIDE.yaw, half, REACH.valley[0]); l.ty = 0; l.slow = true; invalidate(); }, [lit, travel, half, tall, invalidate]);

  useFrame((state, dt) => {
    const cam = state.camera as PerspectiveCamera, l = look.current, ease = travel.still ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * (l.slow ? 1.6 : 8)), at = travel.step(dt);
    l.x += (l.tx - l.x) * ease; l.y += (l.ty - l.y) * ease;
    const zooms = ZOOMS[tall ? "tall" : "wide"], kinds = travel.last === 3 || PLAN[travel.place ?? "table"].inside ? [0, 1, 2, 3] : [0, 1, 3, 3], i = Math.floor(travel.s), a = zooms[kinds[i]], b = zooms[kinds[Math.min(3, i + 1)]], fov = travel.pose?.fov ?? a + (b - a) * (travel.s - i);
    if (Math.abs(cam.fov - fov) > 0.001) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.layers.enable(1);
    const lean = travel.s === 0 ? 1 : Math.max(0, 1 - travel.s * 4);
    cam.position.set(at.eye[0] - l.x * 0.6 * lean, at.eye[1], at.eye[2]);
    cam.rotation.set(Math.max(-1.4, Math.min(1.4, at.pitch + l.y)), at.yaw + l.x, 0, "YXZ");
    if (travel.pose) { const p = travel.pose; cam.position.set(...p.eye); cam.rotation.set(p.pitch, p.yaw, 0, "YXZ"); }
    cam.updateMatrixWorld();
    if (!travel.still) air.uTime.value += Math.min(dt, 0.1);
    const away = !!travel.pose || travel.s > 0.004 || travel.target > 0 || Math.abs(l.x) > (tall ? 0.15 : 0.2);
    if (away !== l.away) { l.away = away; onAway(away); }
  });
  return null;
}
