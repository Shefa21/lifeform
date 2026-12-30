// Light and mist shared by every surface, so the whole valley sits in the same evening.
import { Color, CustomBlending, DoubleSide, MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4, type IUniform, type Material, type Texture } from "three";

/** The last two are carried along: they light the ground around the place you are visiting. */
export const LAMPS = 8;
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);

export const air = {
  uTime: { value: 0 },
  uThick: { value: 0 }, // 0 is a clear evening. Scrolling will raise this until places disappear
  uSky: { value: 0.33 },
  uSunDir: { value: v3(-0.9, 0.29, 0.3).normalize() },
  uSunCol: { value: new Color(2.5, 1.12, 0.66) },
  uGlowDir: { value: v3(-0.98, 0, -0.17).normalize() },
  uHazeCool: { value: new Color(0.088, 0.108, 0.172) },
  uHazeWarm: { value: new Color(0.4, 0.245, 0.2) },
  uSH: { value: Array.from({ length: 9 }, () => v3(0, 0, 0)) },
  uLamp: { value: Array.from({ length: LAMPS }, () => new Vector4(0, -999, 0, 1)) },
  uLampCol: { value: Array.from({ length: LAMPS }, () => new Color(0, 0, 0)) },
  uNoise: { value: null as Texture | null },
  uCalm: { value: 0 }, // 1 on weak phones: plain mist, no glow in the air
  uDawn: { value: 0 }, // 1 is the first light of the first day, 0 the evening of a year that is well on its way
  uDay: { value: 0 }, uNight: { value: 0 }, // 1 around noon, and 1 under the stars
  uVisit: { value: new Vector4(9999, 0, 9999, 0) }, // where the trees being visited stand: they are drawn whole, so their pictures step aside
  uCut: { value: 0.06 }, // how much of a leaf's soft edge is kept. Without smoothing, edges are cut hard
  uFine: { value: 0.002 }, // how wide the thinnest leaf is drawn, for each metre away from you
} satisfies Record<string, IUniform>;

