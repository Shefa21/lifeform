// Turns the CC0 originals (see docs/ASSETS.md) into small files for the World.
//   node scripts/world/assets.mjs <folder with the originals>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
const SRC = process.argv[2] + "/", OUT = "public/world/";
const said = (n) => (i) => console.log(n, (i.size / 1024) | 0, "K");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Surfaces: colour, with the height of the surface kept in the alpha channel (never below half, so colour survives)
async function surface(name, out, size, { tint = [1, 1, 1], grey = 0, lift = 1 } = {}) {
  const c = await sharp(SRC + name + "_diff.jpg").resize(size, size).removeAlpha().raw().toBuffer(), h = await sharp(SRC + name + "_disp.jpg").resize(size, size).extractChannel(0).normalise().raw().toBuffer(), b = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) { const l = c[i * 3] * 0.3 + c[i * 3 + 1] * 0.59 + c[i * 3 + 2] * 0.11; for (let k = 0; k < 3; k++) b[i * 4 + k] = clamp((c[i * 3 + k] * (1 - grey) + l * grey) * tint[k] * lift, 0, 255); b[i * 4 + 3] = 128 + (h[i] >> 1); }
  await sharp(b, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 80, alphaQuality: 85, effort: 5 }).toFile(OUT + out).then(said(out));
}

