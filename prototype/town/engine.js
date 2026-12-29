/* eslint-disable @typescript-eslint/no-unused-expressions */
// Camera, light, fog and movement. The town is painted once per resting view and then moved as a picture,
// so scrolling costs the same with 1 entry or 3,000.
import { rng } from "./data.js";
import { mix, tile, blob, pen, dark } from "./ink.js";
import { skyline, HORIZON, TOP } from "./land.js";
import { build, drawBook, bookWidth } from "./places.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

// hour: sky from top to horizon, the colour daylight has, how strongly lamps show
const SKY = [
  [0, "#0e1b33", "#24406a", "#5b7391", "#5b78a8", 1],
  [5, "#22345c", "#6d6a92", "#d99a86", "#7a82ac", 0.95],
  [7, "#7fa7bd", "#f0c7a0", "#fbe3b8", "#f0d2bd", 0.45],
  [11, "#7db6c6", "#bfded6", "#f3ecd0", "#fffdf6", 0.1],
  [15, "#7fb2c0", "#d3dfc8", "#f7e6bd", "#fff5e0", 0.15],
  [17.3, "#6b9db4", "#f2bd7c", "#ffe2a4", "#ffe6bd", 0.5],
  [18.8, "#334c7e", "#b46a84", "#f7a56f", "#b4b6c6", 0.95],
  [20.5, "#14233f", "#34507a", "#7d7b95", "#7290b6", 1],
  [24, "#0e1b33", "#24406a", "#5b7391", "#5b78a8", 1],
];
function lightAt(hour) {
  const i = Math.max(1, SKY.findIndex((k) => k[0] >= hour)), a = SKY[i - 1], b = SKY[i], t = (hour - a[0]) / (b[0] - a[0]);
  return { top: mix(a[1], b[1], t), mid: mix(a[2], b[2], t), low: mix(a[3], b[3], t), day: mix(a[4], b[4], t), lamp: a[5] + (b[5] - a[5]) * t, hour };
}

export class Town {
  constructor(el, { still = false } = {}) {
    this.el = el;
    this.c = el.getContext("2d", { alpha: false });
    this.still = still;
    this.cam = { x: 500, y: 850, z: 0.4 };
    this.shots = [];
    this.fogLayers = null;
    this.fogIn = 0;
    this.away = null;
    this.selected = null;
    this.hour = 18.4;
    this.sky = skyline();
    this.blotch = tile(256, 3, [[4, 1], [9, 0.9], [23, 0.6], [61, 0.35]], 222, 255);
    this.grain = tile(256, 9, [[64, 1], [128, 1], [256, 1.3]], 236, 255);
    this.glow = canvas(128, 128);
    const g = this.glow.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,226,160,1)"); r.addColorStop(0.25, "rgba(255,190,105,.55)"); r.addColorStop(0.6, "rgba(255,150,80,.14)"); r.addColorStop(1, "rgba(255,140,70,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    const q = rng(40);
    this.birds = Array.from({ length: 7 }, (_, i) => ({ o: q() * 9, y: 250 + q() * 110, s: 4 + q() * 4, v: 9 + q() * 7, i }));
    this.flies = Array.from({ length: 26 }, () => ({ x: 60 + q() * 880, y: 850 + q() * 220, o: q() * 9 }));
    this.glints = Array.from({ length: 46 }, () => ({ x: -200 + q() * 1400, y: 1318 + q() * 330, o: q() * 9, w: 10 + q() * 22 }));
    this.frames = [];
    this.resize();
  }

  resize() {
    const b = this.el.getBoundingClientRect();
    this.w = b.width || innerWidth;
    this.h = b.height || innerHeight;
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.el.width = Math.round(this.w * this.dpr);
    this.el.height = Math.round(this.h * this.dpr);
  }

  load(entries, hour = this.hour) {
    this.scene = build(entries);
    this.hour = hour;
    this.light = lightAt(hour);
    this.base = null;
    this.shots = [];
    this.fog = entries.filter((e) => e.place === "fog");
    this.makeFog();
    this.busy = true;
  }

  // ---- views ----
  frame(x, y, w, h = 0) {
    const top = 70, low = this.foot ?? 200, room = Math.max(160, this.h - top - low);
    const z = Math.min((this.w - 8) / w, h ? room / h : 99);
    return { x, y: y + (low - top) / 2 / z, z };
  }
  home() {
    return this.frame(496, 850, this.w > this.h ? 1240 : 935, 1130);
  }
  bounds(cam) {
    cam.z = clamp(cam.z, this.home().z * 0.92, 60);
    const vw = this.w / cam.z / 2, vh = this.h / cam.z / 2;
    cam.x = clamp(cam.x, -880 + vw, 1880 - vw);
    cam.y = clamp(cam.y, TOP + vh, 1990 - vh);
    return cam;
  }

