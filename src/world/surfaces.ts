// What the solid things are made of, and the lake.
import { DataTexture, DoubleSide, LinearFilter, Plane, PlaneGeometry, RedFormat, ShaderMaterial, Vector3, Vector4, type Material, type Texture } from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { AIR, air, over, solid } from "./air";
import { CONTACT, LIFE } from "./plan";

export type Pictures = Record<"rock" | "moss" | "soil" | "pebbles" | "wall" | "roof" | "bark" | "foliage" | "sky" | "ripples" | "noise" | "stonesColour" | "stonesNormal" | "landNormal" | "landCover", Texture>;

/** `grown`: soft shadows under things, and how green the ground is around the lake. They change with the entries while the material stays, because preparing it again freezes the page.
 * `v_grow`: how far each range of mountains has risen here. */
export const grown: Record<"uContact" | "uGreen", { value: Texture | null }> = { uContact: { value: null }, uGreen: { value: null } };
export const land = (p: Pictures) => solid(/* glsl */ `
  float R = length(vW.xz), far = smoothstep(205., 330., R), y = vW.y;
  vec3 macro = texture2D(uNoise, vW.xz * .011).rgb, patchy = texture2D(uNoise, vW.xz * .12).rgb;
  vec3 cover = vec3(0.); vec2 lf = (vW.xz - uGreenAt.xy) / uGreenAt.zw;
  float green0 = lf.x > 0. && lf.x < 1. && lf.y > 0. && lf.y < 1. ? texture2D(uGreen, lf).r : 1., life = smoothstep(.04, .5, green0 + (patchy.g - .5) * .5 * (1. - green0)), up = v_grow.x;
  if (far > 0.) {
    vec2 at = v_fan.xy, at2 = vec2(1. - v_fan.x, v_grow.w); vec3 k = texture2D(uFanNormal, at).xyz; cover = texture2D(uFanCover, at).rgb;
    if (v_grow.y > .01) { vec3 k2 = texture2D(uFanNormal, at2).xyz, c2 = texture2D(uFanCover, at2).rgb; if (v_grow.z < 0.) { k = vec3(1. - k2.x, k2.yz); cover = c2; up = v_grow.y; } }
    vec2 s = (k.xy - .5) * 2. * up;
    nW = normalize(mix(nW, vec3(s.x, sqrt(max(.02, 1. - dot(s, s))), s.y), far * (1. - step(.001, v_fan.z)) * mix(.4, 1., smoothstep(.55, .95, up))));
    shade = mix(1., smoothstep(.1, .95, k.z), far * up); cover *= far * up;
  }
  float steep = sqrt(max(0., 1. - nW.y * nW.y)) / max(nW.y, .05), size = mix(6., 62., far);
  vec3 b = pow(abs(nW), vec3(3.)); b /= b.x + b.y + b.z;
  vec4 rk = vec4(.3, .3, .3, .6); // on level ground near you there is no rock to see
  if (far > 0. || steep > .4) rk = texture2D(uRock, vW.zy / size) * b.x + texture2D(uRock, vW.xy / size) * b.z + texture2D(uRock, vW.xz / size) * b.y;
  if (far < 1. && steep > .5) { // close cliffs: a second, larger layer breaks up the pattern
    vec4 r2 = texture2D(uRock, vW.zy * vec2(.8, 1.) / 19. + .37) * b.x + texture2D(uRock, vW.xy * vec2(.8, 1.) / 19. + .37) * b.z + texture2D(uRock, vW.zx / 19.) * b.y;
    rk = mix(rk, vec4(r2.rgb * (.55 + rk.a * .75), mix(r2.a, rk.a, .4)), .68 * (1. - far)); rk.rgb *= mix(.62, 1.12, macro.g);
  }
  float grey = dot(rk.rgb, vec3(.33));
  vec3 cliff = mix(rk.rgb, vec3(grey) * vec3(1., .97, .93), .3 + .5 * far); float h = rk.a;
  if (far > 0.) {
    float bed = y + vW.x * .11 - vW.z * .05 + (texture2D(uNoise, vW.xz * .0004).r - .5) * 260.;
    cliff *= mix(1., mix(.62, 1.35, texture2D(uNoise, vec2(bed * .0042, .37)).g), far);
  }
  float line = 330. + (macro.r - .5) * 40. + (texture2D(uNoise, vW.xz * .0013).g - .5) * 330.;
  float green = smoothstep(70., -90., y - line) * smoothstep(1.7, .75, steep + (rk.a - .75) * 1.2);
  vec3 floorCol = mix(vec3(.026, .034, .017), vec3(.075, .082, .036), smoothstep(.45, .8, macro.g));
  vec3 earth = mix(vec3(.15, .118, .09), vec3(.235, .19, .148), macro.g * .7 + patchy.b * .3);
  vec3 col = mix(cliff, floorCol, green * far); col = mix(col, earth, far * smoothstep(.42, .06, up + (macro.b - .5) * .16));
  if (far < 1.) {
    vec4 ms = texture2D(uMoss, vW.xz / 2.7), so = texture2D(uSoil, vW.xz / 2.3), pb = texture2D(uPebbles, mat2(.8, .6, -.6, .8) * vW.xz / 1.25 + macro.rg * .4), pb2 = texture2D(uPebbles, mat2(.34, -.94, .94, .34) * vW.xz / 2.1); pb = mix(pb, pb2, smoothstep(-.12, .12, pb2.a - pb.a + patchy.g - .5)); pb.rgb *= .6 + .9 * patchy.r;
    float d = R / 60.; vec4 ms2 = texture2D(uMoss, vW.zx / 11.3); ms.rgb = mix(ms.rgb, ms2.rgb, clamp(d, .25, .8));
    ms.rgb = mix(vec3(dot(ms.rgb, vec3(.3, .6, .1))), ms.rgb, .72) * mix(vec3(.3, .37, .27), vec3(.56, .54, .4), smoothstep(.3, .7, macro.g)) * mix(.72, 1.2, texture2D(uNoise, vW.xz * .031).b);
    float wp = smoothstep(.34, .06, y + (patchy.r - .5) * .34) * 1.6, ws = smoothstep(.5, .72, patchy.g * .55 + macro.b * .5) * 1.1 + smoothstep(.75, .25, y) * .55; ws *= mix(1., .3, smoothstep(14., 46., R)); float wr = smoothstep(.72, 1.5, steep + (patchy.g - .5) * .7) * 1.5;
    // Where nothing has grown yet: dry earth, with a paler crust and fine cracks. Rock stays covered: from afar its dark patches look like bushes
    float bare = 1. - life; wr *= mix(.2, 1., life); vec3 crust = mix(so.rgb * vec3(1.02, .96, .88), earth * (.55 + so.a * .75), .62) * mix(1.5, 1.05, wp);
    vec4 a = vec4(ms.a + .35 - bare * 2., so.a + ws * life - .15 + bare * .55, pb.a + wp - .5, rk.a + wr - .6); float top = max(max(a.x, a.y), max(a.z, a.w)) - .14; a = max(a - top, 0.); a /= dot(a, vec4(1.));
    vec3 nearCol = ms.rgb * a.x + mix(so.rgb * mix(.6, .4, smoothstep(9., 24., R)), crust, bare) * a.y + pb.rgb * mix(.34, .28, smoothstep(9., 24., R)) * a.z + cliff * a.w; h = mix(dot(a, vec4(ms.a, so.a, pb.a, rk.a)), h, far);
    nearCol *= mix(1., mix(1., .5, life), smoothstep(60., 110., R));
    col = mix(nearCol, col, far);
    nW = tilt(nW, vW, h, .085 * (1. - far) * smoothstep(60., 8., R) + .0001);
    wet = (1. - far) * smoothstep(.26, .02, y + (patchy.b - .5) * .12);
    col *= mix(1., .42, wet); col *= mix(vec3(1.), vec3(.55, .75, .68), smoothstep(0., -.35, y));
    wet *= .8 * smoothstep(-.02, .03, y);
    vec2 q = (vW.xz - uNear.xy) / uNear.zw, t = (vW.xz - uTable.xy) / uTable.zw;
    if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) shade *= texture2D(uContact, vec2(q.x * .5, q.y)).r;
    if (t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) shade *= texture2D(uContact, vec2(t.x * .5 + .5, t.y)).r;
  }
  if (far > 0.) {
    float sn = smoothstep(.2, .46, cover.r + (rk.a - .76) * 1.9 + (macro.b - .5) * .25) * far * smoothstep(190., 380., y);
    nW = tilt(nW, vW, h * mix(1., .3, sn), 24. * far); shade *= mix(mix(1., smoothstep(.5, .95, rk.a) * .75 + .35, 1. - sn), 1., green);
    col = mix(col, vec3(.74, .78, .86), sn); sunny = cover.b;
  }
  diffuseColor.rgb = col;`,
  { uRock: { value: p.rock }, uMoss: { value: p.moss }, uSoil: { value: p.soil }, uPebbles: { value: p.pebbles }, uFanNormal: { value: p.landNormal }, uFanCover: { value: p.landCover }, uContact: grown.uContact, uNear: { value: new Vector4(...CONTACT.near) }, uTable: { value: new Vector4(...CONTACT.table) }, uGreen: grown.uGreen, uGreenAt: { value: new Vector4(LIFE.x, LIFE.z, LIFE.w, LIFE.d) } }, {}, "attribute vec3 fan; attribute vec4 grow;");

