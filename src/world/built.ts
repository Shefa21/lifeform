// What the places are made of. One material draws every surface, so that opening the World prepares it only once:
// each part of a shape carries a number that says whether it is stone, timber, slate, cloth or a lit window.
import { BoxGeometry, BufferAttribute, BufferGeometry, Vector4 } from "three";
import { solid } from "./air";
import { Kit, type V3 } from "./shapes";
import type { Pictures } from "./surfaces";
import { rng } from "./terrain";

export const OF = { rubble: 0, stone: 1, timber: 2, slate: 3, plaster: 4, wood: 5, linen: 6, soil: 7, paint: 8, leather: 9, glass: 10, iron: 11, pottery: 12, film: 13, fire: 14, window: 15, book: 16, poster: 17, wax: 18, paper: 19, rug: 20, sawn: 21 } as const;
export type Stuff = keyof typeof OF;

/** Puts parts together. `of` says what the next parts are made of; every part gets its own small difference in tone. */
export class Works extends Kit {
  private r: () => number;
  constructor(private varied = true, seed = 7) { super(); this.r = rng(seed); }
  of(s: Stuff) { this.mark = OF[s]; return this; }
  add(...[g, at, turn, size]: Parameters<Kit["add"]>) {
    const stuff = this.mark;
    if (this.varied && !g.attributes.mark) this.mark = stuff + this.r() * 0.9;
    super.add(g, at, turn, size);
    this.mark = stuff;
    return this;
  }
  /** Pictures are laid in metres, with the grain along the longest side of each face. */
  box(w: number, h: number, d: number, at: V3, turn?: V3) {
    const g = new BoxGeometry(w, h, d), uv = g.attributes.uv, faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 24; i++) { const [a, b] = faces[i >> 2], u = uv.getX(i) * a, v = uv.getY(i) * b; if (b > a) uv.setXY(i, v, u); else uv.setXY(i, u, v); }
    return this.add(g, at, turn);
  }
  /** Upright boards side by side, from one point to another on the floor plan, none quite like the next. */
  boards(from: [number, number], to: [number, number], y: number, h: number, wide = 0.21) {
    const dx = to[0] - from[0], dz = to[1] - from[1], L = Math.hypot(dx, dz), n = Math.round(L / wide), turn = -Math.atan2(dz, dx);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.box(L / n - 0.004, h - this.r() * 0.03, 0.035 + this.r() * 0.02, [from[0] + dx * t, y + h / 2, from[1] + dz * t], [0, turn, 0]); }
    return this;
  }
}