// Foliage: whole boughs and leaf clusters, put together from scanned twigs and leaves
async function foliage() {
  const cut = async (d, a, box) => { const alpha = await sharp(SRC + a).resize(1024, 1024).extractChannel(0).raw().toBuffer(), col = await sharp(SRC + d).resize(1024, 1024).removeAlpha().raw().toBuffer(), b = Buffer.alloc(1024 * 1024 * 4); for (let i = 0; i < 1024 * 1024; i++) { b[i * 4] = col[i * 3]; b[i * 4 + 1] = col[i * 3 + 1]; b[i * 4 + 2] = col[i * 3 + 2]; b[i * 4 + 3] = alpha[i]; } const [l, t, r, m] = box.map((v) => Math.round(v * 1024)); return sharp(b, { raw: { width: 1024, height: 1024, channels: 4 } }).extract({ left: l, top: t, width: r - l, height: m - t }).png().toBuffer(); };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const fd = "fir_tree_01_twig_diff.jpg", fa = "fir_tree_01_twig_alpha.png";
  const twigs = await Promise.all([[0.29, 0.38, 0.655, 0.785], [0.645, 0.03, 0.935, 0.38], [0.19, 0.03, 0.43, 0.31], [0.63, 0.44, 0.955, 0.84]].map((b) => cut(fd, fa, b)));
  const ld = "tree_small_02_leaves_diff.jpg", la = "tree_small_02_leaves_alpha.png";
  const leaves = await Promise.all([[0.03, 0.04, 0.21, 0.15], [0.24, 0.26, 0.37, 0.37], [0.05, 0.31, 0.22, 0.42], [0.25, 0.4, 0.43, 0.51], [0.26, 0.52, 0.43, 0.64], [0.07, 0.75, 0.24, 0.87], [0.27, 0.76, 0.43, 0.88]].map((b) => cut(ld, la, b)));
  const S = 512, tiles = [];
  const place = async (list, img, x, y, size, angle, shade, tone = [1, 1, 1], anchor = 0.5) => { // anchor: how far along the sprite its foot sits
    const w = Math.max(4, Math.round(size)), im = sharp(img).resize({ height: w }).linear([shade * tone[0], shade * tone[1], shade * tone[2], 1], [0, 0, 0, 0]);
    const { data, info } = await sharp(await im.png().toBuffer()).rotate(angle, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
    const a = (angle * Math.PI) / 180, ox = Math.sin(a) * w * anchor, oy = -Math.cos(a) * w * anchor;
    let left = Math.round(x + ox - info.width / 2), top = Math.round(y + oy - info.height / 2), el = 0, et = 0, ew = info.width, eh = info.height;
    if (left < 0) { el = -left; ew += left; left = 0; } if (top < 0) { et = -top; eh += top; top = 0; } ew = Math.min(ew, S - left); eh = Math.min(eh, S - top);
    if (ew < 2 || eh < 2) return;
    list.push({ input: await sharp(data).extract({ left: el, top: et, width: ew, height: eh }).png().toBuffer(), left, top });
  };
  for (let v = 0; v < 2; v++) { // fir boughs, foot at the bottom
    const l = [{ input: Buffer.from(`<svg width="${S}" height="${S}"><path d="M256 510 Q${250 + v * 14} 300 256 40" stroke="#33281d" stroke-width="7" fill="none"/></svg>`), left: 0, top: 0 }];
    for (let i = 0; i < 19; i++) { const t = i / 19, y = 470 - t * 375, reach = (1 - t * 0.72) * (0.72 + rnd() * 0.42) * (t < 0.12 ? 0.75 : 1); for (const s of [-1, 1]) await place(l, twigs[(rnd() * 4) | 0], 256, y + rnd() * 12, 196 * reach, s * (64 - t * 26 + (rnd() - 0.5) * 16), 0.72 + rnd() * 0.5); }
    await place(l, twigs[0], 256, 118, 122, 0, 1.12);
    tiles.push(await sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(l).png().toBuffer());
  }
  for (let v = 0; v < 2; v++) { // leaf clusters
    const l = []; let sticks = "";
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, d = 90 + rnd() * 120; sticks += `<path d="M256 256 Q${256 + Math.cos(a + 0.3) * d * 0.5} ${256 + Math.sin(a + 0.3) * d * 0.5} ${256 + Math.cos(a) * d} ${256 + Math.sin(a) * d}" stroke="#3a3024" stroke-width="3" fill="none"/>`; }
    l.push({ input: Buffer.from(`<svg width="${S}" height="${S}">${sticks}</svg>`), left: 0, top: 0 });
    for (let i = 0; i < 135; i++) { const a = rnd() * 6.28, d = Math.pow(rnd(), 0.62) * 205 * (0.75 + 0.25 * Math.sin(a * 3 + v * 2)), k = 0.55 + 0.6 * (i / 135) + rnd() * 0.15; await place(l, leaves[(rnd() * leaves.length) | 0], 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 32 + rnd() * 16, rnd() * 360, k, [1, 0.96, 0.66], 0); }
    tiles.push(await sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(l).png().toBuffer());
  }
  const all = await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(tiles.map((input, i) => ({ input, left: (i % 2) * S, top: (i >> 1) * S }))).raw().toBuffer();
  // Colour bleeds past every edge so that no dark rim shows when it is far away
  const W = 1024, px = Float32Array.from(all); let level = { w: W, d: px }; const stack = [];
  for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) px[i * 4 + k] *= px[i * 4 + 3] / 255;
  while (level.w > 1) { stack.push(level); const w = level.w >> 1, d = new Float32Array(w * w * 4); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) d[(y * w + x) * 4 + k] = (level.d[(y * 2 * level.w + x * 2) * 4 + k] + level.d[(y * 2 * level.w + x * 2 + 1) * 4 + k] + level.d[((y * 2 + 1) * level.w + x * 2) * 4 + k] + level.d[((y * 2 + 1) * level.w + x * 2 + 1) * 4 + k]) / 4; level = { w, d }; }
  const done = Buffer.alloc(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; let a = px[o + 3] / 255, c = [px[o], px[o + 1], px[o + 2]]; for (let s = 1; s < stack.length && a < 0.98; s++) { const L = stack[s], q = ((y >> s) * L.w + (x >> s)) * 4, la2 = L.d[q + 3] / 255, need = (1 - a) * Math.min(1, la2 * 2); if (la2 > 0.004) { for (let k = 0; k < 3; k++) c[k] += (L.d[q + k] / la2) * need; a += need; } } for (let k = 0; k < 3; k++) done[o + k] = clamp(c[k] / Math.max(a, 0.01), 0, 255); done[o + 3] = all[o + 3]; }
  await sharp(done, { raw: { width: W, height: W, channels: 4 } }).webp({ quality: 82, alphaQuality: 90, exact: true, effort: 5 }).toFile(OUT + "foliage.webp").then(said("foliage.webp"));
}

