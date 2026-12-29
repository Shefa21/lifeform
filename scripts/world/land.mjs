// Carves the mountains once, on this computer, and saves them as images for the World.
//   node scripts/world/land.mjs [preview.jpg]
// Shape comes from src/world/terrain.ts. Rivers and rockfall then cut it, and shade, snow and evening sun are measured.
// Results are stored the way the viewer sees them: angle across, distance down.
import sharp from "sharp";
import { FAN, height, noise2, smooth, clamp } from "../../src/world/terrain.ts";

const OUT = process.env.OUT ?? "public/world/", CUT = +(process.env.CUT ?? 1), t0 = Date.now(), log = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1) + "s", s);
const X0 = -4380, Z0 = -5200, WX = 8760, WZ = 5220;

function sample(g, n, x, z) {
  const fx = clamp((x - X0) / g.dx, 0, n.x - 1.001), fz = clamp((z - Z0) / g.dx, 0, n.z - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * n.x + i, h = g.h;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n.x] * (1 - u) + h[k + n.x + 1] * u) * v;
}

// Order every cell from the outlets upward, so water always has somewhere to go
function route(h, nx, nz, fixed) {
  const N = nx * nz, to = new Int32Array(N).fill(-1), order = new Int32Array(N), seen = new Uint8Array(N), fill = new Float32Array(N);
  const heap = new Int32Array(N + 1); let size = 0, count = 0;
  const push = (c) => { let i = ++size; while (i > 1) { const p = i >> 1; if (fill[heap[p]] <= fill[c]) break; heap[i] = heap[p]; i = p; } heap[i] = c; };
  const pop = () => { const top = heap[1], c = heap[size--]; let i = 1; for (;;) { let k = i * 2; if (k > size) break; if (k < size && fill[heap[k + 1]] < fill[heap[k]]) k++; if (fill[heap[k]] >= fill[c]) break; heap[i] = heap[k]; i = k; } heap[i] = c; return top; };
  for (let c = 0; c < N; c++) { const x = c % nx, z = (c / nx) | 0; if (fixed[c] || !x || !z || x === nx - 1 || z === nz - 1) { fill[c] = h[c]; seen[c] = 1; push(c); } }
  while (size) {
    const c = pop(); order[count++] = c;
    const x = c % nx, z = (c / nx) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const k = b * nx + a; if (seen[k]) continue;
      seen[k] = 1; to[k] = c; fill[k] = Math.max(h[k], fill[c] + 1e-3); push(k);
    }
  }
  return { to, order, fill };
}

function carve(g, n, rounds, cut, back, talus) {
  const N = n.x * n.z, { h, dx } = g, target = Float32Array.from(h), fixed = new Uint8Array(N), area = new Float32Array(N);
  for (let c = 0; c < N; c++) { const x = X0 + (c % n.x) * dx, z = Z0 + ((c / n.x) | 0) * dx; if (h[c] < 12 || Math.hypot(x, z) < 190) fixed[c] = 1; }
  for (let it = 0; it < rounds; it++) {
    const { to, order } = route(h, n.x, n.z, fixed);
    area.fill(dx * dx);
    for (let i = N - 1; i >= 0; i--) { const c = order[i]; if (to[c] >= 0) area[to[c]] += area[c]; }
    for (let i = 0; i < N; i++) {
      const c = order[i], r = to[c]; if (r < 0 || fixed[c]) continue;
      const diagonal = Math.abs(c - r) !== 1 && Math.abs(c - r) !== n.x, k = (cut * Math.pow(area[c], 0.46)) / (dx * (diagonal ? 1.414 : 1));
      const base = h[c] + (target[c] - h[c]) * back;
      h[c] = Math.max(h[r] + 0.01, (base + k * h[r]) / (1 + k));
    }
    // Rock too steep to stand slides down
    for (let pass = 0; pass < 2; pass++) for (let c = n.x; c < N - n.x; c++) {
      if (fixed[c]) continue;
      for (const o of [1, n.x, n.x + 1, n.x - 1]) { const d = c + o; if (fixed[d]) continue; const len = dx * (o === 1 || o === n.x ? 1 : 1.414), diff = h[c] - h[d], m = talus * len; if (diff > m) { h[c] -= (diff - m) * 0.25; h[d] += (diff - m) * 0.25; } else if (-diff > m) { h[c] += (-diff - m) * 0.25; h[d] -= (-diff - m) * 0.25; } }
    }
  }
  return area;
}