export const AIR = /* glsl */ `
uniform float uTime, uThick, uSky, uCalm, uCut, uDawn, uDay, uNight;
uniform vec3 uSunDir, uSunCol, uGlowDir, uHazeCool, uHazeWarm;
uniform vec3 uSH[9];
uniform vec4 uLamp[${LAMPS}];
uniform vec3 uLampCol[${LAMPS}];
uniform sampler2D uNoise;
// The measured light of a real dusk sky, arriving at a surface facing n
vec3 skyLight(vec3 n){
  vec3 c = .886227*uSH[0] + 1.023328*(uSH[1]*n.y + uSH[2]*n.z + uSH[3]*n.x) + .858086*(uSH[4]*n.x*n.y + uSH[5]*n.y*n.z + uSH[7]*n.x*n.z)
    + uSH[6]*(.743125*n.z*n.z - .247708) + .429043*uSH[8]*(n.x*n.x - n.y*n.y);
  c = max(c, vec3(.02)) * uSky / 3.14159;
  if (uDawn > 0.) c = mix(c, mix(vec3(.13, .105, .095), vec3(.2, .225, .29), n.y * .5 + .5) + vec3(.5, .25, .13) * pow(max(dot(n, normalize(uGlowDir + vec3(0., .25, 0.))), 0.), 2.), uDawn);
  c = mix(c, mix(vec3(.17, .17, .15), vec3(.4, .47, .58), n.y * .5 + .5), uDay);
  return c * mix(vec3(1.), vec3(.13, .19, .34), uNight);
}
// Warm pools around windows and lamps. thin: how much light passes through (petals, leaves, paper)
vec3 lampLight(vec3 p, vec3 n, float thin){
  vec3 s = vec3(0.);
  if (p.z > -28. || p.z < -175.) return s;
  for (int i = 0; i < ${LAMPS}; i++) {
    if (uLamp[i].y < -900.) continue;
    vec3 d = uLamp[i].xyz - p; float r = length(d), a = max(0., 1. - r / uLamp[i].w), k = dot(n, d) / max(r, .01);
    s += uLampCol[i] * a * a * mix(max(k * .8 + .2, 0.), abs(k) * .5 + .5, thin) / (1. + r * r * .05);
  }
  return s;
}
float through(float a, float b){ float d = b - a; return abs(d) < .002 ? exp(-a) : (exp(-a) - exp(-b)) / d; }
float sheet(float from, float to, float y, float w){ float d = to - from; return abs(d) < .5 ? exp(-pow((from - y) / w, 2.)) : abs(atan((to - y) / w * 1.6) - atan((from - y) / w * 1.6)) * w * .72 / abs(d); }
vec3 airAt(vec3 c, vec3 p){
  vec3 v = p - cameraPosition; float L = length(v); vec3 d = v / L; float y0 = max(cameraPosition.y, 0.), y1 = max(p.y, 0.);
  float glow = max(dot(normalize(vec3(d.x, 0., d.z)), uGlowDir), 0.); glow *= glow * exp(-max(d.y, 0.) * 2.5);
  float haze = L * .000185 * through(y0 / 1500., y1 / 1500.);
  float n1 = .5, n2 = .55;
  if (uCalm < .5) {
  vec2 q = p.xz * .0042, m = (cameraPosition.xz + v.xz * .55) * .0075;
  n1 = texture2D(uNoise, q + vec2(uTime * .0011, 0.)).r * .6 + texture2D(uNoise, m - vec2(uTime * .0017, uTime * .0006)).g * .55;
  n2 = texture2D(uNoise, p.xz * .0016 + vec2(uTime * .0006, .3)).b;
  }
  float low = min(L, 330.) * .0046 * through(y0 / 7., y1 / 7.) * smoothstep(.4, .88, n1) * 2.6 * smoothstep(20., 130., L);
  float band = min(L, 1500.) * (.0026 * sheet(y0, y1, 26., 8.) + .0019 * sheet(y0, y1, 118., 20.)) * smoothstep(.4, .7, n2) * 2.4 * smoothstep(120., 420., L);
  float thick = uThick * (1. + 1.7 * uThick * uThick) * L * (.02 * through(y0 / 40., y1 / 40.) + .004) * (.6 + n1 * .8);
  vec3 hazeCol = mix(uHazeCool, uHazeWarm, glow), mistCol = hazeCol * 1.3 + .012;
  c = mix(hazeCol, c, exp(-haze));
  c = mix(mistCol, c, exp(-low - band - thick));
  if (L > 38. && uCalm < .5) for (int i = 0; i < ${LAMPS - 2}; i++) { // damp air glows around windows and lamps
    vec3 to = uLamp[i].xyz - cameraPosition; float t = dot(to, d); vec3 miss = to - d * min(t, L); float r2 = dot(miss, miss);
    c += uLampCol[i] * .017 * (.5 + n1) * uLamp[i].w * .06 / (1. + r2 * 34. / (uLamp[i].w * uLamp[i].w)) * smoothstep(-14., 6., L - t);
  }
  return c;
}
// The sky just before the sun: gold where it will rise, rose above it, then the last blue of the night
vec3 firstLight(vec3 n){
  float up = max(n.y, 0.), toward = max(dot(normalize(vec3(n.x, 0., n.z) + 1e-5), uGlowDir), 0.), near = pow(toward, 3.);
  vec3 c = mix(vec3(.46, .4, .43), vec3(.2, .27, .42), smoothstep(.0, .36, up)); c = mix(c, vec3(.1, .155, .3), smoothstep(.25, .95, up));
  c = mix(c, vec3(.86, .5, .42), exp(-up * 7.) * (.35 + .65 * near)); c = mix(c, vec3(1.5, .86, .42), exp(-up * 13.) * near * near);
  return c + vec3(1.2, .62, .26) * exp(-up * 24.) * pow(toward, 26.) * .9;
}
vec3 noon(vec3 n, float veil){
  float up = max(n.y, 0.); vec3 c = mix(vec3(.52, .62, .74), vec3(.13, .26, .52), smoothstep(0., .6, up));
  return mix(c, vec3(.95, .95, .97) * (.75 + .3 * up), smoothstep(.42, .85, veil) * .8);
}
vec3 stars(vec3 n){
  vec2 q = vec2(atan(n.x, -n.z), asin(clamp(n.y, -1., 1.))) * 95., c = floor(q); float r = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453), s = fract(r * 91.7);
  vec2 at = vec2(fract(r * 17.3), fract(r * 53.9)) * .6 + .2; return vec3(.8, .88, 1.) * step(.93, r) * smoothstep(.16 + s * .1, .0, length(fract(q) - at)) * (.12 + s * s * .9) * smoothstep(.04, .3, n.y);
}
vec3 tilt(vec3 n, vec3 p, float h, float k){ // bump from a height
  vec3 dx = dFdx(p), dy = dFdy(p), a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a);
  return normalize(abs(det) * n - k * sign(det) * (dFdx(h) * a + dFdy(h) * b));
}
`;