/** Plain grey, for everything whose look is not approved yet. It still sits in the same light and mist. */
/** For a building that is still rising: nothing above `top`, and the cut looks like the top of the wall. */
export function unfinished(m: Material, top: number | null) { if (top === null) return m; m.side = DoubleSide; m.clippingPlanes = [new Plane(new Vector3(0, -1, 0), top)]; m.clipShadows = true; return m; }
const TOP = "if (!gl_FrontFacing) { nW = vec3(0., 1., 0.); wet = 0.; diffuseColor.rgb = vec3(.3, .27, .235) * (.7 + .6 * texture2D(uNoise, vW.xz * .4).r); }";
export const clay = (tone: number) => solid(`diffuseColor.rgb *= uClay * vec3(1., .985, .96); ${TOP}`, { uClay: { value: tone } });
/** The piece you are looking at: paler, with a little warm light of its own. */
export const bright = () => solid("diffuseColor.rgb = vec3(.95, .74, .48); shade = 1.5; diffuseColor.rgb *= .75 + max(0., .5 - nW.y) * .4;");
/** The whole ground in grey, darker under water. */
export const greyLand = () => solid("diffuseColor.rgb = mix(vec3(.2), vec3(.36), smoothstep(-.4, .3, vW.y)) * mix(1., 1.7, smoothstep(300., 700., vW.y)); if (v_fan.x < -1.) discard;", {}, {}, "attribute vec3 fan;");
export const greyWater = () => solid("diffuseColor.rgb = vec3(.13, .145, .165); nW = vec3(0., 1., 0.);");

