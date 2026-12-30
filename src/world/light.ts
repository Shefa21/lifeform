// The four lights of a day. Chosen by the user's own clock, never by what was logged.
import { Color, Vector3 } from "three";
import { air, key } from "./air";

export type Hour = "morning" | "day" | "evening" | "night";
export const HOURS: Hour[] = ["morning", "day", "evening", "night"];
/** "quiet": the blue hour, with every lamp turned down, so that what is lit up for a goal can be seen. */
export type Mood = Hour | "quiet";

const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z).normalize(), rgb = (r: number, g: number, b: number) => new Color(r, g, b);
/** `lamps`: how strong lamps look beside the light of the sky. `pane`: what comes through a window from outside. `open`: the sky over a hall without a roof. */
type Light = { dawn: number; day: number; night: number; lamps: number; glow: Vector3; cool: Color; warm: Color; sun: Color; from: Vector3; soft: Color; pane: Color; open: Color };
export const LIGHTS: Record<Mood, Light> = {
  morning: { dawn: 1, day: 0, night: 0, lamps: 0.72, glow: v3(-0.36, 0, -0.93), cool: rgb(0.25, 0.262, 0.33), warm: rgb(0.7, 0.44, 0.33), sun: rgb(0, 0, 0), from: v3(-0.62, 0.42, -0.66), soft: rgb(0.62, 0.42, 0.32), pane: rgb(0.62, 0.44, 0.36), open: rgb(1.3, 1.05, 0.92) },
  day: { dawn: 0, day: 1, night: 0, lamps: 0.2, glow: v3(-0.5, 0, 0.86), cool: rgb(0.36, 0.44, 0.55), warm: rgb(0.5, 0.52, 0.54), sun: rgb(1.5, 1.42, 1.28), from: v3(-0.5, 0.8, 0.34), soft: rgb(1.75, 1.64, 1.45), pane: rgb(0.95, 1.05, 1.15), open: rgb(2, 2, 1.95) },
  evening: { dawn: 0, day: 0, night: 0, lamps: 1, glow: v3(-0.98, 0, -0.17), cool: rgb(0.088, 0.108, 0.172), warm: rgb(0.4, 0.245, 0.2), sun: rgb(2.5, 1.12, 0.66), from: v3(-0.84, 0.5, 0.2), soft: rgb(0.5, 0.4, 0.42), pane: rgb(0.075, 0.1, 0.17), open: rgb(1, 1, 1) },
  night: { dawn: 0, day: 0, night: 1, lamps: 1, glow: v3(0.6, 0, -0.8), cool: rgb(0.014, 0.021, 0.045), warm: rgb(0.022, 0.03, 0.058), sun: rgb(0.1, 0.13, 0.22), from: v3(0.5, 0.7, 0.3), soft: rgb(0.075, 0.1, 0.17), pane: rgb(0.012, 0.018, 0.042), open: rgb(0.42, 0.52, 0.85) },
  quiet: { dawn: 0, day: 0, night: 0.62, lamps: 0.05, glow: v3(-0.7, 0, -0.5), cool: rgb(0.034, 0.047, 0.09), warm: rgb(0.075, 0.07, 0.105), sun: rgb(0.3, 0.24, 0.26), from: v3(-0.5, 0.7, 0.25), soft: rgb(0.17, 0.18, 0.25), pane: rgb(0.03, 0.045, 0.09), open: rgb(0.42, 0.5, 0.75) },
};
const copy = (l: Light): Light => ({ ...l, glow: l.glow.clone(), cool: l.cool.clone(), warm: l.warm.clone(), sun: l.sun.clone(), from: l.from.clone(), soft: l.soft.clone(), pane: l.pane.clone(), open: l.open.clone() });

const now = copy(LIGHTS.evening);
let start = now, to: Mood = "evening", gone = 1, time = 8, eyes = 0;

function apply() {
  air.uDawn.value = now.dawn; air.uDay.value = now.day; air.uNight.value = now.night; air.uLamps.value = now.lamps;
  air.uGlowDir.value.copy(now.glow); air.uHazeCool.value.copy(now.cool); air.uHazeWarm.value.copy(now.warm); air.uSunCol.value.copy(now.sun);
  air.uPane.value.copy(now.pane); air.uOpenSky.value.copy(now.open); air.uEyes.value = eyes;
  key.dir.value.copy(now.from); key.col.value.copy(now.soft).multiplyScalar(1 + eyes * now.night * 2.4);
}
/** At once: when the World opens, for pictures, and with reduced motion. */
export function setHour(hour: Mood) { to = hour; gone = 1; Object.assign(now, copy(LIGHTS[hour])); apply(); }

export const TURN = 8; // seconds from one light to the next
/** The clock has moved on while the World is open. */
export function turnTo(hour: Mood) { if (hour === to) return; start = copy(now); time = hour === "quiet" || to === "quiet" ? 2.4 : TURN; to = hour; gone = 0; }
export const turning = () => gone < 1;
/** Moves on. `near` is 0 with the whole valley in view and 1 close to something: at night, eyes get used to the dark. */
export function passTime(dt: number, near: number) {
  const was = eyes; eyes = near;
  if (gone === 1) { if (was !== eyes) apply(); return; }
  gone = Math.min(1, gone + dt / time);
  if (gone === 1) return setHour(to);
  const k = gone * gone * (3 - 2 * gone), end = LIGHTS[to];
  for (const n of ["dawn", "day", "night", "lamps"] as const) now[n] = start[n] + (end[n] - start[n]) * k;
  for (const n of ["cool", "warm", "sun", "soft", "pane", "open"] as const) now[n].lerpColors(start[n], end[n], k);
  for (const n of ["glow", "from"] as const) now[n].lerpVectors(start[n], end[n], k).normalize();
  apply();
}
