// The camera's way in: valley, place, inside, one object. Zooming moves along this one line, so every step can be
// checked beforehand against walls and ground, and going back is the same way in reverse.
import { HOME, PLAN, type Pose, type Spot, type V3 } from "./plan";
import { height, smooth } from "./terrain";
import type { PlaceId } from "./town";

export type View = { eye: V3; yaw: number; pitch: number };
/** What a stop is, from the outside in. */
export type Stop = "valley" | "place" | "inside" | "piece" | "day" | "month";
export type Goal = { pose: Pose; via: V3[]; inside?: { pose: Pose; via: V3[] }; stop: Stop };

export const aim = (eye: V3, look: V3) => { const x = look[0] - eye[0], y = look[1] - eye[1], z = look[2] - eye[2]; return { yaw: Math.atan2(-x, -z), pitch: Math.atan2(y, Math.hypot(x, z)) }; };
const nearest = (from: number, to: number) => to + Math.round((from - to) / (Math.PI * 2)) * Math.PI * 2;

// A curve through the points, walked at an even pace
function curve(points: V3[]) {
  const n = points.length - 1, fine: V3[] = [], ends = [0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(n, i + 2)];
    // Short steps next to long ones would overshoot, so the pull of far neighbours is limited
    const reach = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), limit = (p: V3, q: V3) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1; return Math.min(0.5, (reach * 0.9) / l); };
    const m0 = limit(c, a), m1 = limit(d, b), h = t * t * (3 - 2 * t);
    fine.push([0, 1, 2].map((j) => (1 - h) * b[j] + h * c[j] + (t * t * t - 2 * t * t + t) * (c[j] - a[j]) * m0 + (t * t * t - t * t) * (d[j] - b[j]) * m1) as V3);
  }
  fine.push(points[n]);
  for (let i = 1; i < fine.length; i++) ends.push(ends[i - 1] + Math.hypot(...([0, 1, 2].map((j) => fine[i][j] - fine[i - 1][j]) as V3)));
  const total = ends[ends.length - 1] || 1;
  return (t: number): V3 => { const s = t * total; let i = 1; while (i < fine.length - 1 && ends[i] < s) i++; const k = (s - ends[i - 1]) / (ends[i] - ends[i - 1] || 1); return [0, 1, 2].map((j) => fine[i - 1][j] + (fine[i][j] - fine[i - 1][j]) * k) as V3; };
}

export function route(to: PlaceId | Goal, spot: Spot | null, home: { yaw: number; pitch: number }) {
  const p: Goal = typeof to === "string" ? { ...PLAN[to], stop: "place" } : to, stops: Stop[] = ["valley", p.stop], eyes: V3[] = [HOME, p.pose.eye], aims = [home, aim(p.pose.eye, p.pose.look)], vias: V3[][] = [p.via];
  if (p.inside) { stops.push("inside"); eyes.push(p.inside.pose.eye); aims.push(aim(p.inside.pose.eye, p.inside.pose.look)); vias.push(p.inside.via); }
  if (spot) { stops.push("piece"); eyes.push(spot.eye); aims.push(aim(spot.eye, spot.focus)); vias.push(spot.via ?? []); }
  for (let i = 1; i < aims.length; i++) aims[i] = { ...aims[i], yaw: nearest(aims[i - 1].yaw, aims[i].yaw) };
  const legs = vias.map((v, i) => curve([eyes[i], ...v, eyes[i + 1]]));
  return {
    stops, last: stops.length - 1,
    at(s: number): View {
      const c = Math.max(0, Math.min(legs.length, s)), i = Math.min(legs.length - 1, Math.floor(c)), t = c - i, eye = legs[i](t);
      // Turn towards the goal early on the way in, so you always see where you are going
      const k = stops[i + 1] === "inside" ? smooth(0, 0.42, t) * 0.8 + smooth(0.6, 1, t) * 0.2 : smooth(0, 0.8, t), a = aims[i], b = aims[i + 1];
      const indoors = stops[i + 1] === "inside" || stops[i] === "inside";
      if (!indoors) eye[1] = Math.max(eye[1], height(eye[0], eye[2]) + 0.75, 0.75);
      return { eye, yaw: a.yaw + (b.yaw - a.yaw) * k, pitch: a.pitch + (b.pitch - a.pitch) * k };
    },
  };
}
export type Route = ReturnType<typeof route>;