// A solid surface: receives real shadows, sky light, lamp light and mist.
// \`surface\` is GLSL that may change: diffuseColor, nW (normal), shade (0..1 open sky), sunny (0..1 direct evening sun), wet (0..1), lit (light of its own).
// If it reads vM, it is told where it is on the shape: vL in the shape's own frame, vS its size, and vM in metres along and across the face
export function solid(surface: string, uniforms: Record<string, IUniform> = {}, extra: ConstructorParameters<typeof MeshLambertMaterial>[0] = {}, attributes = "") {
  const m = new MeshLambertMaterial({ color: "#ffffff", ...extra });
  m.fog = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, uniforms);
    const own = surface.includes("vM"), varyings = "varying vec3 vW, vNW;\n" + (own ? "varying vec3 vL, vS; varying vec2 vM;\n" : "") + attributes.replace(/attribute (\w+) (\w+);/g, "varying $1 v_$2;");
    s.vertexShader = varyings + "\n" + attributes + "\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 wp = vec4(transformed, 1.); vec3 wn = objectNormal;
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
      #endif
      vW = (modelMatrix * wp).xyz; vNW = mat3(modelMatrix) * wn;
      ${own ? `vL = position; vS = vec3(1.);
      #ifdef USE_INSTANCING
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      #endif
      vec3 side = abs(normal); vec2 face = side.y > .6 ? vS.xz : side.x > .6 ? vS.zy : vS.xy; vM = face.y > face.x ? uv.yx * face.yx : uv * face;` : ""}
      ${attributes.replace(/attribute \w+ (\w+);/g, "v_$1 = $1;")}`);
    s.fragmentShader = varyings + "\n" + Object.entries(uniforms).map(([k, u]) => `uniform ${(u.value as Texture)?.isTexture ? "sampler2D" : typeof u.value === "number" ? "float" : "vec4"} ${k}${Array.isArray(u.value) ? `[${u.value.length}]` : ""};`).join("\n") + AIR + s.fragmentShader
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 nW = normalize((vec4(normal, 0.) * viewMatrix).xyz); float shade = 1., sunny = 0., wet = 0.; vec3 lit = vec3(0.);
        ${surface}
        normal = normalize((viewMatrix * vec4(nW, 0.)).xyz);`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= shade; reflectedLight.indirectDiffuse += lit;
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (skyLight(nW) * shade + lampLight(vW, nW, 0.) + uSunCol * max(dot(nW, uSunDir), 0.) * sunny);
        if (wet > 0.) { vec3 e = normalize(vW - cameraPosition), r = reflect(e, nW); float f = .03 + .3 * pow(1. - max(dot(-e, nW), 0.), 4.);
          reflectedLight.indirectDiffuse += wet * f * shade * (skyLight(r) * 2.4 * smoothstep(-.05, .5, r.y) + uHazeWarm * .5 * pow(max(dot(r, uGlowDir), 0.), 4.)); }`)
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n gl_FragColor.rgb = airAt(gl_FragColor.rgb, vW);");
  };
  m.customProgramCacheKey = () => surface + attributes;
  return m;
}

// Leaves, needles, grass, petals. Thin, two-sided, moved by the wind. Not lit by the shadow map: their own shade is stored in colour.
// Geometry carries: position, normal, uv, color (tint x shade). Without a map, uv.x says how far the instance tint applies and uv.y how far up it is.
export function foliage(opts: { map?: Texture; normals?: Texture; flat?: boolean; thin?: number; tone?: number; sway?: number; gloss?: number; capture?: "colour" | "normal" }) {
  const m = new ShaderMaterial({
    side: DoubleSide,
    defines: { ...(opts.map ? { MAPPED: 1 } : {}), ...(opts.flat ? { FLAT: 1 } : {}), ...(opts.capture ? { [opts.capture === "colour" ? "CAPTURE_COLOUR" : "CAPTURE_NORMAL"]: 1 } : {}) },
    uniforms: { ...air, uMap: { value: opts.map ?? null }, uNormals: { value: opts.normals ?? null }, uThin: { value: opts.thin ?? 0.5 }, uTone: { value: opts.tone ?? 1 }, uSway: { value: opts.sway ?? 0 }, uGloss: { value: opts.gloss ?? 0 }, uKeyDir: key.dir, uKeyCol: key.col },
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute vec4 aux; // aux: instance tint, then evening sun
      attribute vec3 edge, along; uniform float uFine;
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vAux; varying vec3 vR, vF;
      uniform float uTime, uSway; uniform vec4 uVisit;
      void main(){
        vUv = uv; vC = color; vAux = aux;
        #ifdef FLAT
          vec3 c = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz, f = cameraPosition - c; f.y = 0.; f = normalize(f);
          vec3 r = vec3(f.z, 0., -f.x); float w = length(instanceMatrix[0].xyz), h = length(instanceMatrix[1].xyz), pick = floor(fract(aux.x * 91.7) * 4.), turn = step(.5, fract(aux.x * 37.3));
          vR = r * (turn > .5 ? -1. : 1.); vF = f; vN = f;
          vW = c + r * position.x * w + vec3(0., position.y * h, 0.);
          if (distance(c.xz, uVisit.xy) < .3 || distance(c.xz, uVisit.zw) < .3) vW = c;
          vUv = vec2((mix(uv.x, 1. - uv.x, turn) + pick) / 4., uv.y);
        #else
          vec4 p = vec4(position, 1.); vec3 n = normal;
          #ifdef USE_INSTANCING
            p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
          #endif
          vW = (modelMatrix * p).xyz; vN = normalize(mat3(modelMatrix) * n);
          #ifndef MAPPED
            vUv.y = 1.; // how much of its drawn width is really there
            // A blade thinner than a dot of the screen would break into sparks. It is drawn one dot wide instead, and darker by as much
            if (dot(edge, edge) > 0.) {
              mat3 m = mat3(modelMatrix);
              #ifdef USE_INSTANCING
                m = m * mat3(instanceMatrix);
              #endif
              vec3 half0 = m * edge, eye = cameraPosition - vW, s = cross(m * along, eye); float far = length(eye), least = .5 * uFine * far, l = length(s);
              if (l > .0001) { s /= l; float w = dot(half0, s); if (abs(w) < least) { vW += s * (w < 0. ? -least : least) - half0; vUv.y = abs(w) / least; vC *= mix(.6, 1., vUv.y); } }
            }
          #endif
          float up = position.y; vW.xz += uSway * up * up * vec2(sin(uTime * 1.1 + vW.x * .35 + vW.z * .2) + .4 * sin(uTime * 2.7 + vW.x * 2.1), .6 * sin(uTime * .9 + vW.z * .5));
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW, vN, vC; varying vec2 vUv; varying vec4 vAux; varying vec3 vR, vF;
      uniform sampler2D uMap, uNormals; uniform float uThin, uGloss, uTone; uniform vec3 uKeyDir, uKeyCol;
      ${AIR}
      void main(){
        vec3 n = normalize(vN), c = vC; float a = 1., thin = uThin;
        #ifdef MAPPED
          vec4 t = texture2D(uMap, vUv); a = t.a;
          #ifdef FLAT
            vec2 dx = dFdx(vUv) * vec2(2048., 1024.), dy = dFdy(vUv) * vec2(2048., 1024.); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy))));
            a *= 1. + lod * .22; t.rgb *= t.rgb;
            vec3 k = texture2D(uNormals, vUv).xyz * 2. - 1.; n = normalize(vR * k.x + vec3(0., 1., 0.) * k.y + vF * max(k.z, .1));
          #endif
          #ifdef FLAT
            a *= smoothstep(4., 9., distance(cameraPosition, vW));
          #endif
          a = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.);
          if (a < uCut) discard;
          c *= mix(vec3(dot(t.rgb, vec3(.3, .6, .1))), t.rgb, .74); // evening takes the colour out of leaves
        #else
          c *= mix(vec3(1.), vAux.rgb, vUv.x);
          if (!gl_FrontFacing) n = -n;
        #endif
        #ifdef CAPTURE_COLOUR
          if (a < .5) discard; gl_FragColor = vec4(sqrt(c), 1.); return;
        #endif
        #ifdef CAPTURE_NORMAL
          if (a < .5) discard; gl_FragColor = vec4(n * .5 + .5, 1.); return;
        #endif
        #ifdef MAPPED
          #ifdef FLAT
            c *= mix(.6, 1.25, vAux.x) * mix(vec3(.85, 1., 1.02), vec3(1.25, 1.05, .7), vAux.y);
          #else
            c *= vAux.rgb;
          #endif
        #endif
        vec3 e = normalize(vW - cameraPosition);
        float facing = dot(n, uKeyDir), s = dot(n, uSunDir);
        vec3 light = skyLight(n) * .95 + uKeyCol * (max(facing * .7 + .3, 0.) * .9 + thin * .5 * max(-facing, 0.)) + uSunCol * vAux.a * (max(s * .75 + .25, 0.) + thin * .3 * max(-s, 0.)) + lampLight(vW, n, .35 + thin * .6);
        c *= uTone; vec3 col = c * light;
        col += c * thin * uHazeWarm * 1.3 * pow(max(dot(e, uGlowDir), 0.), 2.); // sky shining through from behind
        #ifdef MAPPED
          float full = 1.;
        #else
          float full = vUv.y; // a blade seen from its edge does not shine
        #endif
        if (uGloss > 0.) col += full * full * uGloss * skyLight(reflect(e, n)) * pow(1. - max(dot(-e, n), 0.), 4.);
        gl_FragColor = vec4(airAt(col, vW), a);
      }`,
  });
  m.alphaToCoverage = !!opts.map && !opts.capture;
  if (opts.map && !opts.flat) Object.assign(m, { map: opts.map, alphaTest: 0.45 }); // lets shadows follow the cut-out
  return m;
}