const FRAME = "vec3 T = abs(nW.y) > .97 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), nW)), B = cross(nW, T); vec2 q = vec2(dot(vW, T), dot(vW, B));";
export const masonry = (p: Pictures, tile: number) => solid(/* glsl */ `
  ${FRAME}
  vec4 w = texture2D(uWall, q / uTile); vec3 big = texture2D(uNoise, q * .045).rgb, fine = texture2D(uNoise, q * .9).rgb;
  float streak = texture2D(uNoise, vec2(q.x * .21, q.y * .018)).g;
  vec3 cut = mix(vec3(.2, .188, .165), vec3(.36, .34, .295), fine.r * .6 + big.g * .4);
  vec3 col = mix(w.rgb * vec3(.86, .82, .76), cut, v_mark);
  col *= mix(.55, 1.12, streak) * mix(.75, 1.15, big.r);
  float damp = smoothstep(5.5, .3, vW.y + big.b * 3.); col = mix(col, col * vec3(.42, .5, .32), damp * .75);
  col = mix(col, vec3(.05, .065, .025), smoothstep(.55, .8, big.g + (nW.y > .6 ? .35 : 0.)) * .5 * (1. - smoothstep(9., 14., vW.y)));
  wet = smoothstep(.45, .05, vW.y) * .7; col *= mix(1., .45, wet);
  nW = tilt(nW, vW, mix(w.a, fine.r * .25, v_mark), .16); ${TOP}
  diffuseColor.rgb = col;`, { uWall: { value: p.wall }, uTile: { value: tile } }, {}, "attribute float mark;");