// 1. Coarse shape, first carve
let n = { x: Math.round(WX / 12) + 1, z: Math.round(WZ / 12) + 1 }, g = { dx: 12, h: new Float32Array(n.x * n.z) };
for (let j = 0; j < n.z; j++) for (let i = 0; i < n.x; i++) g.h[j * n.x + i] = height(X0 + i * 12, Z0 + j * 12);
log("shaped");
carve(g, n, 46, 0.05 * CUT, 0.06, 2.3);
log("first carve");
// 2. Finer, with broken rock added, second carve
const m = { x: Math.round(WX / 5) + 1, z: Math.round(WZ / 5) + 1 }, f = { dx: 5, h: new Float32Array(m.x * m.z) };
const fbm = (x, z, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * (noise2(x, z) - 0.5); a *= 0.52; const q = 1.6 * x - 1.2 * z + 13.1; z = 1.2 * x + 1.6 * z + 7.7; x = q; } return s; };
for (let j = 0; j < m.z; j++) for (let i = 0; i < m.x; i++) {
  const x = X0 + i * 5, z = Z0 + j * 5, y = sample(g, n, x, z), high = smooth(30, 420, y);
  f.h[j * m.x + i] = y + fbm(x * 0.013, z * 0.013, 5) * (16 + 96 * high) * smooth(190, 420, Math.hypot(x, z)) * smooth(8, 40, y);
}
const area = carve(f, m, 9, 0.05 * CUT, 0.07, 2.8);
log("second carve");
const rib = (x, z, s) => { const w = fbm(x * 0.004, z * 0.004, 2) * 3; return Math.pow(1 - Math.abs(noise2(x * s + w, z * s * 0.55 - w) * 2 - 1), 3) - 0.25; }; // cracks and gullies in bare faces
// 3. Hard and soft beds: ledges that catch snow
for (let j = 0; j < m.z; j++) for (let i = 0; i < m.x; i++) {
  const c = j * m.x + i, x = X0 + i * 5, z = Z0 + j * 5, y = f.h[c], amount = smooth(200, 620, y) * smooth(300, 700, Math.hypot(x, z));
  if (!amount) continue;
  const bed = 34, q = (y + x * 0.11 - z * 0.05 + (noise2(x * 0.0031, z * 0.0031) - 0.5) * 150) / bed, t = q - Math.floor(q), hard = 0.35 + 0.65 * noise2(Math.floor(q) * 7.31, 3.7);
  f.h[c] = y + (smooth(0.12, 0.88, t) - t) * bed * 0.62 * hard * amount + fbm(x * 0.06, z * 0.06, 3) * 15 * amount - (rib(x, z, 0.0105) * 62 + rib(z + 900, x, 0.027) * 25) * amount;
}

// 4. Measure: slope, open sky, evening sun
const N = m.x * m.z, H = f.h, sun = [-0.9, 0.29, 0.3], len = Math.hypot(sun[0], sun[2]), lit = new Float32Array(N), sky = new Float32Array(N);
for (let j = 1; j < m.z - 1; j++) for (let i = 1; i < m.x - 1; i++) {
  const c = j * m.x + i, y = H[c]; let worst = 1;
  for (let s = 3; s < 900; s += 2 + s * 0.05) {
    const a = Math.round(i + (sun[0] / len) * s), b = Math.round(j + (sun[2] / len) * s); if (a < 0 || b < 0 || a >= m.x || b >= m.z) break;
    const over = (y + (sun[1] / len) * s * 5 - H[b * m.x + a]) / (s * 5); worst = Math.min(worst, 0.5 + over * 26); if (worst < 0) break;
  }
  lit[c] = clamp(worst);
  let open = 0;
  for (let d = 0; d < 8; d++) { const ax = Math.cos(d * 0.785), az = Math.sin(d * 0.785); let top = 0; for (const s of [2, 5, 11, 24, 50]) { const a = Math.round(i + ax * s), b = Math.round(j + az * s); if (a < 0 || b < 0 || a >= m.x || b >= m.z) break; top = Math.max(top, (H[b * m.x + a] - y) / (s * 5)); } open += 1 / (1 + top * top * 1.5); }
  sky[c] = open / 8;
}
log("measured");

