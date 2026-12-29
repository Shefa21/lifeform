/* eslint-disable @typescript-eslint/no-unused-expressions */
// The land the town stands on. It holds no entries and never changes.
import { rng } from "./data.js";
import { mix, dark, pale, blob } from "./ink.js";

export const LEFT = -900, RIGHT = 1900, TOP = -500, BOTTOM = 2000;
export const HORIZON = 415;

export const shoreY = (x) => 1092 + Math.sin(x / 170) * 16 + Math.sin(x / 61 + 2) * 6 + (x < 95 ? Math.min(230, (95 - x) * 1.5) : 0) - (x > 900 ? Math.min(60, (x - 900) * 0.12) : 0);
const farHill = (x) => 338 + Math.sin(x / 210 + 1) * 34 + Math.sin(x / 83) * 13 + Math.sin(x / 37) * 4;
const midHill = (x) => 392 + Math.sin(x / 260 + 4) * 30 + Math.sin(x / 95 + 1) * 10;
const nearHill = (x) => 448 + Math.sin(x / 330 + 2.4) * 26 + Math.sin(x / 120) * 6;

const run = (f, a, b, step) => Array.from({ length: Math.ceil((b - a) / step) + 1 }, (_, i) => [a + i * step, f(a + i * step)]);
export const skyline = () => {
  const p = new Path2D();
  p.moveTo(LEFT, TOP);
  run(farHill, LEFT, RIGHT, 20).forEach(([x, y]) => p.lineTo(x, y));
  p.lineTo(RIGHT, TOP);
  p.closePath();
  return p;
};

const down = (from, to) => (c, b) => {
  const g = c.createLinearGradient(0, b[1], 0, b[3]);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
};

export function tree(s, x, y, h, seed, tone = "#7f9a58") {
  const warm = parseInt(tone.slice(1, 3), 16) > 0xb0, dark = (c, t) => mix(c, warm ? "#7a2f2a" : "#1f5a45", t);
  const r = rng(seed * 97);
  const w = h * (0.34 + r() * 0.08);
  s.raw([x - w, y - 6, x + w * 2, y + 10], (c) => {
    c.globalAlpha = 0.22;
    c.fillStyle = "#1d3540";
    c.beginPath();
    c.ellipse(x + w * 0.45, y + 1, w * 1.15, h * 0.075, 0, 0, 7);
    c.fill();
    c.globalAlpha = 1;
  });
  s.shape([[x - h * 0.035, y], [x - h * 0.02, y - h * 0.5], [x + h * 0.03, y - h * 0.5], [x + h * 0.045, y]], "#76563f", { line: 0.8, amp: 0.4 });
  const n = 5;
  const puffs = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 6.28 + r();
    return [x + Math.cos(a) * w * 0.5, y - h * 0.63 + Math.sin(a) * h * 0.17, w * (0.55 + r() * 0.16), h * (0.2 + r() * 0.05)];
  }).sort((a, b) => a[1] - b[1]);
  puffs.unshift([x, y - h * 0.62, w * 0.86, h * 0.33]);
  puffs.forEach(([px, py, rx, ry], i) =>
    s.shape(blob(px, py, rx, ry, seed * 13 + i, 12, 0.13), mix(dark(tone, 0.18), pale(tone, 0.28), i / n), { smooth: true, amp: 0.8, line: 0.8, shade: dark(tone, 0.55), light: pale(tone, 0.6), lineAlpha: 0.6 }),
  );
  const leaf = [];
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, k = Math.sqrt(r()) * 0.85, lx = x + Math.cos(a) * w * k, ly = y - h * 0.64 + Math.sin(a) * h * 0.32 * k;
    leaf.push([lx, ly, lx + w * 0.13, ly - w * 0.03, -0.6]);
  }
  s.strokes(leaf, dark(tone, 0.5), 0.6, { alpha: 0.55, near: 0.5 });
}

export function pine(s, x, y, h, seed, tone = "#5f8470") {
  const r = rng(seed * 57);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.25 - i * 0.055), b = y - h * (0.1 + i * 0.26);
    s.shape([[x - w, b], [x - w * 0.3, b - h * 0.2], [x + r() - 0.5, b - h * 0.42], [x + w * 0.3, b - h * 0.2], [x + w, b], [x, b + h * 0.035]], mix(tone, "#dfe6b8", i * 0.12), { line: 0.7, amp: 0.8, smooth: false, lineAlpha: 0.6, shade: dark(tone, 0.4) });
  }
}

export function person(s, x, y, h, coat, { hair = "#33261f", face = "#b98560", flip = 1 } = {}) {
  const f = (dx, dy) => [x + dx * h * flip, y - dy * h];
  s.shape([f(-0.17, 0), f(-0.13, 0.42), f(-0.07, 0.68), f(0.07, 0.68), f(0.14, 0.42), f(0.18, 0)], coat, { line: 0.45, amp: 0.15, step: 5, shade: dark(coat, 0.4) });
  s.line([f(0.06, 0.6), f(0.17, 0.42), f(0.27, 0.44)], dark(coat, 0.25), h * 0.07, { amp: 0.1, alpha: 1 });
  s.shape(blob(...f(0.01, 0.81), h * 0.105, h * 0.12, 3, 9, 0.03), face, { smooth: true, line: 0.4, amp: 0.05 });
  s.shape([f(-0.12, 0.76), f(-0.12, 0.92), f(0, 0.97), f(0.11, 0.92), f(0.09, 0.86), f(-0.03, 0.86), f(-0.06, 0.76)], hair, { smooth: true, line: 0.3, amp: 0.1 });
}