// The brightest part of the sky, treated as one very soft light: from the left in the evening, from behind the far shore at first light
export const key = { dir: { value: v3(-0.84, 0.5, 0.2).normalize() }, col: { value: new Color(0.5, 0.4, 0.42) } };

export const over = (m: Material) => Object.assign(m, { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });

const DAY = { glow: v3(-0.5, 0, 0.86), cool: new Color(0.36, 0.44, 0.55), warm: new Color(0.5, 0.52, 0.54), sun: new Color(1.5, 1.42, 1.28), key: v3(-0.5, 0.8, 0.34), keyCol: new Color(1.45, 1.36, 1.2) };
const NIGHT = { glow: v3(0.6, 0, -0.8), cool: new Color(0.014, 0.021, 0.045), warm: new Color(0.022, 0.03, 0.058), sun: new Color(0.1, 0.13, 0.22), key: v3(0.5, 0.7, 0.3), keyCol: new Color(0.075, 0.1, 0.17) };
const LIGHTS = {
  evening: { glow: v3(-0.98, 0, -0.17), cool: new Color(0.088, 0.108, 0.172), warm: new Color(0.4, 0.245, 0.2), sun: 1, key: v3(-0.84, 0.5, 0.2), keyCol: new Color(0.5, 0.4, 0.42) },
  dawn: { glow: v3(-0.36, 0, -0.93), cool: new Color(0.25, 0.262, 0.33), warm: new Color(0.7, 0.44, 0.33), sun: 0, key: v3(-0.62, 0.42, -0.66), keyCol: new Color(0.62, 0.42, 0.32) },
};
/** The first days are seen at first light. As days gather, the light moves on to the evening. */
export const dawnOf = (days: number) => { const t = Math.min(1, Math.max(0, (days - 1) / 58)); return 1 - t * t * (3 - 2 * t); };
/** The four lights of a day. Chosen by the clock, never by what was logged. */
export type Hour = "morning" | "day" | "evening" | "night";
export function setHour(h: Hour) {
  setDawn(h === "morning" ? 1 : 0);
  air.uDay.value = h === "day" ? 1 : 0; air.uNight.value = h === "night" ? 1 : 0;
  const l = h === "day" ? DAY : h === "night" ? NIGHT : null; if (!l) return;
  air.uGlowDir.value.copy(l.glow).normalize(); air.uHazeCool.value.copy(l.cool); air.uHazeWarm.value.copy(l.warm); air.uSunCol.value.copy(l.sun);
  key.dir.value.copy(l.key).normalize(); key.col.value.copy(l.keyCol);
}
export function setDawn(k: number) {
  const { evening: e, dawn: d } = LIGHTS;
  air.uDawn.value = k; air.uDay.value = air.uNight.value = 0;
  air.uGlowDir.value.lerpVectors(e.glow, d.glow, k).normalize();
  air.uHazeCool.value.lerpColors(e.cool, d.cool, k); air.uHazeWarm.value.lerpColors(e.warm, d.warm, k);
  air.uSunCol.value.setRGB(2.5, 1.12, 0.66).multiplyScalar(e.sun + (d.sun - e.sun) * k);
  key.dir.value.lerpVectors(e.key, d.key, k).normalize(); key.col.value.lerpColors(e.keyCol, d.keyCol, k);
}