// 5. Save in the viewer's fan
const at = (arr, x, z) => sample({ dx: 5, h: arr }, m, x, z), radius = (v) => FAN.near + (FAN.far - FAN.near) * Math.pow(v, FAN.bend);
async function fan(w, h, name, channels, fn, opts) {
  const b = Buffer.alloc(w * h * channels); let p = 0;
  for (let j = 0; j < h; j++) { const r = radius(j / (h - 1)); for (let i = 0; i < w; i++) { const a = -FAN.half + (2 * FAN.half * i) / (w - 1); for (const v of fn(Math.sin(a) * r, -Math.cos(a) * r)) b[p++] = v; } }
  const info = await sharp(b, { raw: { width: w, height: h, channels } }).webp(opts).toFile(OUT + name);
  log(`${name} ${w}x${h} ${(info.size / 1024) | 0}K`);
}
const byte = (v) => Math.round(clamp(v) * 255);
const slopes = (x, z, e = 5) => [(at(H, x + e, z) - at(H, x - e, z)) / (2 * e), (at(H, x, z + e) - at(H, x, z - e)) / (2 * e)];
function snow(x, z) {
  const y = at(H, x, z), [sx, sz] = slopes(x, z, 7), steep = Math.hypot(sx, sz), line = 300 + (noise2(x * 0.0035, z * 0.0035) - 0.5) * 320 + sx * 40;
  return smooth(line - 60, line + 300, y) * smooth(2.35, 1.15, steep + (noise2(x * 0.03, z * 0.03) - 0.5) * 0.7 - smooth(700, 1500, y) * 0.35);
}
await fan(FAN.columns, FAN.rows, "land-height.webp", 3, (x, z) => { const v = Math.round(clamp((at(H, x, z) - FAN.low) / FAN.span) * 65535); return [v >> 8, v & 255, 0]; }, { lossless: true, effort: 6 });
await fan(2048, 1024, "land-normal.webp", 3, (x, z) => { const [a, b] = slopes(x, z), l = Math.hypot(a, 1, b); return [byte(0.5 - (a / l) * 0.5), byte(0.5 - (b / l) * 0.5), byte(at(sky, x, z))]; }, { quality: 84, smartSubsample: true, effort: 5 });
await fan(1024, 512, "land-cover.webp", 3, (x, z) => [byte(snow(x, z)), byte(Math.log10(Math.max(1, at(area, x, z) / 25)) / 4), byte(at(lit, x, z))], { quality: 84, smartSubsample: true, effort: 5 });

if (process.argv[2]) { // A quick look, without the app
  const w = 1100, h = 420, img = Buffer.alloc(w * h * 3, 200), per = 1000;
  for (let i = 0; i < w; i++) {
    const a = ((i - w / 2) / w) * 1.15; let top = h - 1;
    for (let r = 200; r < 5150; r += 2 + r * 0.0012) {
      const x = Math.sin(a) * r, z = -Math.cos(a) * r, y = at(H, x, z), py = Math.round(h - 30 - ((y - 1.5) / r) * per * 0.85); if (py >= top) continue;
      const [sx, sz] = slopes(x, z), l = Math.hypot(sx, 1, sz), s = snow(x, z), d = Math.max(0, (-sx * sun[0] + sun[1] - sz * sun[2]) / l) * at(lit, x, z), o = at(sky, x, z), haze = 1 - Math.exp(-r * 0.00016);
      const rock = 0.2 + (y < 380 ? -0.09 : 0), al = rock + (0.85 - rock) * s;
      for (let q = Math.max(0, py); q < top; q++) for (let c = 0; c < 3; c++) { const amb = [0.5, 0.56, 0.72][c] * (0.35 + 0.5 / l) * o, v = al * (amb + d * [2.1, 1.25, 0.8][c]); img[(q * w + i) * 3 + c] = 255 * Math.pow(clamp(v * (1 - haze) + haze * [0.5, 0.52, 0.62][c]), 1 / 2.2); }
      top = Math.max(0, py);
    }
  }
  await sharp(img, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 88 }).toFile(process.argv[2]);
  log("preview");
}