  // ---- painting ----
  paint(target, x0, y0, scale, full = true) {
    const c = target.getContext("2d"), W = target.width, H = target.height, L = this.light;
    const x1 = x0 + W / scale, y1 = y0 + H / scale;
    c.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
    const g = c.createLinearGradient(0, -120, 0, HORIZON);
    g.addColorStop(0, L.top); g.addColorStop(0.62, L.mid); g.addColorStop(1, L.low);
    c.fillStyle = g;
    c.fillRect(x0, y0, W / scale, H / scale);
    this.paintSky(c, scale);
    c.lineJoin = c.lineCap = "round";
    const near = scale / this.dpr;
    for (const { b, draw, near: n } of this.scene.items) if (near >= n && b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0) draw(c, scale);

    // Pigment settles unevenly; the mark keeps its size on the land
    const mip = Math.pow(2, Math.round(Math.log2(scale / 0.8)));
    c.save();
    c.globalCompositeOperation = "multiply";
    c.scale(1.6 / mip, 1.6 / mip);
    c.fillStyle = c.createPattern(this.blotch, "repeat");
    c.fillRect((x0 * mip) / 1.6, (y0 * mip) / 1.6, ((W / scale) * mip) / 1.6, ((H / scale) * mip) / 1.6);
    c.restore();

    // Daylight, then every lamp and window, gathered on a small canvas and laid over
    const k = 5, m = canvas(W / k + 1, H / k + 1), q = m.getContext("2d");
    q.fillStyle = L.day;
    q.fillRect(0, 0, m.width, m.height);
    q.setTransform(scale / k, 0, 0, scale / k, (-x0 * scale) / k, (-y0 * scale) / k);
    q.fillStyle = "#fff";
    q.fill(this.sky);
    q.globalCompositeOperation = "lighter";
    for (const l of this.scene.lights) {
      if (l.room) {
        const [a, b, d, e] = l.room;
        q.globalAlpha = 0.3 + 0.7 * L.lamp;
        q.fillStyle = "#f0b880";
        q.fillRect(a, b, d - a, e - b);
      } else if (l.r) {
        const r = l.r * (l.lamp ? 2.6 : 1.8);
        q.globalAlpha = l.i * L.lamp * (l.lamp ? 0.2 : 1);
        q.drawImage(this.glow, l.x - r, l.y - r, r * 2, r * 2);
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "multiply";
    c.imageSmoothingEnabled = true;
    c.drawImage(m, 0, 0, m.width * k, m.height * k);
    c.globalCompositeOperation = "screen";
    c.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
    for (const l of this.scene.lights) if (l.r) {
      const a = L.lamp ** 1.7;
      c.globalAlpha = l.i * a * (l.lamp ? 0.17 : 0.42);
      c.drawImage(this.glow, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
      if (l.lamp) { // the lantern paper itself shines
        c.globalAlpha = 0.75 * a;
        c.fillStyle = l.color;
        c.beginPath(); c.ellipse(l.x, l.y, l.size * 0.9, l.size * 1.05, 0, 0, 7); c.fill();
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    if (full) {
      c.globalCompositeOperation = "multiply";
      c.fillStyle = c.createPattern(this.grain, "repeat");
      c.fillRect(0, 0, W, H);
    }
    c.globalCompositeOperation = "source-over";
    return { canvas: target, x0, y0, scale };
  }

  paintSky(c) {
    const { hour, lamp } = this.light, r = rng(99);
    const night = clamp((hour < 12 ? 6 - hour : hour - 18.6) / 1.4, 0, 1);
    if (night) {
      c.fillStyle = "#fff5d8";
      for (let i = 0; i < 260; i++) {
        c.globalAlpha = night * (0.25 + r() * 0.75);
        c.beginPath(); c.arc(-900 + r() * 2800, -480 + r() * 800, 0.8 + r() * r() * 2.4, 0, 7); c.fill();
      }
    }
    const day = hour > 5.5 && hour < 18.9, t = day ? (hour - 5.5) / 13.4 : ((hour + 24 - 18.9) % 24) / 10.6;
    const x = 90 + t * 820, y = 330 - Math.sin(t * Math.PI) * 250, R = day ? 30 : 23;
    c.globalAlpha = day ? 0.6 : 0.4;
    c.drawImage(this.glow, x - 170, y - 170, 340, 340);
    c.globalAlpha = 1;
    c.fillStyle = day ? "#fff0bf" : "#f7edcf";
    if (day) c.fill(pen(blob(x, y, R, R, 4, 14, 0.015), { smooth: true, closed: true, amp: 0.4 }));
    else { c.beginPath(); c.arc(x, y, R, 0.5, 4.3); c.quadraticCurveTo(x - R * 0.5, y + R * 0.45, x + R * Math.cos(0.5), y + R * Math.sin(0.5)); c.fill(); }
    
    // Long brushed clouds
    for (let i = 0; i < 11; i++) {
      const cx = -800 + r() * 2600, cy = -120 + r() * 400, w = 90 + r() * 190;
      for (let k = 0; k < 4; k++) {
        c.globalAlpha = 0.16 - lamp * 0.05;
        c.fillStyle = k % 2 ? this.light.low : "#ffffff";
        c.fill(pen(blob(cx + (r() - 0.5) * w * 0.7, cy + k * 5, w * (0.9 - k * 0.14), 7 + r() * 8, i * 9 + k, 12, 0.24), { smooth: true, closed: true, amp: 1 }));
      }
    }
    c.globalAlpha = 1;
  }

  shotFor(cam, over = 1.16) {
    const s = cam.z * this.dpr, w = this.w * over, h = this.h * over;
    return this.paint(canvas(w * this.dpr, h * this.dpr), cam.x - w / cam.z / 2, cam.y - h / cam.z / 2, s);
  }
  ensureBase() {
    if (this.base) return;
    const wide = this.w > this.h, x0 = wide ? -880 : -260, x1 = wide ? 1880 : 1260, s = wide ? 0.75 : 1;
    this.base = this.paint(canvas((x1 - x0) * s, (1990 - TOP) * s), x0, TOP, s);
  }
  settle() {
    this.ensureBase();
    this.shots = [this.shotFor(this.cam)];
    this.fresh = { ...this.cam };
    this.busy = true;
  }

  flyTo(to, ms = 1150) {
    this.bounds(to);
    this.ensureBase();
    clearTimeout(this.rest);
    if (this.still || !ms) {
      Object.assign(this.cam, to);
      this.settle();
      this.move = null;
      return Promise.resolve();
    }
    const shot = this.shotFor(to, 1.02);
    this.shots = [...this.shots.slice(-1), shot];
    this.move?.done();
    return new Promise((done) => (this.move = { from: { ...this.cam }, to, t0: performance.now(), ms, shot, done }));
  }

  // ---- fog: one bank per session this month ----
  makeFog() {
    this.fogLayers = null;
    this.banks = [];
    if (!this.fog.length) return;
    // Mist comes in from the water and the edges, and only then reaches the middle of the town
    const way = [[905, 1290], [90, 1270], [560, 1275], [990, 1090], [-20, 1050], [320, 1225], [760, 1190], [960, 880], [30, 860], [190, 1110], [610, 1090], [440, 1130], [860, 1010], [120, 960], [330, 1000], [720, 985], [540, 955], [900, 760], [70, 740], [250, 880], [650, 880], [450, 850], [800, 860], [170, 800], [340, 790], [590, 790], [730, 770], [450, 740], [300, 700], [620, 690], [180, 660], [780, 650], [400, 640], [540, 600], [260, 590], [680, 570]];
    const s = 0.8, r = rng(5), B = [-330, 380, 1330, 1480];
    this.fogLayers = [0, 1, 2].map(() => ({ canvas: canvas((B[2] - B[0]) * s, (B[3] - B[1]) * s), x: B[0], y: B[1], s }));
    this.fog.forEach((e, i) => {
      const [x, y] = way[i % way.length], min = e.minutes ?? 0;
      const w = 165 + Math.sqrt(min) * 27, h = 50 + Math.sqrt(min) * 6.4, jx = (r() - 0.5) * 60, jy = (r() - 0.5) * 24;
      this.banks.push({ id: e.id, entry: e, place: "fog", layer: i % 3, x: x + jx, y: y + jy, w, h });
    });
    const tint = mix("#eef0ea", this.light.day, 0.55), under = dark(tint, 0.16), bright = mix(tint, "#ffffff", 0.35), line = dark(tint, 0.6);
    this.banks.sort((a, b) => a.y - b.y).forEach((b) => {
      const l = this.fogLayers[b.layer], c = l.canvas.getContext("2d");
      c.setTransform(s, 0, 0, s, -l.x * s, -l.y * s);
      // Two billows with long thin tails, the way mist lies in a picture book
      for (const [wide, lift, solid] of [[1, -0.2, 0.62], [0.82, 0.16, 0.86]]) {
        const w = b.w * wide, cx = b.x + (r() - 0.5) * b.w * 0.3, base = b.y + b.h * (0.24 + lift), n = 5 + ((r() * 3) | 0);
        const lobes = [];
        let x = cx - w * 0.34;
        for (let q = 0; q < n; q++) {
          const rad = (w * 0.68) / n / 2 * (0.95 + r() * 0.5), up = Math.sin(((q + 0.6) / (n + 0.2)) * Math.PI) * b.h * 0.42;
          lobes.push([x + (w * 0.34) / n, base - up, rad]);
          x += (w * 0.68) / n;
        }
        const p = new Path2D(), top = new Path2D();
        p.moveTo(cx - w * 0.56, base + 3);
        p.quadraticCurveTo(cx - w * 0.42, base - 5, lobes[0][0] - lobes[0][2], lobes[0][1]);
        lobes.forEach(([lx, ly, rad], q) => {
          const from = q ? [(lobes[q - 1][0] + lx) / 2, (lobes[q - 1][1] + ly) / 2 - 1] : [lx - rad, ly], to = q < n - 1 ? [(lobes[q + 1][0] + lx) / 2, (lobes[q + 1][1] + ly) / 2 - 1] : [lx + rad, ly];
          const peak = Math.min(from[1], to[1]) - rad * 1.25;
          p.lineTo(...from); p.bezierCurveTo(from[0] - rad * 0.12, peak, to[0] + rad * 0.12, peak, ...to);
          top.moveTo(...from); top.bezierCurveTo(from[0] - rad * 0.12, peak, to[0] + rad * 0.12, peak, ...to);
          if (r() > 0.45) { // a curl inside the billow
            top.moveTo(lx - rad * 0.5, ly + rad * 0.15);
            top.bezierCurveTo(lx - rad * 0.5, ly - rad * 0.7, lx + rad * 0.55, ly - rad * 0.6, lx + rad * 0.4, ly);
            top.bezierCurveTo(lx + rad * 0.3, ly + rad * 0.3, lx - rad * 0.1, ly + rad * 0.2, lx, ly - rad * 0.1);
          }
        });
        p.quadraticCurveTo(cx + w * 0.44, base - 4, cx + w * 0.58, base + 4);
        p.bezierCurveTo(cx + w * 0.3, base + b.h * 0.3, cx - w * 0.28, base + b.h * 0.34, cx - w * 0.56, base + 3);
        const g = c.createLinearGradient(0, base - b.h * 0.85, 0, base + b.h * 0.3);
        g.addColorStop(0, bright); g.addColorStop(0.55, tint); g.addColorStop(1, under);
        c.fillStyle = g;
        c.globalAlpha = solid;
        c.shadowColor = tint; c.shadowBlur = 20 * s;
        c.fill(p);
        c.shadowBlur = 0;
        c.globalAlpha = 0.42;
        c.strokeStyle = line;
        c.lineWidth = 1.15;
        c.lineCap = "round";
        c.stroke(top);
        c.globalAlpha = 0.3;
        c.beginPath(); c.moveTo(cx - w * 0.3, base + b.h * 0.1); c.quadraticCurveTo(cx, base + b.h * 0.17, cx + w * 0.34, base + b.h * 0.07); c.stroke();
      }
    });
    this.fogIn = this.still ? 1 : 0;
    this.fogStart = performance.now();
  }
  fogShift(i, t) {
    const come = 1 - ease(this.fogIn), sway = this.still ? 0 : Math.sin(t / 5200 + i * 2.1) * 13;
    return [[-900, 700, -260][i] * come + sway, [120, 160, 420][i] * come + (this.still ? 0 : Math.sin(t / 7100 + i) * 5)];
  }
  fogAlpha() {
    // Close up, the mist thins, so nothing you made is ever out of reach
    return clamp(1.12 - (this.cam.z / this.home().z - 1) * 0.16, 0.12, 1);
  }

  // ---- every frame ----
  tick(now) {
    if (!this.scene) return false;
    if (this.move) {
      const m = this.move, t = clamp((now - m.t0) / m.ms, 0, 1), e = ease(t), a = m.from, b = m.to;
      const z = a.z * Math.pow(b.z / a.z, e), k = Math.abs(b.z / a.z - 1) < 0.02 ? e : (1 / a.z - 1 / z) / (1 / a.z - 1 / b.z);
      Object.assign(this.cam, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z });
      m.shot.alpha = clamp(t * 2.2, 0, 1);
      if (t >= 1) {
        this.move = null;
        this.shots = [m.shot];
        this.fresh = { ...this.cam };
        m.done();
      }
    }
    if (this.fogLayers && this.fogIn < 1) this.fogIn = clamp((now - this.fogStart) / 3600, 0, 1);
    if (!this.busy && this.still && !this.move && !this.away) return false;
    if (!this.move && !this.dragging && !this.away && !this.busy && now - (this.drawn ?? 0) < 30) return false;
    this.drawn = now;
    this.busy = false;
    this.draw(now);
    return true;
  }

  draw(now) {
    const { c, cam, dpr, w, h } = this, t = this.still ? 0 : now;
    this.ensureBase();
    const s = cam.z * dpr, ox = (w * dpr) / 2 - cam.x * s, oy = (h * dpr) / 2 - cam.y * s;
    this.o = [s, ox, oy];
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (const q of [this.base, ...this.shots]) {
      const k = s / q.scale;
      c.globalAlpha = q.alpha ?? 1;
      c.drawImage(q.canvas, q.x0 * s + ox, q.y0 * s + oy, q.canvas.width * k, q.canvas.height * k);
    }
    c.globalAlpha = 1;
    c.setTransform(s, 0, 0, s, ox, oy);
    c.lineCap = "round";
    this.life(c, t);
    if (this.fogLayers) {
      c.globalAlpha = this.fogAlpha();
      this.fogLayers.forEach((l, i) => {
        const [dx, dy] = this.fogShift(i, t);
        c.drawImage(l.canvas, l.x + dx, l.y + dy, l.canvas.width / l.s, l.canvas.height / l.s);
      });
      c.globalAlpha = 1;
    }
    this.lamps(c, t);
    if (this.selected) this.lift(c, t);
    if (this.away) this.books(c, now);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
  }

  life(c, t) {
    const L = this.light, s = t / 1000; // seconds
    c.strokeStyle = mix("#ffffff", L.low, 0.5);
    c.lineWidth = 1.5;
    for (const g of this.glints) {
      const a = Math.sin(s * 1.1 + g.o * 3);
      if (a < 0.2) continue;
      c.globalAlpha = (a - 0.2) * 0.6;
      c.beginPath(); c.moveTo(g.x + a * 5, g.y); c.quadraticCurveTo(g.x + g.w / 2, g.y - 1.6, g.x + g.w + a * 5, g.y); c.stroke();
    }
    // A small boat
    const bx = 470 + Math.sin(s / 19) * 170, by = 1392 + Math.sin(s * 1.2) * 1.8, tilt = Math.sin(s * 0.9) * 0.03, shade = mix("#ffffff", L.day, 0.8);
    const P = (hex) => mix("#000000", hex, 1);
    c.save(); c.translate(bx, by); c.rotate(tilt); c.globalAlpha = 1; c.lineWidth = 1.3; c.strokeStyle = "#26302e";
    c.fillStyle = P(mix("#ae3448", shade, 0.12)); c.beginPath(); c.moveTo(-36, -8); c.quadraticCurveTo(0, 2, 38, -10); c.quadraticCurveTo(28, 11, 0, 11); c.quadraticCurveTo(-27, 11, -36, -8); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-2, -2); c.lineTo(0, -62); c.stroke();
    c.fillStyle = mix("#f6ecd2", L.day, 0.55); c.beginPath(); c.moveTo(3, -60); c.quadraticCurveTo(31, -34, 29, -12); c.lineTo(3, -9); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-4, -54); c.quadraticCurveTo(-20, -32, -24, -13); c.lineTo(-4, -10); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#e8f1e2"; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(-44, 12); c.quadraticCurveTo(0, 16, 48, 11); c.stroke();
    c.restore();
    if (L.lamp < 0.9) {
      c.strokeStyle = "#26302e"; c.lineWidth = 1.5; c.globalAlpha = 0.7;
      for (const b of this.birds) {
        const x = ((b.o * 200 + s * b.v) % 1500) - 250, y = b.y + Math.sin(s + b.o) * 6, f = Math.sin(s * 5 + b.o * 4) * b.s * 0.5;
        c.beginPath(); c.moveTo(x - b.s, y - f); c.quadraticCurveTo(x - b.s / 3, y - 2, x, y); c.quadraticCurveTo(x + b.s / 3, y - 2, x + b.s, y - f); c.stroke();
      }
    } else {
      for (const f of this.flies) {
        const a = Math.sin(s * 1.4 + f.o * 5);
        if (a < 0) continue;
        c.globalAlpha = a * 0.9;
        c.drawImage(this.glow, f.x + Math.sin(s / 2 + f.o) * 16 - 5, f.y + Math.cos(s / 3 + f.o * 2) * 9 - 5, 10, 10);
      }
    }
    for (const l of this.scene.lights) if (l.smoke) {
      c.fillStyle = mix("#ffffff", L.day, 0.6);
      for (let k = 0; k < 5; k++) {
        const u = (s / 7 + k / 5) % 1;
        c.globalAlpha = 0.34 * (1 - u) * Math.min(1, u * 6);
        c.beginPath(); c.ellipse(l.smoke[0] + u * 34 + Math.sin(u * 7 + k) * 5, l.smoke[1] - u * 74, 4 + u * 13, 3 + u * 9, 0, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  lamps(c, t) {
    const L = this.light, fog = this.fogLayers ? this.fogAlpha() * this.fogIn : 0;
    if (L.lamp < 0.3 && !fog) return;
    c.globalCompositeOperation = "screen";
    for (const l of this.scene.lights) {
      if (!l.r || (!fog && !l.flicker)) continue;
      const wave = this.still ? 0.5 : 0.5 + 0.5 * Math.sin(t / 420 + l.x) * Math.sin(t / 310 + l.y);
      c.globalAlpha = Math.max(L.lamp, 0.3) * l.i * (0.12 * wave + fog * 0.3);
      c.drawImage(this.glow, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
  }

  // The chosen piece is drawn out of its place, leaving the gap it belongs in
  lift(c, t) {
    const h = this.selected, up = this.still ? 1 : ease(clamp((t - h.at) / 420, 0, 1));
    if (h.place === "fog") return;
    c.globalAlpha = 0.9 * up;
    const gr = Math.max(h.w, h.h) * 2.4;
    c.globalCompositeOperation = "screen";
    c.globalAlpha = 0.6 * up;
    c.drawImage(this.glow, h.x + h.w / 2 - gr, h.y + h.h / 2 - gr, gr * 2, gr * 2);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    if (h.book) {
      c.fillStyle = "#24150f";
      c.fillRect(h.x, h.y - 0.1, h.w, h.h + 0.1);
      const b = { ...h.book, y: h.y - 2.1 * up };
      c.shadowColor = "rgba(10,10,20,.6)"; c.shadowBlur = 14 * this.dpr;
      drawBook(c, b, this.o[0]);
      c.shadowBlur = 0;
    } else {
      c.strokeStyle = "#fff3c4";
      c.lineWidth = 3.2 / this.cam.z;
      c.globalAlpha = up;
      c.stroke(pen([[h.x - 1, h.y - 1], [h.x + h.w + 1, h.y - 1], [h.x + h.w + 1, h.y + h.h + 1], [h.x - 1, h.y + h.h + 1]], { closed: true, amp: 0.3, step: 6 }));
      c.globalAlpha = 1;
    }
  }

  // ---- books that write a number ----
  send(ids, slots, { stagger = 38, ms = 1250, wash = "#16303a" } = {}) {
    this.away = { t0: performance.now(), stagger, ms, wash, books: ids.map((id, i) => ({ hit: this.scene.byId.get(id), slot: slots[i], i })), back: null };
    return this.wait(ids.length * stagger + ms);
  }
  recall() {
    if (!this.away) return Promise.resolve();
    this.away.back = performance.now();
    return this.wait(this.away.books.length * this.away.stagger + this.away.ms).then(() => ((this.away = null), (this.busy = true)));
  }
  wait(ms) {
    return new Promise((r) => setTimeout(r, this.still ? 0 : ms));
  }
  books(c, now) {
    const A = this.away, [s, ox, oy] = this.o, { dpr } = this;
    const span = A.books.length * A.stagger + A.ms;
    const at = (b) => {
      if (this.still) return A.back ? 0 : 1;
      if (A.back) return 1 - clamp((now - A.back - b.i * A.stagger) / A.ms, 0, 1);
      return clamp((now - A.t0 - b.i * A.stagger) / A.ms, 0, 1);
    };
    c.fillStyle = "#24150f";
    for (const { hit: h } of A.books) c.fillRect(h.x - 0.05, h.y - 0.4, h.w + 0.1, h.h + 0.4);
    const veil = this.still ? 1 : A.back ? 1 - clamp((now - A.back) / span, 0, 1) : clamp((now - A.t0) / (span * 0.7), 0, 1);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 0.82 * veil;
    c.fillStyle = A.wash;
    c.fillRect(0, 0, this.w * dpr, this.h * dpr);
    c.globalAlpha = 1;
    for (const b of A.books) {
      const { hit: h, slot: q } = b, u = at(b), e = ease(u), arc = Math.sin(u * Math.PI);
      const x0 = (h.x + h.w / 2) * s + ox, y0 = (h.y + h.h / 2) * s + oy, L0 = h.h * s, T0 = h.w * s;
      const x1 = q.x * dpr, y1 = q.y * dpr, L1 = q.len * dpr, T1 = q.thick * dpr;
      const bob = this.still ? 0 : Math.sin(now / 900 + b.i * 1.7) * 1.4 * dpr * e;
      const x = x0 + (x1 - x0) * e + Math.sin(b.i * 2.4) * 46 * dpr * arc, y = y0 + (y1 - y0) * e - (60 + (b.i % 5) * 18) * dpr * arc + bob;
      const spin = (q.angle - Math.PI / 2) * e + arc * (b.i % 2 ? 1.5 : -1.5);
      const big = 1 + arc * 0.22;
      c.save();
      c.translate(x, y); c.rotate(spin); c.scale(big, big);
      b.now = { x: x / dpr, y: y / dpr };
      flying(c, h, L0 + (L1 - L0) * e, T0 + (T1 - T0) * e, e);
      c.restore();
    }
  }

  // ---- touching things ----
  world(px, py) {
    return [(px - this.w / 2) / this.cam.z + this.cam.x, (py - this.h / 2) / this.cam.z + this.cam.y];
  }
  hit(px, py) {
    const [x, y] = this.world(px, py), { z } = this.cam;
    if (this.away) {
      let best = null, d = 34;
      for (const b of this.away.books) { const k = b.now ? Math.hypot(b.now.x - px, b.now.y - py) : 99; if (k < d) (d = k), (best = b.hit); }
      return best && { hit: best };
    }
    const room = this.scene.rooms.find((r) => x > r.x && x < r.x + 118 && y > r.y - 108 && y < r.y);
    const close = z > this.home().z * 3.4 || z > 2.1;
    if (close) {
      let best = null, d = 17 / z;
      for (const h of this.scene.hits) {
        const dx = Math.max(h.x - x, 0, x - h.x - h.w), dy = Math.max(h.y - y, 0, y - h.y - h.h), k = Math.hypot(dx, dy) - (dx + dy === 0 ? 1 : 0);
        if (k < d) (d = k), (best = h);
      }
      if (best) return { hit: best };
    }
    if (this.fogLayers && this.fogAlpha() > 0.5) {
      const now = this.still ? 0 : performance.now();
      const b = [...this.banks].reverse().find((q) => { const [dx, dy] = this.fogShift(q.layer, now); return Math.abs(x - q.x - dx) < q.w * 0.42 && Math.abs(y - q.y - dy) < q.h * 0.46; });
      if (b) return { hit: b };
    }
    if (room) return { view: room.view, name: "library" };
    if (y > 885 && y < 1040 && this.scene.hits.some((h) => h.place === "table" && Math.abs(h.x - x) < 60)) return { view: { x, y: 958, w: 150 }, name: "table" };
    if (this.scene.span && y > 1130 && y < 1300 && x > 40 && x < this.scene.span.end + 50) return { view: { x, y: 1180, w: 160 }, name: "bridge" };
    return null;
  }
}

function flying(c, h, L, T, e) {
  const p = h.entry.minutes === null, col = h.book.color, w = T, x = -w / 2, y = -L / 2;
  c.fillStyle = "rgba(6,14,20,.34)";
  c.fillRect(x + 4 * e, y + 6 * e, w, L);
  c.fillStyle = col;
  c.fillRect(x, y, w, L);
  c.fillStyle = "rgba(255,240,205,.3)"; c.fillRect(x + w * 0.1, y, w * 0.18, L);
  c.fillStyle = "rgba(15,18,40,.28)"; c.fillRect(x + w * 0.74, y, w * 0.26, L);
  if (!p) { c.fillStyle = h.book.band > 0.5 ? "#f0cf83" : "#f4ead0"; for (const k of [0.1, 0.86]) c.fillRect(x, y + L * k, w, Math.max(1, L * 0.03)); }
  c.strokeStyle = "rgba(20,20,26,.9)"; c.lineWidth = Math.max(0.8, w * 0.07); c.strokeRect(x, y, w, L);
}

// Letters made of straight strokes. Books are shared out so every stroke gets at least one.
const LETTERS = {
  0: [0.62, [0, 0, 0.62, 0], [0.62, 0, 0.62, 1], [0.62, 1, 0, 1], [0, 1, 0, 0]], 1: [0.32, [0, 0.2, 0.3, 0.02], [0.32, 0, 0.32, 1]], 2: [0.6, [0, 0, 0.6, 0], [0.6, 0, 0.6, 0.46], [0.6, 0.5, 0, 0.96], [0, 1, 0.6, 1]],
  3: [0.58, [0, 0, 0.58, 0], [0.58, 0, 0.58, 0.5], [0.12, 0.5, 0.56, 0.5], [0.58, 0.5, 0.58, 1], [0.58, 1, 0, 1]], 4: [0.7, [0.44, 0, 0.02, 0.62], [0, 0.68, 0.72, 0.68], [0.52, 0.34, 0.52, 1]],
  5: [0.58, [0.58, 0, 0, 0], [0, 0, 0, 0.45], [0, 0.45, 0.58, 0.45], [0.58, 0.45, 0.58, 1], [0.58, 1, 0, 1]], 6: [0.58, [0.55, 0, 0, 0], [0, 0, 0, 1], [0, 1, 0.58, 1], [0.58, 1, 0.58, 0.48], [0.58, 0.48, 0, 0.48]], 7: [0.6, [0, 0, 0.6, 0], [0.6, 0, 0.2, 1]],
  8: [0.6, [0, 0, 0.6, 0], [0.6, 0, 0.6, 1], [0.6, 1, 0, 1], [0, 1, 0, 0], [0, 0.5, 0.6, 0.5]], 9: [0.58, [0.58, 0.52, 0, 0.52], [0, 0.52, 0, 0], [0, 0, 0.58, 0], [0.58, 0, 0.58, 1]],
  h: [0.46, [0, 0, 0, 1], [0, 0.5, 0.46, 0.5], [0.46, 0.5, 0.46, 1]], o: [0.46, [0, 0.5, 0.46, 0.5], [0.46, 0.5, 0.46, 1], [0.46, 1, 0, 1], [0, 1, 0, 0.5]], u: [0.46, [0, 0.5, 0, 1], [0, 1, 0.46, 1], [0.46, 1, 0.46, 0.5]],
  r: [0.34, [0, 0.5, 0, 1], [0, 0.5, 0.36, 0.5]], s: [0.44, [0.44, 0.5, 0, 0.5], [0, 0.5, 0, 0.75], [0, 0.75, 0.44, 0.75], [0.44, 0.75, 0.44, 1], [0.44, 1, 0, 1]],
};
export function letterSlots(lines, minutes, box) {
  const segs = [];
  for (const { text, size, y, gap } of lines) {
    const wide = [...text].reduce((a, ch) => a + LETTERS[ch][0] * size + gap, -gap);
    let x = box.x + (box.w - wide) / 2;
    for (const ch of text) {
      const [w, ...st] = LETTERS[ch];
      for (const [a, b, c, d] of st) segs.push({ x1: x + a * size, y1: y + b * size, x2: x + c * size, y2: y + d * size, n: 1, size });
      x += w * size + gap;
    }
  }
  const len = (s) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
  if (minutes.length < segs.length) return null;
  for (let i = segs.length; i < minutes.length; i++) segs.reduce((a, s) => (len(s) / s.n > len(a) / a.n ? s : a)).n++;
  const out = [];
  for (const s of segs) for (let k = 0; k < s.n; k++) {
    const t = (k + 0.5) / s.n, l = len(s) / s.n;
    out.push({ x: s.x1 + (s.x2 - s.x1) * t, y: s.y1 + (s.y2 - s.y1) * t, len: l - (s.n > 1 ? 1.5 : 0) + (s.n === 1 ? 3 : 0), angle: Math.atan2(s.y2 - s.y1, s.x2 - s.x1), thick: 0, max: s.size });
  }
  out.forEach((o, i) => (o.thick = o.max * clamp(0.055 + bookWidth(minutes[i]) * 0.022, 0.09, 0.19)));
  return out;
}
export { lightAt, clamp };
