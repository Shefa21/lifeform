/* eslint-disable @typescript-eslint/no-unused-expressions */
// The pen and the brush. Every shape in the town goes through here, so it is all in one hand.
import { rng } from "./data.js";

export const INK = "#26302e";

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => {
  const A = hex(a), B = hex(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
export const dark = (c, t = 0.25) => mix(c, "#1c2b3a", t);
export const pale = (c, t = 0.25) => mix(c, "#fff3d6", t);

// A line drawn by hand: long edges wander, corners stay corners.
export function pen(pts, { amp = 0.7, step = 16, seed = 1, closed = false, smooth = false } = {}) {
  const r = rng(seed * 7919 + pts.length);
  const j = (k = 1) => (r() - 0.5) * 2 * amp * k;
  const p = new Path2D();
  const P = closed ? [...pts, pts[0]] : pts;
  if (smooth) {
    const q = P.map(([x, y]) => [x + j(), y + j()]);
    if (closed) q[q.length - 1] = q[0];
    if (closed) {
      const m0 = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2];
      p.moveTo(...m0);
      for (let i = 1; i < q.length; i++) {
        const a = q[i], b = i === q.length - 1 ? q[1] : q[i + 1];
        p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
      p.closePath();
      return p;
    }
    p.moveTo(...q[0]);
    for (let i = 1; i < q.length - 1; i++) p.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
    p.lineTo(...q[q.length - 1]);
    return p;
  }
  const c = P.map(([x, y]) => [x + j(0.5), y + j(0.5)]);
  if (closed) c[c.length - 1] = c[0];
  p.moveTo(...c[0]);
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1], b = c[i];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    let prev = a;
    for (let k = 1; k < n; k++) {
      const t = k / n, q = [a[0] + (b[0] - a[0]) * t + j(), a[1] + (b[1] - a[1]) * t + j()];
      p.quadraticCurveTo(prev[0], prev[1], (prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2);
      prev = q;
    }
    p.quadraticCurveTo(prev[0], prev[1], b[0], b[1]);
  }
  if (closed) p.closePath();
  return p;
}

export const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export function blob(x, y, rx, ry, seed, bumps = 11, rough = 0.16) {
  const r = rng(seed * 31 + 7);
  return Array.from({ length: bumps }, (_, i) => {
    const a = (i / bumps) * Math.PI * 2, k = 1 + (r() - 0.5) * 2 * rough;
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
  });
}

const bounds = (pts, m) => {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const [x, y] of pts) (a = Math.min(a, x)), (b = Math.min(b, y)), (c = Math.max(c, x)), (d = Math.max(d, y));
  return [a - m, b - m, c + m, d + m];
};

// A sheet collects drawing steps in painting order. `near` hides fine detail until you are close.
export class Sheet {
  constructor() {
    this.items = [];
    this.n = 1;
  }
  raw(b, draw, near = 0) {
    this.items.push({ b, draw, near });
  }
  shape(pts, fill, { line = 1, ink = INK, amp, step, smooth, near = 0, light, shade, seed, alpha = 1, lineAlpha = 0.85, gap = 0 } = {}) {
    const s = seed ?? this.n++;
    const o = { amp, step, smooth, closed: true };
    const body = pen(pts, { ...o, seed: s });
    const edge = line ? pen(pts, { ...o, seed: s }) : null;
    const second = line ? pen(pts, { ...o, amp: (amp ?? 0.7) * 1.5, seed: s + 0.5 }) : null;
    const b = bounds(pts, line * 2 + 2);
    this.raw(b, (c, z) => {
      c.globalAlpha = alpha;
      if (fill) {
        c.fillStyle = typeof fill === "function" ? fill(c, b) : fill;
        c.save();
        if (gap) c.translate(gap, gap * 0.7);
        c.fill(body);
        c.restore();
      }
      if (light || shade) {
        const h = Math.max(b[2] - b[0], b[3] - b[1]);
        if (h * z > 14) {
          c.save();
          c.clip(body);
          if (shade) {
            c.strokeStyle = shade;
            c.globalAlpha = 0.34 * alpha;
            c.lineWidth = h * 0.22;
            c.translate(-h * 0.03, -h * 0.05);
            c.stroke(body);
          }
          if (light) {
            c.strokeStyle = light;
            c.globalAlpha = 0.5 * alpha;
            c.lineWidth = h * 0.07;
            c.translate(h * 0.045, h * 0.075);
            c.stroke(body);
          }
          c.restore();
        }
      }
      if (line) {
        c.strokeStyle = ink;
        c.globalAlpha = lineAlpha;
        c.lineWidth = line;
        c.stroke(edge);
        if (line * z > 0.35) {
          c.globalAlpha = lineAlpha * 0.4;
          c.lineWidth = line * 0.55;
          c.stroke(second);
        }
      }
      c.globalAlpha = 1;
    }, near);
    return body;
  }
  line(pts, color = INK, width = 1, { alpha = 0.85, near = 0, ...o } = {}) {
    const p = pen(pts, { seed: this.n++, ...o });
    this.raw(bounds(pts, width + 2), (c) => {
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(p);
      c.globalAlpha = 1;
    }, near);
  }
  // Many short strokes in one step, for hatching, grass and ripples.
  strokes(segs, color, width, { alpha = 0.7, near = 0 } = {}) {
    if (!segs.length) return;
    const p = new Path2D();
    const all = [];
    for (const [x1, y1, x2, y2, bend = 0] of segs) {
      p.moveTo(x1, y1);
      p.quadraticCurveTo((x1 + x2) / 2 + bend * (y2 - y1), (y1 + y2) / 2 - bend * (x2 - x1), x2, y2);
      all.push([x1, y1], [x2, y2]);
    }
    this.raw(bounds(all, width + 3), (c) => {
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(p);
      c.globalAlpha = 1;
    }, near);
  }
}

// Uneven pigment and paper tooth, made once and reused as repeating tiles.
export function tile(size, seed, cells, low, high) {
  const r = rng(seed);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  const img = x.createImageData(size, size);
  const layers = cells.map(([n, w]) => ({ n, w, g: Float32Array.from({ length: n * n }, r) }));
  const s = (t) => t * t * (3 - 2 * t);
  const sum = layers.reduce((a, l) => a + l.w, 0);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let v = 0;
      for (const { n, w, g } of layers) {
        const u = (i / size) * n, k = (j / size) * n, a = u | 0, b = k | 0, fu = s(u - a), fk = s(k - b), A = (a + 1) % n, B = (b + 1) % n;
        v += w * ((g[b * n + a] * (1 - fu) + g[b * n + A] * fu) * (1 - fk) + (g[B * n + a] * (1 - fu) + g[B * n + A] * fu) * fk);
      }
      const o = (j * size + i) * 4, k = low + (high - low) * Math.min(1, Math.max(0, (v / sum - 0.25) * 2));
      img.data[o] = img.data[o + 1] = img.data[o + 2] = k;
      img.data[o + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  return c;
}
