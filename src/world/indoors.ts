// Lamplight and materials for the inside of the library. Everything is measured in the hall's own metres.
import { ShaderMaterial, Vector3, type IUniform, type Texture } from "three";
import { air } from "./air";

export const HANGING: [number, number, number][] = [[-6, 5.2, 0], [0, 5.2, 0], [6, 5.2, 0]];
export const DESK: [number, number, number][] = [[-6.25, 1.72, 0.1], [2.08, 1.72, -0.1], [8.3, 1.72, 0]];
const LIGHTS = [...HANGING.map((p) => [...p, 11]), ...DESK.map((p) => [...p, 1.5])];

/** A soft light carried by whoever is looking at one book. In the hall's own metres. */
export const hand = { uEye: { value: new Vector3() }, uHand: { value: 0 }, /** 1 while there is no roof: light from the sky, and no lamps yet. */ uOpen: { value: 0 } };

const LIGHT = /* glsl */ `
const vec4 lights[${LIGHTS.length}] = vec4[](${LIGHTS.map((l) => `vec4(${l.map((v) => v.toFixed(3)).join()})`).join()});
uniform float uTime, uHand, uOpen, uLamps, uLit; uniform sampler2D uNoise; uniform vec3 uEye, uPane, uOpenSky;
// Lamps, a little light thrown back from floor and wood, and the sky through the windows
vec3 lampsAt(vec3 p, vec3 n){
  vec3 c = mix(vec3(.12, .072, .04), vec3(.085, .064, .052), n.y * .5 + .5);
  c += uPane * (.5 + .9 * uPane.g) * (max(n.z * -.6 + .4, 0.) * smoothstep(-6., 5., p.z) + .16 * smoothstep(-1., 7., p.y + n.y * 2.) + .06);
  if (uOpen > .5) c = (mix(vec3(.17, .15, .14), vec3(.46, .46, .54), n.y * .5 + .5) + vec3(.2, .16, .13) * max(-n.x, 0.)) * uOpenSky;
  else for (int i = 0; i < ${LIGHTS.length}; i++) { vec3 d = lights[i].xyz - p; float r2 = dot(d, d), k = dot(n, d) / sqrt(r2);
    float flame = 1. + .035 * sin(uTime * (2.1 + float(i) * .37) + float(i) * 9.) * sin(uTime * 1.3 + float(i));
    c += vec3(1., .5, .2) * lights[i].w * mix(.45, 1., uLamps) * flame * max(k * .82 + .18, 0.) / (1.2 + r2 * (i < 3 ? .8 : 2.6)); }
  if (uHand > 0.) { vec3 d = uEye + vec3(0., .35, 0.) - p; float r2 = dot(d, d); c += vec3(1., .66, .38) * 1.5 * uHand * max(dot(n, d) / sqrt(r2) * .8 + .2, 0.) / (.8 + r2 * 1.1); }
  return c;
}
vec3 shine(vec3 p, vec3 n, vec3 e, float hard){ // lamps seen in polished surfaces
  if (uOpen > .5) return vec3(0.);
  vec3 c = vec3(0.), r = reflect(e, n);
  for (int i = 0; i < ${LIGHTS.length}; i++) { vec3 d = lights[i].xyz - p; float r2 = dot(d, d); c += vec3(1., .56, .26) * lights[i].w * pow(max(dot(r, d / sqrt(r2)), 0.), hard) / (1. + r2 * .25); }
  return c;
}
float n2(vec2 p){ return texture2D(uNoise, p).r; }
// Wood: long fibres along q.x, slow bands across
vec3 grain(vec2 q, vec3 dark, vec3 light){
  float a = n2(q * vec2(.045, .9)), b = n2(q * vec2(.16, 3.7) + .3), c = n2(q * vec2(.02, .21) + .7);
  return mix(dark, light, clamp(a * .55 + b * .45 + (c - .5) * .5, 0., 1.)) * (1. - .35 * smoothstep(.62, .75, b));
}
`;