// Scanned stones, simplified for a phone. Fine detail stays in their normal picture.
async function stones() {
  const { MeshoptSimplifier: M } = await import(process.env.MESHOPT ? pathToFileURL(path.resolve(process.env.MESHOPT)).href : "meshoptimizer"); await M.ready;
  const out = [];
  for (const [set, name, pick] of [[0, "rock_moss_set_01", [0, 1, 3, 4]], [1, "rock_moss_set_02", [0, 1, 4, 5]]]) {
    const g = JSON.parse(fs.readFileSync(SRC + name + ".gltf")), bin = fs.readFileSync(`${SRC}${name}__${name}.bin`), read = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType], n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * T.BYTES_PER_ELEMENT)); };
    for (const k of pick) {
      const p = g.meshes[k].primitives[0], pos = read(p.attributes.POSITION), uv = read(p.attributes.TEXCOORD_0), nor = read(p.attributes.NORMAL), idx = Uint32Array.from(read(p.indices));
      const [ix] = M.simplify(idx, pos, 3, 800 * 3, 0.05), [low] = M.simplify(ix, pos, 3, 130 * 3, 0.6), map = new Map(), P = [], U = [], N = [], I = []; let lo = [9, 9, 9], hi = [-9, -9, -9];
      for (const i of ix) { let j = map.get(i); if (j === undefined) { map.set(i, (j = P.length / 3)); for (let c = 0; c < 3; c++) { P.push(pos[i * 3 + c]); N.push(Math.round(nor[i * 3 + c] * 127)); lo[c] = Math.min(lo[c], pos[i * 3 + c]); hi[c] = Math.max(hi[c], pos[i * 3 + c]); } U.push(Math.round(((uv[i * 2] % 1) + 1) % 1 * 512 + set * 512), Math.round((((uv[i * 2 + 1] % 1) + 1) % 1) * 512)); } I.push(j); }
      const half = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2; // one unit is half its width
      out.push({ p: P.map((v, i) => Math.round(((v - (lo[i % 3] + hi[i % 3]) / 2) / half) * 4096)), n: N, u: U, i: I, low: Array.from(low, (v) => map.get(v)) }); console.log("stone", name, k, I.length / 3, low.length / 3, "triangles");
    }
  }
  fs.writeFileSync(OUT + "stones.json", JSON.stringify(out)); console.log("stones.json", (fs.statSync(OUT + "stones.json").size / 1024) | 0, "K");
  for (const kind of ["diff", "nor_gl"]) await sharp({ create: { width: 1024, height: 512, channels: 3, background: "#888" } }).composite(await Promise.all([1, 2].map(async (s, i) => ({ input: await sharp(`${SRC}rock_moss_set_0${s}__rock_moss_set_0${s}_${kind}_1k.jpg`).resize(512, 512).toBuffer(), left: i * 512, top: 0 })))).webp({ quality: 84, smartSubsample: true }).toFile(OUT + `stones-${kind === "diff" ? "colour" : "normal"}.webp`).then(said("stones " + kind));
}