export const slate = (p: Pictures) => solid(/* glsl */ `
  ${FRAME}
  vec4 w = texture2D(uRoof, q / 5.2); vec3 big = texture2D(uNoise, q * .05).rgb, one = texture2D(uNoise, q * .23).rgb;
  vec3 col = pow(w.rgb, vec3(1.35)) * vec3(.42, .45, .52) * mix(.55, 1.4, one.g); col = mix(col, vec3(.07, .08, .035) * (.6 + w.a), smoothstep(.52, .78, big.g) * .65);
  wet = .16 * smoothstep(.3, .7, big.b); nW = tilt(nW, vW, w.a, .11); diffuseColor.rgb = col; ${TOP}`, { uRoof: { value: p.roof } });
export const bark = (p: Pictures, tint = new Vector4(0.24, 0.26, 0.27, 1.7)) => solid(/* glsl */ `
  ${FRAME}
  vec4 w = texture2D(uBark, q / uTint.w); diffuseColor.rgb = pow(w.rgb, vec3(1.2)) * uTint.rgb * mix(.35, 1.3, smoothstep(.55, .95, w.a)); nW = tilt(nW, vW, w.a, .16); shade = .8;`, { uBark: { value: p.bark }, uTint: { value: tint } });
export const timber = (p: Pictures) => solid(/* glsl */ `
  ${FRAME}
  vec4 w = texture2D(uBark, q.yx * vec2(.9, .22)); diffuseColor.rgb = mix(vec3(.07, .05, .034), vec3(.15, .11, .075), w.a) * (.7 + .6 * texture2D(uNoise, q * .7).r);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .47, .42), v_mark);`, { uBark: { value: p.bark } }, {}, "attribute float mark;");
export const boulder = (p: Pictures) => solid(/* glsl */ `
  vec3 one = texture2D(uNoise, vW.xz * .37).rgb; float g = dot(diffuseColor.rgb, vec3(.33));
  vec3 col = mix(diffuseColor.rgb, vec3(g) * vec3(.98, 1., 1.03), .55) * mix(.8, 1.3, one.r);
  col = mix(col, vec3(.045, .062, .02) * (1. + g * 5.), smoothstep(.45, .85, nW.y * .6 + one.g * .6) * smoothstep(.25, .6, vW.y) * .8);
  wet = smoothstep(.3, .06, vW.y + (one.b - .5) * .16); col *= mix(1.15, .34, wet); wet *= 1.5;
  float rim = smoothstep(.022, .0, abs(vW.y - .012 - .008 * sin(uTime * .8 + vW.x * 3.))); col += vec3(.05, .056, .066) * rim * step(vW.z, -3.); shade = mix(.4, 1., smoothstep(-.6, .4, nW.y)) * smoothstep(-.3, .22, vW.y + .12);
  diffuseColor.rgb = col;`, {}, { map: p.stonesColour, normalMap: p.stonesNormal });