export function land(s) {
  const r = rng(2027);
  const strip = (f, a, b, step, floor) => [...run(f, a, b, step), [b, floor], [a, floor]];

  // Hills, paler the further away they are
  s.shape(strip(farHill, LEFT, RIGHT, 24, 520), down("#a9c0be", "#cfdac8"), { line: 0.9, ink: "#5e7b80", amp: 1, lineAlpha: 0.7 });
  const far = [];
  for (let x = LEFT; x < RIGHT; x += 7) if (r() > 0.4) far.push([x, farHill(x) + 4, x + 5 + r() * 6, farHill(x) + 16 + r() * 22, 0.1]);
  s.strokes(far, "#7f9ea1", 0.7, { alpha: 0.5 });
  s.shape(strip(midHill, LEFT, RIGHT, 24, 560), down("#93ac86", "#bccb9a"), { line: 1, ink: "#48634f", amp: 1, lineAlpha: 0.75 });
  for (let i = 0; i < 95; i++) {
    const x = LEFT + r() * (RIGHT - LEFT), y = midHill(x) + r() * 40;
    pine(s, x, y + 4, 15 + r() * 11, i + 3, "#6d9078");
  }
  s.shape([...run(nearHill, LEFT, RIGHT, 24), ...run(shoreY, LEFT, RIGHT, 12).reverse()], down("#b3c26c", "#dcd98c"), { line: 1.2, amp: 1, seed: 71 });

  // Broad brush marks over the meadow
  for (let i = 0; i < 130; i++) {
    const x = LEFT + r() * (RIGHT - LEFT), y = 480 + r() * 590, w = 60 + r() * 150;
    const c = ["#9db858", "#ece3a0", "#c3cc74", "#86ab5c", "#f0dc92"][(r() * 5) | 0];
    if (y > shoreY(x) - 20) continue;
    s.shape(blob(x, y, w, 7 + r() * 13, i, 10, 0.3), c, { smooth: true, line: 0, alpha: 0.3 });
  }

  // A footpath joins the places
  const way = [[430, 836], [446, 862], [405, 905], [300, 960], [170, 1015], [92, 1070], [66, 1135], [40, 1172]];
  for (const [w, c, a] of [[21, "#a98f5e", 0.5], [17, "#e6d3a0", 1], [8, "#f1e2b6", 0.7]]) s.line(way, c, w, { smooth: true, alpha: a, amp: 1, seed: 4 });

  const tufts = [], lit = [];
  for (let i = 0; i < 1500; i++) {
    const x = LEFT + r() * (RIGHT - LEFT), y = 480 + r() * 640;
    if (y > shoreY(x) - 5) continue;
    const k = 0.5 + (y - 480) / 700;
    for (let j = 0; j < 3; j++) (r() > 0.4 ? tufts : lit).push([x + j * 2 * k, y, x + j * 2.6 * k + (r() - 0.4) * 5 * k, y - (4 + r() * 5) * k, 0.15]);
  }
  s.strokes(tufts, "#5c7740", 0.75, { alpha: 0.6 });
  s.strokes(lit, "#eee6a6", 0.75, { alpha: 0.7 });
  for (const [color, n] of [["#fff8e6", 900], ["#d2465c", 420], ["#f0b23e", 520], ["#8f7fc0", 330]]) {
    // Flowers grow in drifts
    const dots = [];
    for (let i = 0; i < n / 9; i++) {
      const cx = LEFT + r() * (RIGHT - LEFT), cy = 560 + r() * 510;
      for (let k = 0; k < 9; k++) dots.push([cx + (r() + r() - 1) * 34, cy + (r() + r() - 1) * 11, 0.7 + r() * 0.8]);
    }
    for (let i = dots.length - 1; i >= 0; i--) if (dots[i][1] > shoreY(dots[i][0]) - 8) dots.splice(i, 1);
    s.raw([LEFT, 620, RIGHT, 1090], (c) => {
      c.fillStyle = color;
      c.beginPath();
      for (const [x, y, q] of dots) c.moveTo(x + q, y), c.arc(x, y, q, 0, 7);
      c.fill();
    }, 0.3);
  }

  for (const [x, y, h, t] of [
    [-40, 560, 62, "#8fb564"], [18, 575, 78, "#7fa85e"], [80, 556, 58, "#a3bb62"], [930, 560, 74, "#7fa85e"], [985, 582, 88, "#96b45a"], [880, 545, 52, "#a3bb62"],
    [40, 726, 120, "#7f9a58"], [96, 760, 88, "#98a75a"], [905, 742, 128, "#7ba65c"], [852, 780, 84, "#9aa85a"], [985, 800, 118, "#8fb564"],
  ]) tree(s, x, y, h, x + 200, t);
  for (let i = 0; i < 34; i++) {
    const left = i % 2, x = left ? LEFT + r() * 860 : 1040 + r() * 840, y = 540 + r() * 470;
    if (y < shoreY(x) - 20) tree(s, x, y, 60 + (y - 500) * 0.12 + r() * 30, i + 40, ["#86ad58", "#a3bb62", "#7ba65c", "#b9b655"][i % 4]);
  }
}