/** A stone with its edges knocked off, one metre each way. a, b and c are how far each side is cut back. */
export function hewn(a: number, b: number, c: number, stuff: Stuff = "stone") {
  const p: number[] = [], n: number[] = [], u: number[] = [], H = 0.5, cut = [a, b, c];
  const corner = (s: number[], axis: number) => [0, 1, 2].map((i) => s[i] * (i === axis ? H : H - cut[i]));
  const point = (s: number[], axis: number) => { const v = corner(s, axis), k = [0, 0, 0]; k[axis] = s[axis]; p.push(...v); n.push(...k); const [i, j] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1]; u.push(v[i] + H, v[j] + H); };
  const tri = (list: [number[], number][]) => { // wound so that it faces outwards
    const [x, y, z] = list.map(([s, axis]) => corner(s, axis)), e = y.map((v, i) => v - x[i]), f = z.map((v, i) => v - x[i]), out = (e[1] * f[2] - e[2] * f[1]) * (x[0] + y[0] + z[0]) + (e[2] * f[0] - e[0] * f[2]) * (x[1] + y[1] + z[1]) + (e[0] * f[1] - e[1] * f[0]) * (x[2] + y[2] + z[2]);
    for (const [s, axis] of out > 0 ? list : [list[0], list[2], list[1]]) point(s, axis);
  };
  const S = [-1, 1], at = (axis: number, s: number, i: number, j: number) => { const v = [0, 0, 0]; v[axis] = s; v[(axis + 1) % 3] = i; v[(axis + 2) % 3] = j; return v; };
  for (const axis of [0, 1, 2]) for (const s of S) {
    tri([[at(axis, s, -1, -1), axis], [at(axis, s, 1, -1), axis], [at(axis, s, 1, 1), axis]]); tri([[at(axis, s, -1, -1), axis], [at(axis, s, 1, 1), axis], [at(axis, s, -1, 1), axis]]);
    for (const e of S) { const o = (axis + 1) % 3, x = at(axis, s, e, -1), y = at(axis, s, e, 1); tri([[x, axis], [y, axis], [y, o]]); tri([[x, axis], [y, o], [x, o]]); }
  }
  for (const x of S) for (const y of S) for (const z of S) tri([[[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]]);
  const g = new BufferGeometry();
  for (const [name, list, size] of [["position", p, 3], ["normal", n, 3], ["uv", u, 2]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  g.setAttribute("mark", new BufferAttribute(new Float32Array(p.length / 3).fill(OF[stuff]), 1));
  return g;
}

/** Fires and lamps inside the places: x, y, z and how far they reach. They light only what is built, never the ground. */
export const fires = { uFire: { value: [0, 1, 2, 3, 4, 5].map(() => new Vector4(0, -999, 0, 1)) } };

const SURFACE = /* glsl */ `
  int k = int(v_mark + .001); float lamps = max(uLamps, min(uLit, 1.)), id = fract(fract(v_mark) * 1.1 + diffuseColor.r * 7.31), tone = diffuseColor.r;
  vec3 T = abs(nW.y) > .97 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), nW)), B = cross(nW, T); vec2 f = vec2(dot(vW, T), dot(vW, B)), q = vM, at = vL.xy + .5;
  if (k == 0) { // round walls and arches: lay the picture flat in eighths of a turn, so it never smears
    float round8 = .7853982, yaw = floor((atan(nW.z, nW.x) + .13) / round8 + .5) * round8, lift = floor((asin(clamp(nW.y, -1., 1.)) + .05) / round8 + .5) * round8;
    vec3 flat8 = vec3(cos(lift) * cos(yaw), sin(lift), cos(lift) * sin(yaw)), T8 = abs(flat8.y) > .97 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), flat8)); f = vec2(dot(vW, T8), dot(vW, cross(flat8, T8)));
  }
  float even = step(length(fwidth(f)), 3. * length(fwidth(vW))); // no bumps where two sides of a stone meet, or the edge turns into dots
  vec3 big = texture2D(uNoise, f * .06).rgb, fine = texture2D(uNoise, q * .9 + id * 7.).rgb, col = vec3(.3);
  // Fibres along q.x, slow bands across
  float a1 = 0., a2 = 0., a3 = 0., fibre = 0., crack = 0.;
  if (k == 2 || k == 5 || k == 8 || k == 21) { a1 = texture2D(uNoise, q * vec2(.045, .9) + id * 3.1).r; a2 = texture2D(uNoise, q * vec2(.16, 3.7) + id * 5.7).r; a3 = texture2D(uNoise, q * vec2(.03, .3) + id).r; fibre = clamp(a1 * .5 + a2 * .5 + (a3 - .5) * .5, 0., 1.); crack = smoothstep(.64, .76, a2); }
  if (k == 0) {
    vec4 w = texture2D(uWall, f / 3.6); float streak = texture2D(uNoise, vec2(f.x * .21, f.y * .03)).g;
    col = w.rgb * vec3(.9, .85, .78) * mix(.62, 1.15, streak) * mix(.75, 1.15, big.r); col = mix(col, vec3(.05, .065, .025), smoothstep(.55, .8, big.g + (nW.y > .6 ? .35 : 0.)) * .5); nW = tilt(nW, vW, w.a, .13 * even);
  } else if (k == 1) {
    vec4 w = texture2D(uRock, f / 2.1 + id * 3.); float g = dot(w.rgb, vec3(.33));
    col = mix(vec3(.225, .208, .178), vec3(g) * vec3(1.04, .98, .88), .38) * mix(.74, 1.22, id) * mix(.8, 1.15, fine.r) * (.62 + .5 * w.a);
    float moss = smoothstep(.62, .85, big.g * .55 + fine.g * .35 + max(nW.y, 0.) * .16); col = mix(col, vec3(.06, .074, .03) * (.6 + w.a * .8), moss * .6);
    wet = smoothstep(.5, .06, vW.y + (big.b - .5) * .3); col *= mix(1., .4, wet); wet *= .9; nW = tilt(nW, vW, w.a, .1 * even);
  } else if (k == 2 || k == 21) {
    col = (k == 21 ? mix(vec3(.2, .135, .08), vec3(.44, .32, .205), fibre) : mix(vec3(.115, .097, .08), vec3(.34, .292, .24), fibre)) * mix(.72, 1.2, id) * (1. - .5 * crack); col = mix(col, vec3(dot(col, vec3(.33))) * vec3(1., 1.01, 1.02), k == 21 ? .08 : .35);
    col *= mix(.7, 1., smoothstep(.0, .5, vW.y)); nW = tilt(nW, vW, fibre - crack * .5, .012 * even);
  } else if (k == 3) {
    if (nW.y < -.1) { float i = floor(q.y / .2); fibre = texture2D(uNoise, vec2(q.x * .1, q.y * 2.3 + i * .37)).r; col = mix(vec3(.05, .034, .022), vec3(.15, .1, .064), fibre) * mix(1., .3, clamp((1. - abs(fract(q.y / .2) * 2. - 1.)) < .1 ? 1. - fwidth(q.y) * 12. : 0., 0., 1.)); }
    else { vec4 w = texture2D(uRoof, f / 3.9); vec3 one = texture2D(uNoise, f * .3).rgb; col = pow(w.rgb, vec3(1.35)) * vec3(.42, .45, .52) * mix(.55, 1.4, one.g); col = mix(col, vec3(.07, .08, .035) * (.6 + w.a), smoothstep(.52, .78, big.g) * .65); wet = .16 * smoothstep(.3, .7, big.b); nW = tilt(nW, vW, w.a, .1 * even); }
  } else if (k == 4) {
    vec4 w = texture2D(uWall, f / 3.6); float streak = texture2D(uNoise, vec2(f.x * .33, f.y * .035)).g, bare = smoothstep(.73, .76, big.g * .75 + fine.b * .28);
    col = mix(vec3(.36, .325, .265), vec3(.52, .475, .395), fine.r * .5 + big.r * .5) * mix(.66, 1.08, streak); col = mix(col, w.rgb * .8, bare); nW = tilt(nW, vW, mix(big.b * .3, w.a - .2, bare), .1 * even);
  } else if (k == 5) {
    col = mix(vec3(.034, .018, .01), vec3(.17, .092, .046), fibre) * mix(.8, 1.2, id) * (1. - .3 * crack); wet = .22;
  } else if (k == 6) {
    float weave = texture2D(uNoise, f * vec2(6., 1.)).r * .5 + texture2D(uNoise, f * vec2(1., 6.)).g * .5; col = vec3(.5, .465, .4) * (.72 + .4 * weave) * (.85 + .2 * big.r);
  } else if (k == 7) {
    vec4 w = texture2D(uSoil, vW.xz / 1.4); col = w.rgb * .42 * (.7 + .5 * fine.r); nW = tilt(nW, vW, w.a, .13 * even);
  } else if (k == 8) {
    float c = fract(id * 5.); vec3 paint = c < .2 ? vec3(.12, .2, .21) : c < .38 ? vec3(.26, .075, .055) : c < .58 ? vec3(.4, .37, .3) : c < .74 ? vec3(.075, .125, .09) : vec3(0.);
    vec3 under = mix(vec3(.075, .055, .04), vec3(.25, .195, .145), fibre); float worn = paint.r + paint.g > .0 ? smoothstep(.52, .66, a1 * .6 + fine.r * .45) : 1.; col = mix(paint * (.8 + .35 * fibre), under, worn); wet = .1 * (1. - worn); nW = tilt(nW, vW, fibre, .008 * even);
  } else if (k == 9) {
    col = vec3(.13, .052, .026) * (.65 + .7 * fine.g); wet = .35;
  } else if (k == 10) {
    vec2 g = abs(fract(q / .42) - .5); col = vec3(.012, .014, .018); wet = 1.6; if (max(g.x, g.y) > .46) { col = vec3(.16, .14, .115); wet = 0.; }
  } else if (k == 11) {
    col = vec3(.026, .024, .023) * (.6 + fine.r); wet = .5;
  } else if (k == 12) {
    col = mix(vec3(.46, .43, .37), id < .4 ? vec3(.14, .2, .26) : id < .6 ? vec3(.34, .16, .09) : vec3(.44, .41, .35), .85) * (.85 + .2 * fine.r); wet = .5;
  } else if (k == 13) {
    // A quiet film: hills, a low sun and slow cloud, thrown on canvas
    vec2 s = vec2(q.x / 7., q.y / 4.); float d = uTime * .006, far = .46 + .13 * texture2D(uNoise, vec2(s.x * .22 + d, .3)).r, mid = .3 + .2 * texture2D(uNoise, vec2(s.x * .3 + d * 2., .6)).g, sun = distance(vec2(s.x * 1.75, s.y), vec2(1.12, .63));
    vec3 c = mix(vec3(.95, .62, .38), vec3(.3, .42, .56), smoothstep(.45, 1., s.y)); c += vec3(.5, .3, .12) * smoothstep(.22, .0, sun) + vec3(.6, .5, .3) * smoothstep(.062, .055, sun); c = mix(c, vec3(1., .85, .7), smoothstep(.5, .8, texture2D(uNoise, vec2(s.x * .35 - d, s.y * 1.1)).b) * .22);
    c = mix(c, vec3(.3, .3, .34), smoothstep(.004, -.004, s.y - far)); c = mix(c, vec3(.075, .09, .1), smoothstep(.004, -.004, s.y - mid - .05 * pow(texture2D(uNoise, vec2(s.x * 2.6 + d * 6., .8)).r, 2.) * step(.5, texture2D(uNoise, vec2(s.x * .9 + d * 2., .1)).g)));
    vec2 m = min(s, 1. - s); c = mix(vec3(dot(c, vec3(.33))), c, 1.35); lit = pow(max(c, 0.), vec3(1.7)) * .6 * smoothstep(.0, .035, min(m.x * 1.75, m.y)) * (.94 + .06 * texture2D(uNoise, f * 3.).r) * lamps; col = vec3(.03) + .4 * (1. - lamps);
  } else if (k == 14) {
    float n = texture2D(uNoise, vec2(f.x * .55, f.y * .4 - uTime * .22)).r, up = clamp(vL.y * 1.2 + .5, 0., 1.); col = vec3(0.); lit = mix(vec3(3.4, 1.5, .42), vec3(1.6, .3, .04), clamp(up + (n - .5) * 1.3, 0., 1.)) * (.7 + .6 * n) * mix(.5, 1., lamps) * smoothstep(.0, .75, dot(nW, normalize(cameraPosition - vW)));
  } else if (k == 15) {
    // A warm room behind old glass: a lamp, curtains drawn back, glazing bars. By day some sky shows in the glass
    float lamp = exp(-dot((at - vec2(.3 + .4 * id, .42)) * vec2(2.2, 2.6), (at - vec2(.3 + .4 * id, .42)) * vec2(2.2, 2.6))), curtain = smoothstep(.27 - .1 * at.y * at.y, .2 - .1 * at.y * at.y, min(at.x, 1. - at.x)); vec2 bar = abs(at - vec2(.5, .52)) * vS.xy;
    vec3 c = mix(vec3(.75, .24, .06), vec3(2.6, 1.3, .5), lamp) * (.75 + .35 * texture2D(uNoise, at * .4 + id).r); c = mix(c, vec3(1.15, .5, .2) * (.6 + .5 * texture2D(uNoise, vec2(at.x * 2.2 + id, .4)).r), curtain * .75);
    float edge = min(min(at.x, 1. - at.x) * vS.x, min(at.y, 1. - at.y) * vS.y), frame = max(step(min(bar.x, bar.y), .018), step(edge, .045)); if (abs(vL.z) < .45) frame = 1.;
    c = c * pow(lamps, 2.2) + (.13 * uDay + .12 * uDawn) * skyLight(reflect(normalize(vW - cameraPosition), nW)); lit = c * (1. - frame); col = mix(vec3(.0), vec3(.3, .27, .22), frame);
  } else if (k == 16) {
    // Cloth covers, with the spine towards -x and gilt lines across it
    vec3 c = id < .14 ? vec3(.102, .014, .012) : id < .28 ? vec3(.017, .05, .028) : id < .42 ? vec3(.014, .028, .074) : id < .56 ? vec3(.146, .07, .016) : id < .7 ? vec3(.068, .034, .018) : id < .84 ? vec3(.024, .08, .086) : vec3(.25, .16, .06);
    float y = at.y, spine = smoothstep(-.3, -.42, vL.x), line = (step(abs(y - .13), .008) + step(abs(y - .82), .008) + step(.5, id) * step(abs(y - .77), .006)) * spine; col = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.25, 1., .75), .42) * (.7 + .5 * fine.r) * mix(.7, 1.15, tone - .3);
    col = mix(col, vec3(.55, .34, .12), clamp(line, 0., 1.)); if (vL.y > .49 && vL.x > -.4 && abs(vL.z) < .4) col = vec3(.4, .33, .23) * (.7 + .3 * step(.5, fract(vL.z * 26.))); wet = .12; shade *= mix(.5, 1., smoothstep(.5, .3, abs(vL.z)));
  } else if (k == 17) {
    // Printed paper: a sky, a sun or a moon, hills or towers, and lines of type too small to read
    vec3 up = id < .25 ? vec3(.5, .2, .1) : id < .5 ? vec3(.05, .12, .2) : id < .75 ? vec3(.5, .38, .2) : vec3(.12, .2, .16), low = id < .25 ? vec3(.62, .42, .2) : id < .5 ? vec3(.36, .2, .2) : id < .75 ? vec3(.3, .1, .07) : vec3(.5, .44, .3), ink = up * .12;
    float w = fract(id * 13.7), v = fract(id * 29.3), hill = .3 + .12 * v + .1 * sin(at.x * (3. + 5. * w) + id * 30.) * (1. - at.x * v); col = mix(low, up, smoothstep(.25, .95, at.y));
    float disc = length((at - vec2(.3 + .4 * v, .6 + .12 * w)) * vS.xy) / vS.x; col = mix(col, vec3(.62, .52, .36), smoothstep(.02, .0, disc - .1 - .1 * w)); if (w > .55) { float i = floor(at.x * 9.), t = .3 + .3 * fract(sin(i * 12.9 + id * 70.) * 43.7); hill = max(hill * .8, abs(fract(at.x * 9.) - .5) < .38 ? t : 0.); }
    col = mix(col, ink, smoothstep(.004, -.004, at.y - hill)); float row = fract(at.y * 26.), words = step(at.y, .15) * step(.05, at.y) * step(row, .5) * step(.18, texture2D(uNoise, vec2(at.x * .9 + id, floor(at.y * 26.) * .31)).r - .15) * step(abs(at.x - .5), .36); col = mix(col, vec3(.55, .49, .38), words);
    vec2 e = min(at, 1. - at) * vS.xy; if (min(e.x, e.y) < .018 || abs(vL.z) < .45) col = vec3(.5, .46, .38); col *= .8 + .3 * fine.r;
  } else if (k == 18) {
    col = vec3(.6, .5, .36); lit = vec3(1.25, .5, .14) * smoothstep(-.35, .5, vL.y) * .7 * lamps;
  } else if (k == 19) {
    float face = max(dot(nW, normalize(cameraPosition - vW)), 0.), rib = .86 + .14 * smoothstep(.1, .3, abs(fract(vL.y * 4.) - .5)); col = vec3(.05) + vec3(.6, .6, .5) * (1. - lamps) * (1. - 1.3 * uNight * (1. - min(uLit, 1.))) * rib; lit = mix(vec3(.95, .25, .045), vec3(2.7, 1.12, .34), face * face) * rib * (1. - .25 * vL.y) * lamps; // by day it is mostly paper
  } else {
    vec2 r = abs(vec2(q.x, q.y)); float band = step(.5, fract(q.x * 3.1)) * step(.3, fract(q.y * 6.)), dia = step(abs(fract(q.x * 1.6) - .5) + abs(fract(q.y * 1.9) - .5), .3); col = mix(vec3(.085, .027, .022), mix(vec3(.036, .045, .075), vec3(.36, .25, .13), band), dia) * (.7 + .5 * texture2D(uNoise, f * 5.).r);
  }
  for (int i = 0; i < 6; i++) { if (uFire[i].y < -900.) continue; vec3 d = uFire[i].xyz - vW; float r = length(d), a = max(0., 1. - r / uFire[i].w); lit += col * vec3(1., .52, .22) * 3.2 * mix(.3, 1., uLamps) * a * a * (max(dot(nW, d) / max(r, .01) * .75 + .25, 0.) + .35 * max(-nW.y, 0.)) / (1. + r * r * .12) * (1. + .05 * sin(uTime * 2.3 + float(i) * 4.)); }
  lit += col * skyLight(vec3(0., 1., 0.)) * (.45 * max(-nW.y, 0.) + .16 * (1. - abs(nW.y))); // light thrown back from the floor
  if (k != 14 && k != 13 && k != 15 && k != 19) lit += col * vec3(2.3, 1.45, .7) * min(uLit, 1.) + mix(pow(col / max(max(col.r, max(col.g, col.b)), .01), vec3(1.25)), vec3(1., .8, .55), .32) * .72 * max(uLit - 1., 0.); // above 1: strokes of a word, which must be readable against anything
  if (k != 14 && k != 13 && k != 19) { col *= 1. + .5 * uPick; lit += col * vec3(1.1, .78, .5) * uPick; }
  if (!gl_FrontFacing) { nW = vec3(0., 1., 0.); wet = 0.; lit = vec3(0.); col = vec3(.3, .27, .235) * (.7 + .6 * texture2D(uNoise, vW.xz * .4).r); }
  diffuseColor.rgb = col;`;

/** How warm the piece you are looking at is. It comes up slowly, so that nothing flashes. */
export const chosen = { value: 1 };
/** `picked`: the piece you are looking at, a little warmer and brighter than the rest. */
/** How far the lights of a goal have come up: 0 to 1. */
export const shining = { value: 1 };
/** For pieces that form words. */
export const written = { value: 1.4 };
/** `lit`: a piece that is lit up for a goal. Everything else has its lamps turned down. */
export const built = (p: Pictures, picked = false, lit: boolean | { value: number } = false) => solid(SURFACE, { uWall: { value: p.wall }, uRock: { value: p.rock }, uRoof: { value: p.roof }, uSoil: { value: p.soil }, uPick: picked ? chosen : { value: 0 }, uLit: lit === true ? shining : lit || { value: 0 }, uFire: fires.uFire }, {}, "attribute float mark;");