// Lit windows: a warm room seen through old glass. uv is in metres on the wall
export const panes = (top: number | null = null) => {
  const m = new ShaderMaterial({
    side: 2, transparent: true, uniforms: { ...air, uTop: { value: top ?? 999 } },
    vertexShader: "varying vec3 vW, vNW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vNW = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vW, vNW; varying vec2 vUv; uniform float uTop; ${AIR}
      void main(){
        if (vW.y > uTop) discard;
        vec2 q = vUv; float room = texture2D(uNoise, floor(vW.xz * .16) * .137).r;
        float shelf = smoothstep(.12, .2, fract(q.y / .52)), book = texture2D(uNoise, vec2(floor(q.x / .07) * .031, floor(q.y / .52) * .17)).g;
        float lamp = exp(-pow((q.y - 3.1) * .42, 2.)), up = smoothstep(9.5, 1.5, q.y);
        if (dot(normalize(vNW), cameraPosition - vW) < 0.) { // from within, the last blue of the evening
          vec2 lead = abs(fract(vec2(q.x + q.y, q.x - q.y) / .42) - .5); float line = smoothstep(.02, .06, min(lead.x, lead.y));
          gl_FragColor = vec4(mix(vec3(.004), vec3(.075, .1, .17) * (.5 + .5 * smoothstep(1., 9., q.y)) * (.75 + .5 * room), line), 1.); return; }
        vec3 c = mix(vec3(1., .38, .09), vec3(1., .6, .24), lamp) * (.38 + 1.15 * lamp + .35 * up);
        c *= mix(1., .55 + .6 * book, shelf * .55 * smoothstep(6.5, 4., q.y)) * (.72 + .5 * room);
        vec2 g = abs(fract(vec2(q.x + q.y, q.x - q.y) / .42) - .5); c *= mix(.62, 1., smoothstep(.0, .06, min(g.x, g.y)));
        gl_FragColor = vec4(airAt(c * 3.1, vW), smoothstep(5., 17., distance(cameraPosition, vW)));
      }`,
  });
  return m;
};
// Paper lamps: brightest in the middle, deeper colour where the paper turns away
export const paper = (top: { value: number } = { value: 999 }) => new ShaderMaterial({
  uniforms: { ...air, uTop: top },
  vertexShader: `varying vec3 vW, vNW, vP; void main(){ vP = position; vec4 w = vec4(position, 1.); vec3 n = normal;
    #ifdef USE_INSTANCING
      w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
    #endif
    w = modelMatrix * w; vW = w.xyz; vNW = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vW, vNW, vP; uniform float uTop; ${AIR}
    void main(){ if (vP.y > uTop) discard; float k = max(dot(normalize(vNW), normalize(cameraPosition - vW)), 0.), rib = .86 + .14 * smoothstep(.1, .3, abs(fract(vP.y * 4.) - .5));
      gl_FragColor = vec4(airAt(mix(vec3(.95, .25, .045), vec3(2.7, 1.12, .34), k * k) * rib * (1. - .25 * vP.y), vW), 1.); }`,
});

export const dome = (sky: Texture) => new ShaderMaterial({
  side: 1, depthWrite: false, uniforms: { ...air, uDome: { value: sky } },
  vertexShader: "varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }",
  fragmentShader: `varying vec3 d; uniform sampler2D uDome; ${AIR}
    void main(){ vec3 n = normalize(d); float across = degrees(atan(n.x, -n.z)) / 112. + .5; vec2 u = vec2(1. - abs(mod(across, 2.) - 1.), degrees(asin(clamp(n.y, 0., 1.))) / 72.);
      vec3 t = pow(texture2D(uDome, clamp(u, .002, .998)).rgb, vec3(2.2)), c = t / max(1. - t, .02);
      float l = dot(c, vec3(.3, .6, .1)); c = max(mix(vec3(l), c, .86), 0.); c = pow(c, vec3(1.45)) * mix(vec3(1.1, .95, .86), vec3(.4, .55, .72), smoothstep(.02, .42, n.y)) * uSky * 1.25;
      if (uDawn > 0.) { float veil = dot(t, vec3(.33)); c = mix(c, firstLight(n) * (.86 + .5 * smoothstep(.25, .8, veil)), uDawn); }
      // The same fog as on the ground, thinner straight up
      float glow = max(dot(normalize(vec3(n.x, 0., n.z)), uGlowDir), 0.); glow *= glow * exp(-max(n.y, 0.) * 2.5);
      c = mix(mix(uHazeCool, uHazeWarm, glow) * 1.3 + .012, c, exp(-uThick * (1. + 1.7 * uThick * uThick) * 5. / (max(n.y, 0.) * 6. + .35)));
      gl_FragColor = vec4(c, 1.); }`,
});

const depth = (a: Uint8Array, nx: number, nz: number) => { const t = new DataTexture(a as Uint8Array<ArrayBuffer>, nx, nz, RedFormat); t.minFilter = t.magFilter = LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };

export function lake(p: Pictures, deep: [Uint8Array, Uint8Array], size: number, every: number) {
  const m = new Reflector(new PlaneGeometry(1400, 1400), {
    textureWidth: size, textureHeight: size, clipBias: 0.002, multisample: size > 700 ? 2 : 0,
    shader: {
      name: "Lake", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: "uniform mat4 textureMatrix; varying vec4 u; varying vec3 vW; void main(){ u = textureMatrix * vec4(position,1.); vW = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.); }",
      fragmentShader: `uniform sampler2D tDiffuse, uRipples, uShallow, uDeep; varying vec4 u; varying vec3 vW; ${AIR}
        void main(){
          vec3 v = cameraPosition - vW; float L = length(v); vec3 e = v / L;
          vec2 a = (vW.xz - vec2(-10., -24.)) / vec2(20., 22.), b = (vW.xz - vec2(-90., -410.)) / vec2(180., 400.);
          float deep = (texture2D(uDeep, b).r - .502) * 4., close = (texture2D(uShallow, a).r - .502) * 4.;
          vec2 edge = smoothstep(vec2(0.), vec2(.06), a) * smoothstep(vec2(0.), vec2(.06), 1. - a); deep = mix(deep, close, edge.x * edge.y);
          // Two sets of ripples cross each other; wind reaches some parts of the lake and not others
          float wind = smoothstep(.3, .75, texture2D(uNoise, vW.xz * vec2(.006, .016) + uTime * .0016).r);
          vec2 r1 = texture2D(uRipples, vW.xz * .085 + uTime * vec2(.006, .011)).rg - .502, r2 = texture2D(uRipples, vW.zx * .31 - uTime * vec2(.013, .008)).rg - .502, r3 = texture2D(uRipples, vW.xz * .021 + uTime * .0022).rg - .502;
          float near = 1. / (1. + L * .03);
          vec2 n = (r1 * .55 + r2 * .85 * near + r3 * .5) * mix(.4, 1.2, wind) * smoothstep(-.02, .5, deep);
          vec3 N = normalize(vec3(n.x * .3, 1., n.y * .3)); float f = .02 + .98 * pow(1. - max(dot(N, e), 0.), 5.); f = mix(f, .93, smoothstep(60., 300., L) * .3);
          vec2 q = u.xy / u.w + vec2(n.x * .03, n.y * .075) * mix(1., .4, smoothstep(10., 150., L)); float s = (.0016 + .0036 * wind) * (.45 + 1.1 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453));
          vec3 c = texture2D(tDiffuse, q).rgb * .28;
          c += (texture2D(tDiffuse, q + vec2(0., s)).rgb + texture2D(tDiffuse, q - vec2(0., s)).rgb) * .2 + (texture2D(tDiffuse, q + vec2(0., s * 2.4)).rgb + texture2D(tDiffuse, q - vec2(0., s * 2.4)).rgb) * .16;
          float body = 1. - exp(-max(deep, 0.) * 1.5); vec3 inside = vec3(.022, .036, .03) * skyLight(vec3(0., 1., 0.)) * 3.;
          // Foam and wet film where small waves meet the shore
          float lap = sin(uTime * .8 + texture2D(uNoise, vW.xz * .09).r * 16.) * .018, lace = texture2D(uNoise, vW.xz * 1.9 + n * .6).g * .6 + texture2D(uNoise, vW.xz * 5.3 - n).r * .5;
          float foam = smoothstep(.075, .01, abs(deep - .035 + lap)) * smoothstep(.5, .72, lace) * .5 * edge.x * edge.y;
          vec3 col = c * f * .96 + inside * body * (1. - f); float al = f + (1. - f) * body;
          col = mix(col, skyLight(vec3(0., 1., 0.)) * .8, foam); al = mix(al, 1., foam);
          float on = smoothstep(-.03, .02, deep); vec3 seen = airAt(col / max(al, .001), vW);
          gl_FragColor = vec4(seen * al * on, al * on);
        }`,
    },
  });
  const mat = m.material as ShaderMaterial;
  Object.assign(mat.uniforms, air, { uRipples: { value: p.ripples }, uShallow: { value: depth(deep[0], 128, 140) }, uDeep: { value: depth(deep[1], 150, 330) } });
  over(mat); mat.depthWrite = false;
  m.rotation.x = -Math.PI / 2; m.position.z = -500;
  const draw = m.onBeforeRender;
  let n = 0;
  m.onBeforeRender = (...a) => { if (n < 4 || n % every === 0) draw.apply(m, a); n++; }; // on weak phones the mirror is refreshed every other frame, but never missing at the start
  return m;
}