export function water(s) {
  const r = rng(77);
  s.shape([...run(shoreY, LEFT, RIGHT, 12), [RIGHT, BOTTOM], [LEFT, BOTTOM]], down("#86c0ba", "#2a647a"), { line: 0 });
  // The bank: a lip of earth, its reflection, and foam
  const lip = run(shoreY, LEFT, RIGHT, 12);
  s.shape([...lip, ...lip.map(([x, y]) => [x, y + 11 + Math.sin(x / 13) * 2]).reverse()], down("#c2a36c", "#80694a"), { line: 1, amp: 0.8, seed: 9 });
  s.line(lip.map(([x, y]) => [x, y + 15 + Math.sin(x / 13) * 2]), "#e8f1e2", 1.8, { smooth: true, alpha: 0.75 });
  s.line(lip.map(([x, y]) => [x + 5, y + 23 + Math.sin(x / 17) * 3]), "#dcebe0", 0.9, { smooth: true, alpha: 0.45 });
  const a = [], b = [];
  for (let i = 0; i < 1300; i++) {
    const x = LEFT + r() * (RIGHT - LEFT), y = 1110 + Math.pow(r(), 0.9) * 860, w = (8 + r() * 26) * (0.5 + (y - 1100) / 700);
    if (y < shoreY(x) + 26) continue;
    (r() > 0.45 ? a : b).push([x, y, x + w, y + (r() - 0.5) * 2, 0.07]);
  }
  s.strokes(a, "#1d4d62", 1.2, { alpha: 0.42 });
  s.strokes(b, "#c4dfd4", 1.1, { alpha: 0.5 });
}

// The land across the water, in warmer colours than home.
export function farLand(s) {
  const r = rng(12);
  const top = run((x) => 1150 - Math.sin(Math.min(1, (x - 842) / 200) * 1.57) * 34 + Math.sin(x / 40) * 4, 842, RIGHT, 14);
  const low = run((x) => 1286 + Math.sin(x / 70) * 9 - Math.max(0, 900 - x) * 1.3, 842, RIGHT, 14).reverse();
  s.shape([...top, ...low], down("#d3a85b", "#e2c98c"), { line: 1.2, amp: 1 });
  s.shape([...low.slice().reverse(), ...low.map(([x, y]) => [x, y + 10])], "#8a6a47", { line: 0.9 });
  s.line(low.map(([x, y]) => [x, y + 15]), "#e8f1e2", 1.6, { smooth: true, alpha: 0.7 });
  const t = [];
  for (let i = 0; i < 260; i++) {
    const x = 870 + r() * 900, y = 1150 + r() * 120;
    t.push([x, y, x + (r() - 0.4) * 5, y - 5 - r() * 5, 0.2]);
  }
  s.strokes(t, "#9a6b2e", 0.8, { alpha: 0.6 });
  for (const [x, y, h, c] of [[912, 1150, 66, "#c9803c"], [958, 1172, 92, "#d79a3f"], [1010, 1150, 70, "#b9603d"], [1080, 1180, 98, "#cf8b3d"], [1190, 1170, 84, "#c46d3f"], [1320, 1190, 100, "#d79a3f"]]) tree(s, x, y, h, x, c);
}

export function foreground(s) {
  const r = rng(5);
  for (const [x, y, w] of [[120, 1395, 30], [168, 1408, 17], [742, 1372, 24], [-160, 1400, 34], [1180, 1420, 36]]) {
    s.shape(blob(x, y, w, w * 0.42, x + 400, 9, 0.18), "#8d8f83", { line: 1, shade: "#33444a", light: "#e9e3cc", smooth: true });
    s.line([[x - w * 1.3, y + w * 0.34], [x, y + w * 0.5], [x + w * 1.3, y + w * 0.32]], "#e8f1e2", 1.2, { smooth: true, alpha: 0.6 });
  }
  const reeds = [];
  for (const [x0, y0, n] of [[-20, 1372, 30], [905, 1385, 26], [60, 1440, 18]])
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * 70, y = y0 + r() * 16;
      reeds.push([x, y, x + (r() - 0.4) * 16, y - 26 - r() * 34, 0.12]);
    }
  s.strokes(reeds, "#3e6047", 1.7, { alpha: 0.9 });
  s.strokes(reeds.filter((_, i) => i % 3 === 0).map(([, , x, y]) => [x, y, x + 1, y - 8]), "#7b5231", 3.2, { alpha: 0.95 });
}