/** `surface` may change: col, n (normal), shade (0..1 how open the spot is), gloss, hard */
export function indoor(surface: string, uniforms: Record<string, IUniform> = {}) {
  return new ShaderMaterial({
    side: 2, uniforms: { uTime: air.uTime, uNoise: air.uNoise, uEye: hand.uEye, uHand: hand.uHand, uOpen: hand.uOpen, uPane: air.uPane, uLamps: air.uLamps, uOpenSky: air.uOpenSky, uLit: { value: 0 }, ...uniforms },
    vertexShader: `varying vec3 vP, vN, vL, vS; varying vec2 vUv; varying float vMark; varying vec3 vE; attribute float mark;
      #ifdef USE_INSTANCING_COLOR
        varying vec3 vTint;
      #endif
      void main(){ vec4 p = vec4(position, 1.); vec3 n = normal; vL = position; vUv = uv; vMark = mark; vS = vec3(1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); n = mat3(instanceMatrix) * (n / (vS * vS));
      #endif
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #endif
      vP = p.xyz; vN = n; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
    fragmentShader: `varying vec3 vP, vN, vL, vS; varying vec2 vUv; varying float vMark; varying vec3 vE;
      #if defined(USE_INSTANCING_COLOR) || defined(USE_COLOR)
        varying vec3 vTint;
      #else
        const vec3 vTint = vec3(1.);
      #endif
      ${LIGHT} ${Object.entries(uniforms).filter(([k]) => k !== "uLit").map(([k, u]) => `uniform ${(u.value as Texture)?.isTexture ? "sampler2D" : typeof u.value === "number" ? "float" : "vec3"} ${k};`).join("\n")}
      void main(){ vec3 p = vP, n = normalize(vN), e = normalize(vP - vE); if (dot(n, e) > 0.) n = -n; vec3 col = vec3(.5); float shade = 1., gloss = 0., hard = 24.;
        ${surface}
        vec3 c = col * lampsAt(p, n) * shade; if (gloss > 0.) c += gloss * shade * shine(p, n, e, hard) * (.25 + .75 * pow(1. - max(dot(-e, n), 0.), 3.));
        c += col * vec3(1.9, 1.3, .75) * uLit * shade;
        gl_FragColor = vec4(c, 1.); }`,
  });
}

export const stoneWall = (wall: Texture) => indoor(`
  vec2 q = abs(n.z) > .5 ? vP.xy : vP.zy; vec4 t = texture2D(uWall, q / 4.6); float g = dot(t.rgb, vec3(.33));
  col = mix(t.rgb, vec3(g) * vec3(1., .93, .83), .6) * 1.15 + .02; vec3 dx = dFdx(vP), dy = dFdy(vP); n = normalize(n - (dFdx(g) * normalize(dx + 1e-5) + dFdy(g) * normalize(dy + 1e-5)) * .8);
  shade = mix(.55, 1., smoothstep(.5, 1.6, vP.y)) * mix(1., .5, smoothstep(6., 10., vP.y));`, { uWall: { value: wall } });

export const roofWood = () => indoor(`
  vec2 q = abs(n.x) > .5 ? vP.zy : vec2(vP.x, vP.y + vP.z); col = grain(q, vec3(.035, .02, .011), vec3(.12, .072, .04)); float board = abs(fract(q.y / .24) - .5); col *= .55 + .45 * smoothstep(.0, .06, .5 - board); shade = .8;`);

/** Shelves, tables, chairs. Fibres run along the longest side of each face. */
export const furniture = () => indoor(`
  vec3 a = abs(n); vec2 q = a.y > .5 ? vP.xz : a.x > .5 ? vP.yz : vP.yx; if (vMark > .5) q = q.yx;
  col = grain(q + vMark * 3.7, vec3(.045, .022, .01), vec3(.2, .105, .05)); gloss = .05; hard = 18.;
  float inCase = step(1.86, abs(vP.z)) * step(vP.y, 3.7), row = fract((vP.y - .84) / .385);
  shade = mix(1., mix(1., .4, smoothstep(.25, 1., row)), inCase * step(.5, a.x)) * (inCase > 0. && a.y > .5 ? .5 : 1.) * mix(.45, 1., smoothstep(.5, .9, vP.y));`);

export const floorBoards = () => indoor(`
  float w = .21, i = floor(vP.z / w), at = vP.x + n2(vec2(i * .137, .5)) * 9., j = floor(at / 2.6); vec2 f = vec2(fract(at / 2.6) * 2.6, fract(vP.z / w) * w);
  float edge = min(min(f.y, w - f.y), min(f.x, 2.6 - f.x) * .6); vec3 one = grain(vec2(vP.x, vP.z) + vec2(i * 1.7, j * 2.3), vec3(.05, .026, .013), vec3(.17, .095, .05)) * (.72 + .56 * n2(vec2(i, j) * .173));
  col = one * smoothstep(.0, .006, edge); gloss = .16 * smoothstep(.002, .01, edge) * (.6 + .6 * n2(vP.xz * .3)); hard = 34.;
  shade = mix(1., .42, smoothstep(1.7, 2.6, abs(vP.z)) * smoothstep(1.3, .5, abs(fract((vP.x + 4.17 + .1) / 4.17 + .5) - .5) * 4.17));
  // A long woven runner down the middle
  vec2 r = vec2(vP.x + .4, vP.z); vec2 b = vec2(9.6, .86) - abs(r); float in_ = min(b.x, b.y);
  if (in_ > 0.) { float band = step(in_, .1) + step(.15, in_) * step(in_, .19), dia = abs(fract(r.x / .7) - .5) + abs(r.y / .7), fig = step(abs(dia - .42), .05) + step(dia, .16);
    col = mix(vec3(.105, .026, .024), vec3(.03, .036, .06), clamp(band, 0., 1.)); col = mix(col, vec3(.34, .22, .1), clamp(fig, 0., 1.) * .7 * step(.19, in_)); col *= .72 + .5 * n2(vP.xz * 9.) ; gloss = 0.; shade = 1.; }`);

/** Cloth and leather. The tint is the cloth, and gilt lines cross the spine. vL is the book's own box, spine towards -x. */
export const bookCloth = (lit?: IUniform) => indoor(`
  float y = vL.y + .5, spine = smoothstep(-.3, -.42, vL.x), kind = fract(vTint.r * 91.7 + vTint.g * 37.3), h = y * vS.y;
  col = vTint * (.8 + .4 * n2(vL.yz * vec2(3., .6) + kind * 7.)); gloss = .035 + .05 * step(.5, kind); hard = 14.;
  float pages = step(.94, abs(n.y)) * step(-.4, vL.x) * step(abs(vL.z), .4); // paper seen from above
  vec3 paper = vec3(.62, .52, .38) * (.7 + .3 * step(.5, fract(vL.z * 26.)));
  float d1 = kind < .33 ? .14 : .1, d2 = kind < .66 ? .8 : .86, thin = .0016;
  float line = step(abs(h - d1 * vS.y), thin) + step(abs(h - d2 * vS.y), thin) + step(.4, kind) * step(abs(h - (d2 - .05) * vS.y), thin);
  float plate = step(.55, fract(kind * 7.)) * step(.56, y) * step(y, .74);
  col = mix(col, vec3(.05, .028, .02), plate * spine * .85); col = mix(col, vec3(.72, .47, .18), clamp(line, 0., 1.) * spine); gloss += clamp(line, 0., 1.) * spine * .5;
  float word = plate * spine * step(.35, n2(vec2(floor(y * 90.) * .13 + kind, floor(vL.z * 14.) * .21))) * step(abs(fract(y * 14.) - .5), .2) * step(abs(vL.z), .3); col = mix(col, vec3(.6, .42, .2), word);
  col = mix(col, paper, pages);
  float row = fract((vP.y - .86) / .385); shade = mix(1., .4, smoothstep(.45, .95, row)) * mix(.45, 1., smoothstep(.5, .34, abs(vL.z))) * mix(.35, 1., smoothstep(.35, -.4, vL.x));`, lit ? { uLit: lit } : {});