// Sky: the slice that can be seen, plus the light of the whole dome as nine numbers
async function sky() {
  const b = fs.readFileSync(SRC + "belfast_sunset_puresky.hdr"); let p = 0; const line = () => { let s = ""; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; }; while (line() !== ""); const [, H, W] = line().match(/-Y (\d+) \+X (\d+)/).map(Number), d = new Float32Array(W * H * 3), row = new Uint8Array(W * 4);
  for (let y = 0; y < H / 2; y++) { p += 4; for (let c = 0; c < 4; c++) { let x = 0; while (x < W) { let n = b[p++]; if (n > 128) { n -= 128; row.fill(b[p++], c * W + x, c * W + x + n); x += n; } else for (let i = 0; i < n; i++) row[c * W + x++] = b[p++]; } } for (let x = 0; x < W; x++) { const f = row[3 * W + x] ? Math.pow(2, row[3 * W + x] - 136) : 0, o = (y * W + x) * 3; d[o] = row[x] * f; d[o + 1] = row[W + x] * f; d[o + 2] = row[2 * W + x] * f; } }
  const mid = 172, wide = 112, tall = 72, w = 840, h = 540, img = Buffer.alloc(w * h * 3); // degrees; mirrored, so the sunset is on the left
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const az = mid + wide / 2 - (x / (w - 1)) * wide, el = tall * (1 - y / (h - 1)), fx = ((az + 360) % 360) / 360 * W, fy = Math.min(H / 2 - 1.01, ((90 - el) / 180) * H), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j; for (let c = 0; c < 3; c++) { const g = (a, e) => d[(e * W + (a % W)) * 3 + c], q = (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; img[(y * w + x) * 3 + c] = Math.round(255 * Math.pow(q / (1 + q), 1 / 2.2)); } }
  await sharp(img, { raw: { width: w, height: h, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(OUT + "sky.webp").then(said("sky.webp"));
  const sh = Array.from({ length: 9 }, () => [0, 0, 0]);
  for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const el = Math.PI / 2 - ((y + 0.5) / H) * Math.PI, az = ((mid - ((x + 0.5) / W) * 360) * Math.PI) / 180, X = Math.sin(az) * Math.cos(el), Y = Math.sin(el), Z = -Math.cos(az) * Math.cos(el), dw = Math.cos(el) * (Math.PI / H) * 4 * ((2 * Math.PI) / W) * 4, o = (y * W + x) * 3, col = y < H / 2 ? [d[o], d[o + 1], d[o + 2]] : [0.075, 0.08, 0.07]; const B = [0.282095, 0.488603 * Y, 0.488603 * Z, 0.488603 * X, 1.092548 * X * Y, 1.092548 * Y * Z, 0.315392 * (3 * Z * Z - 1), 1.092548 * X * Z, 0.546274 * (X * X - Y * Y)]; B.forEach((v, k) => col.forEach((c, q) => (sh[k][q] += Math.min(c, 6) * v * dw))); }
  fs.writeFileSync(OUT + "sky.json", JSON.stringify(sh.map((v) => v.map((n) => +n.toFixed(4))))); console.log("sky light", JSON.stringify(sh[0]));
}

// Small tiling pictures: water ripples, and soft noise for mist
async function noise() {
  const n = 512, waves = []; let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) { const f = 2 + Math.pow(r(), 1.6) * 38, a = (r() - 0.5) * 2.4 + 1.57; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.28, 1 / Math.pow(f, 1.15)]); }
  const b = Buffer.alloc(n * n * 3); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let dx = 0, dy = 0; for (const [kx, ky, ph, a] of waves) { const c = Math.cos(((kx * x + ky * y) / n) * 6.28318 + ph) * a; dx += c * kx; dy += c * ky; } b[(y * n + x) * 3] = clamp(128 + dx * 8.5, 0, 255); b[(y * n + x) * 3 + 1] = clamp(128 + dy * 8.5, 0, 255); b[(y * n + x) * 3 + 2] = 255; }
  await sharp(b, { raw: { width: n, height: n, channels: 3 } }).webp({ quality: 88 }).toFile(OUT + "ripples.webp").then(said("ripples"));
  const N = 256, lat = Array.from({ length: 4096 }, r), at = (x, y, q, o) => lat[(((x % q) + q) % q) + ((((y % q) + q) % q) * q + o * 977) % 4000 % 4096] ?? 0, fb = (u, v, o0) => { let t = 0, a = 0.5; for (let o = 0; o < 5; o++) { const q = 4 << o, x = u * q, y = v * q, i = x | 0, j = y | 0, f = x - i, g = y - j, a1 = f * f * (3 - 2 * f), b1 = g * g * (3 - 2 * g); t += a * ((at(i, j, q, o + o0) * (1 - a1) + at(i + 1, j, q, o + o0) * a1) * (1 - b1) + (at(i, j + 1, q, o + o0) * (1 - a1) + at(i + 1, j + 1, q, o + o0) * a1) * b1); a *= 0.5; } return t; };
  const c = Buffer.alloc(N * N * 3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 3; k++) c[(y * N + x) * 3 + k] = clamp((fb(x / N, y / N, k * 7) - 0.2) * 1.7) * 255;
  await sharp(c, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 90, smartSubsample: true }).toFile(OUT + "noise.webp").then(said("noise"));
}
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[3];
if (only === "sky") await sky();
else if (only === "stones") await stones();
else await Promise.all([
  surface("aerial_rocks_02", "rock.webp", 1024, { grey: 0.35 }), surface("forrest_ground_01", "moss.webp", 1024, { tint: [0.92, 1, 0.85] }), surface("forest_ground_04", "soil.webp", 1024), surface("ganges_river_pebbles", "pebbles.webp", 1024, { grey: 0.15 }),
  surface("castle_wall_slates", "wall.webp", 1024, { grey: 0.25 }), surface("roof_slates_02", "roof.webp", 512, { grey: 0.6 }), surface("pine_bark", "bark.webp", 512), foliage(), stones(), sky(), noise(),
]);
