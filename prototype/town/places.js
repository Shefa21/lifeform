/* eslint-disable @typescript-eslint/no-unused-expressions */
// The places. Each is a pure function of its entries, so the same data always builds the same thing.
import { rng, MONTHS } from "./data.js";
import { INK, Sheet, box, blob, dark, pale, mix } from "./ink.js";
import { land, water, farLand, foreground, person, tree } from "./land.js";

const CLOTH = ["#2b6675", "#ae3448", "#dfa126", "#26424c", "#7f9a6b", "#c7693f", "#56718f", "#8c4a5e", "#e4d6b4", "#3f7d6d", "#a8763e", "#d9b98a"];
const pick = (list, id, salt = 0) => {
  let h = 2166136261 ^ salt;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return list[(h >>> 0) % list.length];
};
const unit = (id, salt) => pick(Array.from({ length: 97 }, (_, i) => i / 96), id, salt);

// ---------- Library: one book per session, one room per month ----------
export const LIB = { x: 252, y: 822, w: 118, h: 108, dx: 25, dy: 19 };
export const bookWidth = (min) => (min === null ? 3 : Math.min(18, 2.8 + min * 0.046));

function library(s, entries, hits, lights) {
  const months = [...new Set(entries.map((e) => e.month))].sort((a, b) => a - b);
  const { x: X, y: Y, w: W, h: H, dx, dy } = LIB;
  const rooms = months.map((m, i) => ({ month: m, i, x: X + (i % 4) * W, y: Y - Math.floor(i / 4) * H, list: entries.filter((e) => e.month === m) }));
  if (!rooms.length) return rooms;
  const heights = [0, 1, 2, 3].map((c) => rooms.filter((q) => q.i % 4 === c).length);
  const cols = heights.filter(Boolean).length;
  const wall = "#e8d9b5";

  // Shadow on the grass, steps
  s.raw([X - 20, Y - 40, X + cols * W + 160, Y + 30], (c) => {
    c.globalAlpha = 0.26;
    c.fillStyle = "#1d3540";
    c.beginPath();
    c.moveTo(X - 6, Y + 6); c.lineTo(X + cols * W + 4, Y + 6); c.lineTo(X + cols * W + 96, Y - 22); c.lineTo(X + cols * W + 20, Y - 40); c.closePath();
    c.fill();
    c.globalAlpha = 1;
  });
  s.shape(box(X - 9, Y, cols * W + 18, 9), "#b8ab8d", { line: 1.1, shade: "#5a5e58" });
  s.shape([[X + cols * W + 9, Y], [X + cols * W + dx + 9, Y - dy], [X + cols * W + dx + 9, Y - dy + 9], [X + cols * W + 9, Y + 9]], "#8f8871", { line: 0.9 });

  // Right-hand outside wall for each column's exposed floors, then roofs behind the rooms
  heights.forEach((n, c) => {
    const next = heights[c + 1] ?? 0;
    for (let f = next; f < n; f++) {
      const x = X + (c + 1) * W, y = Y - f * H;
      s.shape([[x, y], [x + dx, y - dy], [x + dx, y - dy - H], [x, y - H]], "#bfa980", { line: 1.1, shade: "#5d5a52" });
      s.shape([[x + 7, y - 40], [x + 17, y - 47], [x + 17, y - 78], [x + 12, y - 82], [x + 7, y - 71]], "#6b4a2e", { line: 0.9 });
      s.shape([[x + 8.4, y - 42], [x + 15.6, y - 47.4], [x + 15.6, y - 76], [x + 12, y - 79], [x + 8.4, y - 71]], "#f2c566", { line: 0.5 });
      lights.push({ x: x + 12, y: y - 60, r: 34, i: 0.55 });
      const bricks = [];
      for (let k = 0; k < 9; k++) bricks.push([x + 2 + (k % 3) * 7, y - 12 - k * 11, x + 7 + (k % 3) * 7, y - 15.6 - k * 11]);
      s.strokes(bricks, "#7a6748", 0.6, { alpha: 0.6, near: 0.5 });
    }
  });

  for (const room of rooms) drawRoom(s, room, hits, lights, wall);

  // Roofs: one per run of columns that end at the same floor
  for (let c = 0; c < 4; ) {
    if (!heights[c]) { c++; continue; }
    let e = c;
    while (heights[e + 1] === heights[c]) e++;
    roof(s, X + c * W, X + (e + 1) * W, Y - heights[c] * H, lights, e - c + 1, heights[c]);
    c = e + 1;
  }

  // Ivy climbs the first corner as the building gets taller
  const r = rng(8), tall = heights[0] * H;
  for (let k = 0; k < heights[0] * 26; k++) {
    const y = Y - r() * tall * 0.86, x = X - 4 + (r() - 0.5) * 13 * (1 - (Y - y) / tall / 1.4);
    s.shape(blob(x, y, 3.2 + r() * 2.4, 2.6 + r() * 2, k, 7, 0.25), ["#5e7f46", "#7c9a50", "#486b46"][k % 3], { smooth: true, line: 0.4, amp: 0.3, lineAlpha: 0.6 });
  }
  tree(s, X - 42, Y + 14, 62, 912, "#8aa35c");
  if (cols === 4) tree(s, X + cols * W + 66, Y + 10, 74, 913, "#7f9a58");
  return rooms;
}

function drawRoom(s, room, hits, lights, wall) {
  const { w: W, h: H, dx, dy } = LIB;
  const { x, y, i, list, month } = room;
  const paper = ["#d9a45c", "#8fb0a2", "#c98a6d", "#b7b27a", "#9db4bd", "#d8b071", "#b98a8c", "#a9b98a", "#d1a06a", "#94a9b8", "#c79a7a", "#c98d58"][month];
  const L = x + 4, R = x + W - 4, T = y - H + 8, B = y - 3;
  room.view = { x: x + W / 2, y: y - H / 2, w: W + 14 };
  s.shape(box(x, y - H, W, H), wall, { line: 1.2, amp: 0.5 });
  const clip = new Path2D();
  clip.rect(L, T, R - L, B - T);
  const open = { b: [L, T, R, B] };
  s.raw(open.b, (c) => { c.save(); c.clip(clip); });
  const at = s.items.length;
  // Back wall, left wall, floorboards
  s.shape(box(L + dx, T - dy, R - L, B - T), (c) => {
    const g = c.createLinearGradient(L, 0, R, 0);
    g.addColorStop(0, pale(paper, 0.35)); g.addColorStop(1, dark(paper, 0.18));
    return g;
  }, { line: 0.6 });
  const motif = [];
  for (let a = 0; a < 7; a++) for (let b = 0; b < 3; b++) motif.push([L + dx + 5 + a * 14 + (b % 2) * 7, T + 3 + b * 7, L + dx + 8 + a * 14 + (b % 2) * 7, T + 1 + b * 7, 0.5]);
  s.strokes(motif, dark(paper, 0.35), 0.6, { alpha: 0.5, near: 0.6 });
  s.shape([[L, T], [L + dx, T - dy], [L + dx, B - dy], [L, B]], dark(paper, 0.3), { line: 0.7 });
  s.shape([[L, B], [L + dx, B - dy], [R + dx, B - dy], [R + dx, B]], "#a8703f", { line: 0.7, light: "#e6b577" });
  const boards = [];
  for (let k = 0; k < 9; k++) boards.push([L + k * 13, B, L + k * 13 + dx, B - dy]);
  s.strokes(boards, "#6a4127", 0.5, { alpha: 0.6 });

  // Bookcase
  const sx = L + dx + 3, sw = R - sx - 4, rows = 3, rh = 23.7, sy = B - dy - rows * rh - 3;
  s.shape(box(sx - 2.4, sy - 3, sw + 4.8, rows * rh + 6), "#7a4c2c", { line: 0.8, amp: 0.3, light: "#b57c48" });
  s.shape(box(sx - 4, sy - 5.4, sw + 8, 3), "#9a6438", { line: 0.6, amp: 0.2 });
  s.raw([sx, sy, sx + sw, sy + rows * rh], (c) => {
    c.fillStyle = "#54331f";
    for (let k = 0; k < rows; k++) c.fillRect(sx, sy + k * rh, sw, rh - 1.6);
    c.fillStyle = "#24150f";
    c.globalAlpha = 0.5;
    for (let k = 0; k < rows; k++) c.fillRect(sx, sy + k * rh, sw, 2.2);
    c.globalAlpha = 1;
  });
  const need = list.reduce((a, e) => a + bookWidth(e.minutes) + 0.12, 0);
  const squeeze = Math.min(1, (rows * sw * 0.97) / (need + rows * 8));
  let row = 0, bx = sx + 0.8;
  room.books = list.map((e) => {
    const t = bookWidth(e.minutes) * squeeze;
    if (bx + t > sx + sw - 0.6 && row < rows - 1) row++, (bx = sx + 0.8);
    const h = 16 + unit(e.id, 3) * 4.6, base = sy + (row + 1) * rh - 1.7;
    const b = { id: e.id, entry: e, x: bx, y: base - h, w: t, h, color: pick(CLOTH, e.id, 1), band: unit(e.id, 9) };
    bx += t + 0.12;
    hits.push({ id: e.id, place: "library", entry: e, x: b.x, y: b.y, w: b.w, h: b.h, book: b });
    return b;
  });
  s.raw([sx, sy, sx + sw, sy + rows * rh], (c, z) => { for (const b of room.books) drawBook(c, b, z); });

  // A little furniture, different in each room
  const k = i % 6;
  if (k === 0 || k === 3) {
    s.shape([[L + 6, B - 3], [L + 5, B - 20], [L + 10, B - 25], [L + 15, B - 21], [L + 16, B - 12], [L + 25, B - 12], [L + 26, B - 3]], k ? "#56718f" : "#ae3448", { line: 0.7, amp: 0.4, smooth: false, shade: "#3b1d28", light: "#f0a58c" });
    person(s, L + 17, B - 6, 21, k ? "#dfa126" : "#2b6675");
    s.shape([[L + 20, B - 17], [L + 24, B - 18.5], [L + 28, B - 17], [L + 24, B - 14.6]], "#f6ecd2", { line: 0.35, amp: 0.1 });
  } else if (k === 1 || k === 4) {
    s.line([[L + 12, B - 2], [L + 22, B - dy - 66]], "#8a5a33", 1.3, { amp: 0.2 });
    s.line([[L + 20, B - 2], [L + 29, B - dy - 66]], "#8a5a33", 1.3, { amp: 0.2 });
    s.strokes(Array.from({ length: 9 }, (_, q) => [L + 13 + q * 1.05, B - 9 - q * 8.6, L + 20.6 + q * 1, B - 9 - q * 8.6]), "#a8703f", 1.1, { alpha: 1 });
  } else {
    s.shape([[L + 5, B - 14], [L + 30, B - 14], [L + 33, B - 17], [L + 8, B - 17]], "#b87f4a", { line: 0.6, amp: 0.2 });
    s.strokes([[L + 7, B - 14, L + 7, B - 2], [L + 28, B - 14, L + 28, B - 2]], "#7a4c2c", 1.4, { alpha: 1 });
    s.shape(blob(L + 13, B - 23, 5, 6, i, 9, 0.3), "#5e7f46", { smooth: true, line: 0.5, amp: 0.4 });
    s.shape([[L + 10.5, B - 21], [L + 15.5, B - 21], [L + 14.6, B - 16], [L + 11.4, B - 16]], "#c7693f", { line: 0.5, amp: 0.1 });
  }
  if (i % 4 === 2) cat(s, x + W * 0.62, B - 2);
  // Hanging lamp
  const lx = L + 21;
  s.line([[lx, T], [lx, T + 17]], INK, 0.5, { amp: 0.1 });
  s.shape([[lx - 7, T + 24], [lx - 3, T + 17], [lx + 3, T + 17], [lx + 7, T + 24]], "#dfa126", { line: 0.6, amp: 0.15 });
  s.shape(blob(lx, T + 25, 2.2, 1.9, 1, 8, 0.03), "#fff0b8", { line: 0, smooth: true });
  lights.push({ x: lx, y: T + 26, r: 26, i: 0.8, flicker: 1 }, { room: [L, T, R, B] });
  // Soft shade under the ceiling, so the room has depth
  s.raw(open.b, (c) => {
    const g = c.createLinearGradient(0, T, 0, T + 34);
    g.addColorStop(0, "rgba(38,28,40,.4)"); g.addColorStop(1, "rgba(38,28,40,0)");
    c.fillStyle = g;
    c.fillRect(L, T, R - L, 34);
  });
  for (let q = at; q < s.items.length; q++) s.items[q].b = open.b; // everything inside shares the clip
  s.raw(open.b, (c) => c.restore());
  s.shape(box(L, T, R - L, B - T), null, { line: 1.1, amp: 0.35 });
  s.shape(box(x + W / 2 - 14, y - H + 0.6, 28, 6.4), "#f6ecd2", { line: 0.5, amp: 0.15 });
  s.raw([x, y - H, x + W, y - H + 8], (c) => {
    c.fillStyle = INK;
    c.font = '4.6px "Tiro Bangla", serif';
    c.textAlign = "center";
    c.fillText(MONTHS[month], x + W / 2, y - H + 5.4);
  }, 0.9);
}

export function drawBook(c, b, z) {
  const { x, y, w, h, color } = b, px = w * z;
  const plain = b.entry.minutes === null;
  c.fillStyle = plain ? pale(color, 0.45) : color;
  c.fillRect(x, y, w, h);
  if (px < 1.6) return;
  c.fillStyle = "rgba(255,240,205,.34)";
  c.fillRect(x + w * 0.1, y + 0.2, w * 0.17, h - 0.3);
  c.fillStyle = "rgba(20,20,40,.28)";
  c.fillRect(x + w * 0.76, y, w * 0.24, h);
  if (!plain) {
    c.fillStyle = b.band > 0.5 ? "#f0cf83" : "#f4ead0";
    c.fillRect(x + w * 0.06, y + h * 0.1, w * 0.88, 0.5);
    c.fillRect(x + w * 0.06, y + h * 0.88, w * 0.88, 0.5);
    if (b.band > 0.35) c.fillRect(x + w * 0.06, y + h * 0.14, w * 0.88, 0.14);
  }
  c.strokeStyle = "rgba(28,24,30,.85)";
  c.lineWidth = Math.min(0.34, w * 0.14);
  c.strokeRect(x, y, w, h);
  if (px > 11) {
    // The spine carries the start of the sentence
    c.save();
    c.beginPath();
    c.rect(x, y + h * 0.17, w, h * 0.69);
    c.clip();
    c.translate(x + w / 2, y + h * 0.185);
    c.rotate(Math.PI / 2);
    c.fillStyle = plain ? INK : ["#e4d6b4", "#d9b98a", "#dfa126"].includes(color) ? INK : "#fbf1d6";
    const f = Math.min(2.5, w * 0.5);
    c.scale(f / 20, f / 20);
    c.font = '20px "Tiro Bangla", serif';
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillText(b.entry.text, 0, 0);
    c.restore();
  }
}

function cat(s, x, y) {
  const c = "#d8893c";
  s.line([[x + 6, y - 1], [x + 11, y - 1.5], [x + 13, y - 5], [x + 11, y - 7]], c, 1.7, { smooth: true, alpha: 1, amp: 0.1 });
  s.shape(blob(x + 2, y - 3.2, 6, 3.6, 2, 10, 0.05), c, { smooth: true, line: 0.45, amp: 0.1 });
  s.shape([[x - 7, y - 4], [x - 6.8, y - 9.4], [x - 4.8, y - 7.8], [x - 2.8, y - 7.8], [x - 1, y - 9.4], [x - 0.8, y - 4], [x - 4, y - 2.2]], c, { line: 0.45, amp: 0.1 });
}

function roof(s, x1, x2, y, lights, cols, floors) {
  const { dx, dy } = LIB, h = 46 + cols * 7, tile = "#ae4a45";
  const A = [x1 - 9, y + 3], B = [x2 + 9, y + 3], C = [x2 + dx + 9, y - dy + 1];
  const P = [x1 + 24, y - h - dy / 2], Q = [x2 - 8, y - h - dy / 2];
  s.shape([B, C, Q], dark(tile, 0.42), { line: 1.1 });
  s.shape([A, B, Q, P], (c) => {
    const g = c.createLinearGradient(x1, y - h, x2, y);
    g.addColorStop(0, "#c86a52"); g.addColorStop(1, "#98394a");
    return g;
  }, { line: 1.3 });
  const tiles = [], r = rng(x1 + y);
  for (let k = 1; k < 9; k++) {
    const t = k / 9, l = A[0] + (P[0] - A[0]) * t, rr = B[0] + (Q[0] - B[0]) * t, yy = A[1] + (P[1] - A[1]) * t;
    for (let q = l + 4 + (k % 2) * 5; q < rr - 8; q += 10) if (r() > 0.22) tiles.push([q, yy, q + 8, yy, -0.28]);
  }
  s.strokes(tiles, "#5c2331", 0.75, { alpha: 0.6 });
  s.line([P, Q], "#e8b58c", 1.6, { amp: 0.5, alpha: 0.9 });
  s.shape(box(x1 - 11, y + 1, x2 - x1 + 22, 5), "#f0e0b8", { line: 0.9, amp: 0.4 });
  // Dormers
  for (let k = 0; k < cols; k++) {
    const mx = x1 + (k + 0.55) * ((x2 - x1) / cols), my = y - h * 0.3;
    s.shape([[mx - 10, my], [mx - 10, my - 17], [mx, my - 27], [mx + 10, my - 17], [mx + 10, my]], "#e8d9b5", { line: 0.9 });
    s.shape([[mx - 5, my - 2], [mx - 5, my - 13], [mx, my - 18], [mx + 5, my - 13], [mx + 5, my - 2]], "#f2c566", { line: 0.7 });
    s.strokes([[mx, my - 2, mx, my - 17], [mx - 5, my - 9, mx + 5, my - 9]], "#6b4a2e", 0.7, { alpha: 0.9 });
    s.shape([[mx - 13, my - 15], [mx, my - 29], [mx + 13, my - 15], [mx + 11, my - 13], [mx, my - 25], [mx - 11, my - 13]], "#98394a", { line: 0.7 });
    lights.push({ x: mx, y: my - 9, r: 24, i: 0.6 });
  }
  const chim = x1 + 38;
  s.shape(box(chim, y - h - 24, 13, 27), "#a96a4e", { line: 1, shade: "#55303a" });
  s.shape(box(chim - 2, y - h - 28, 17, 5), "#d9c29a", { line: 0.8 });
  lights.push({ smoke: [chim + 6, y - h - 29] });
  if (cols === 4 && floors === 3) {
    // A full year of study earns nothing extra: the clock simply closes the ridge of a whole building
    const cx = (P[0] + Q[0]) / 2 + 4, cy = P[1];
    s.shape(box(cx - 19, cy - 34, 38, 38), "#e8d9b5", { line: 1.1, shade: "#6d6552" });
    s.shape([[cx + 19, cy + 4], [cx + 29, cy - 4], [cx + 29, cy - 41], [cx + 19, cy - 34]], "#b59c72", { line: 1 });
    s.shape(blob(cx, cy - 16, 11, 11, 3, 16, 0.01), "#fbf1d6", { smooth: true, line: 1, amp: 0.1 });
    s.strokes([[cx, cy - 16, cx, cy - 24], [cx, cy - 16, cx + 5.5, cy - 13]], INK, 1.2, { alpha: 1 });
    s.shape([[cx - 23, cy - 33], [cx + 23, cy - 33], [cx + 33, cy - 42], [cx + 5, cy - 74], [cx + 3, cy - 74]], "#2b6675", { line: 1.1, shade: "#132f3c", light: "#8fc0bb" });
    s.line([[cx + 4, cy - 74], [cx + 4, cy - 92]], INK, 1.1, { amp: 0.2 });
    s.shape([[cx + 4, cy - 92], [cx + 20, cy - 88], [cx + 4, cy - 83]], "#dfa126", { line: 0.7 });
    lights.push({ x: cx, y: cy - 16, r: 24, i: 0.5 });
  }
}

// ---------- Bridge: one stone per session, laid where the wall is shortest ----------
export const BR = { x: 58, y: 1168, len: 800, rows: 5, rh: 7, span: 100, dx: 17, dy: 13 };
export const stoneWidth = (min) => (min === null ? 5.5 : Math.min(34, 4 + min * 0.095));
const STONE = ["#d8c49a", "#cbb58a", "#e2d2ab", "#bfae8d", "#d6b889", "#c9bfa4"];

function bridge(s, entries, hits, lights) {
  if (!entries.length) return null;
  const { x: X, y: Y, len, rows, rh, span, dx, dy } = BR;
  const tiers = [];
  let ends;
  for (const e of entries) {
    if (!ends || Math.min(...ends) >= len) (ends = Array(rows).fill(0)), tiers.push({ stones: [], ends });
    const r = ends.indexOf(Math.min(...ends)); // the shortest course gets the next stone
    const w = Math.min(stoneWidth(e.minutes), len - ends[r]);
    tiers[tiers.length - 1].stones.push({ e, r, x: ends[r], w });
    ends[r] += w < 5 ? len : w;
  }
  const info = { reach: 0, stones: [] };
  tiers.forEach((t, n) => {
    const lift = n * 62, top = Y - lift, wall = rows * rh, foot = n ? top + wall + 27 : 1300;
    const built = Math.min(len, Math.max(...t.ends));
    info.reach = Math.max(info.reach, built);
    const piers = Math.floor(built / span);
    // Back of the arches first, then the front
    const k = n ? 0.5 : 1, sp = span * k, count = Math.min(len / sp, Math.ceil(built / sp - 0.12));
    for (let a = 0; a < count; a++) {
      const l = X + a * sp, r = Math.min(l + sp, X + Math.max(built, a * sp + 14)), pw = n ? 7 : 15, y0 = top + wall, crown = y0 + (n ? 3 : 8);
      const done = l + sp <= X + built + 2;
      if (!n) s.shape([[l - pw / 2 + dx, y0], [l + pw / 2 + dx, y0], [l + pw / 2 + dx + 2, foot - dy], [l - pw / 2 + dx - 2, foot - dy]], "#7d7562", { line: 0.8 });
      if (done) {
        const arch = [];
        const il = l + pw / 2, ir = l + sp - pw / 2, spring = n ? foot - 4 : y0 + 46;
        for (let q = 0; q <= 14; q++) arch.push([il + ((ir - il) * q) / 14, spring - Math.sin((q / 14) * Math.PI) ** 0.75 * (spring - crown)]);
        const under = arch.map(([ax, ay]) => [ax + dx * k, ay - dy * k]);
        s.shape([...arch.slice(0, 9), ...under.slice(0, 9).reverse()], "#6f6858", { line: 0.6 });
        s.shape([[l, y0 - 1], [l + sp, y0 - 1], [l + sp, foot], [ir, foot], ...arch.slice().reverse(), [il, foot], [l, foot]], (c) => {
          const g = c.createLinearGradient(0, y0, 0, foot);
          g.addColorStop(0, "#c4ad80"); g.addColorStop(1, "#8b7c62");
          return g;
        }, { line: 1, amp: 0.5 });
        s.strokes(arch.slice(1, -1).map(([ax, ay], q) => {
          const ang = ((q + 1) / 14) * Math.PI;
          return [ax, ay, ax - Math.cos(ang) * 6 * k, ay - Math.sin(ang) * 6 * k];
        }), "#6b5d45", 0.8, { alpha: 0.75 });
      } else {
        s.shape(box(l - pw / 2, y0, pw, foot - y0), "#b7a37c", { line: 1, shade: "#5d5a52" });
        // Timber holds up the part still being built
        const wood = [];
        for (let q = l + 14; q < r + 6; q += 17) wood.push([q, y0 + 2, q, foot + 4], [q, y0 + 6, q + 15, y0 + 40], [q + 15, y0 + 6, q, y0 + 40]);
        s.strokes(wood, "#8a5a33", 2, { alpha: 0.95 });
        s.strokes([[l + 6, y0 + 2, r + 16, y0 + 2], [l + 6, y0 + 42, r + 14, y0 + 42]], "#a8703f", 2.6, { alpha: 1 });
      }
    }
    if (!n) {
      const wet = [];
      for (let a = 0; a <= piers; a++) for (let q = 0; q < 6; q++) wet.push([X + a * span - 12 + q * 2, foot + 5 + q * 7, X + a * span + 14 - q, foot + 5 + q * 7, 0.08]);
      s.strokes(wet, "#20485a", 3, { alpha: 0.4 });
      s.strokes(wet.filter((_, i) => i % 6 === 0).map(([a, b, c, d]) => [a - 6, b - 4, c + 6, d - 4, 0.1]), "#eaf3e6", 1.3, { alpha: 0.8 });
    }
    // Roadway, then the wall of stones
    s.shape([[X, top], [X + built, top], [X + built + dx, top - dy], [X + dx, top - dy]], "#e7d9b4", { line: 0.9, light: "#fff6d8" });
    const pave = [];
    for (let q = 12; q < built; q += 13) pave.push([X + q, top, X + q + dx, top - dy]);
    s.strokes(pave, "#a08e67", 0.5, { alpha: 0.6 });
    s.line([[X + dx, top - dy - 4], [X + built + dx, top - dy - 4]], "#b9a57b", 5, { amp: 0.3, alpha: 1 });
    s.line([[X + dx, top - dy - 7], [X + built + dx, top - dy - 7]], INK, 0.7, { amp: 0.4 });
    const pr = rng(4 + n);
    for (const { e, r, x, w } of t.stones) {
      const st = { x: X + x + 0.35, y: top + (rows - 1 - r) * rh + 0.35, w: Math.max(1.5, w - 0.7), h: rh - 0.7 };
      const c = pick(STONE, e.id, 4), empty = e.minutes === null;
      s.shape(box(st.x, st.y, st.w, st.h), empty ? "#efe8d3" : c, { line: 0.7, amp: 0.45, step: 9, ink: "#5a4d38", light: pale(c, 0.6), shade: dark(c, 0.5) });
      if (st.w > 10) s.strokes(Array.from({ length: 4 }, () => { const a = st.x + 2 + pr() * (st.w - 6), b = st.y + 2 + pr() * 4; return [a, b, a + 2 + pr() * 2, b + pr()]; }), "#7c6c4c", 0.45, { alpha: 0.7, near: 1.2 });
      const hit = { id: e.id, place: "bridge", entry: e, ...st, color: c };
      hits.push(hit);
      info.stones.push(hit);
    }
  });
  const last = tiers[tiers.length - 1], end = X + Math.min(len, Math.max(...last.ends)), top = Y - (tiers.length - 1) * 62;
  info.end = end;
  if (Math.min(...last.ends) < len) {
    // The mason and a small crane stand where the work stopped
    const cx = end - 26;
    s.line([[cx, top - 6], [cx + 2, top - 62]], "#8a5a33", 3, { amp: 0.4, alpha: 1 });
    s.line([[cx - 16, top - 54], [cx + 44, top - 70]], "#a8703f", 2.6, { amp: 0.4, alpha: 1 });
    s.strokes([[cx + 42, top - 69, cx + 42, top - 30], [cx + 2, top - 62, cx + 42, top - 69, 0.1]], INK, 0.7, { alpha: 0.9 });
    s.shape(box(cx + 34, top - 31, 16, 9), "#d8c49a", { line: 0.8 });
    person(s, cx - 24, top - 3, 24, "#dfa126");
  } else person(s, X + 640, top - 4, 23, "#ae3448", { flip: 1 }), person(s, X + 624, top - 4, 21, "#26424c");
  s.shape(box(X - 14, Y - 14, 15, 58), "#d2bd90", { line: 1, shade: "#5d5a52" });
  s.shape([[X - 17, Y - 14], [X - 7, Y - 24], [X + 4, Y - 14]], "#e7d9b4", { line: 0.9 });
  lights.push({ x: X - 6, y: Y - 30, r: 40, i: 0.6 });
  s.shape(blob(X - 6.5, Y - 28, 4, 4.6, 5, 9, 0.02), "#ffe6a0", { line: 0.7, smooth: true, amp: 0.1 });
  return info;
}

// ---------- Friends: one long table, a chair and a lamp for each time together ----------
export const TB = { x: 96, len: 830, seat: 15.6 };
export const lampSize = (min) => (min === null ? 1.8 : Math.min(5.6, 2 + min * 0.0135));
const LAMPS = ["#f7c65a", "#f2a65a", "#f6d98a", "#ef8f5e", "#f9e2a0", "#e98a7a"];

function table(s, entries, hits, lights) {
  if (!entries.length) return null;
  const per = Math.floor(TB.len / TB.seat) * 2;
  for (let q = 0; q * per < entries.length; q++) {
    const list = entries.slice(q * per, (q + 1) * per), shift = q * 52;
    const yy = (x) => 968 + shift * 0.5 - (q ? 68 * q : 0) + Math.sin((x - 96) / 172) * 19;
    const pairs = Math.ceil(list.length / 2), end = TB.x + pairs * TB.seat;
    const along = (dy, a = TB.x - 5, b = end + 5) => { const p = []; for (let x = a; x < b; x += 9) p.push([x, yy(x) + dy]); p.push([b, yy(b) + dy]); return p; };
    s.raw([TB.x - 20, 900 + shift - 80, end + 40, 1060 + shift], (c) => {
      c.globalAlpha = 0.2; c.strokeStyle = "#1d3540"; c.lineWidth = 26; c.lineCap = "round"; c.beginPath();
      along(17).forEach(([x, y], i) => (i ? c.lineTo(x + 6, y) : c.moveTo(x + 6, y))); c.stroke(); c.globalAlpha = 1; c.lineCap = "butt";
    });
    const seat = list.map((e, i) => {
      const back = i % 2 === 0, x = TB.x + (i >> 1) * TB.seat + TB.seat / 2 + (back ? 0 : 1.5);
      return { e, back, x, y: yy(x) + (back ? -4 : 24) };
    });
    // Posts and strings of lamps go behind the table
    const post = (x) => [x, yy(x) - 12, yy(x) - 74];
    const posts = [];
    for (let x = TB.x - 12; x < end + 12 + TB.seat * 5; x += TB.seat * 6) posts.push(Math.min(x, end + 14));
    for (const x of new Set(posts)) { const [px, a, b] = post(x); s.line([[px, a], [px + 1, b]], "#6a4730", 2.3, { amp: 0.5, alpha: 1 }); }
    const rope = (x) => {
      const n = Math.max(0, posts.findIndex((p) => p >= x) - 1), a = posts[n], b = posts[n + 1] ?? a + 1, t = (x - a) / (b - a);
      return yy(a) - 73 + (yy(b) - yy(a)) * t + Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 17;
    };
    const cord = []; for (let x = posts[0]; x <= posts[posts.length - 1]; x += 5) cord.push([x, rope(x)]);
    s.line(cord, "#3a3230", 0.9, { amp: 0.15 });
    const chair = ({ e, x, y, back }) => {
      const c = pick(["#c7693f", "#2b6675", "#e4d6b4", "#8a5a33", "#ae3448", "#7f9a6b", "#dfa126"], e.id, 6), style = Math.floor(unit(e.id, 7) * 3), w = 10.4, h = 19;
      const l = x - w / 2;
      if (!back) s.strokes([[l + 1, y - 7, l + 0.4, y + 2], [l + w - 1, y - 7, l + w - 0.4, y + 2]], dark(c, 0.35), 1.3, { alpha: 1 });
      s.shape([[l, y - 8], [l + w, y - 8], [l + w + 1.4, y - 5], [l + 1, y - 5]], pale(c, 0.15), { line: 0.55, amp: 0.15 });
      if (style === 0) s.shape([[l, y - 7], [l, y - h], [l + w / 2, y - h - 2.4], [l + w, y - h], [l + w, y - 7], [l + w - 2, y - 7], [l + w - 2, y - h + 2.5], [l + 2, y - h + 2.5], [l + 2, y - 7]], c, { line: 0.6, amp: 0.2 });
      else if (style === 1) s.shape(blob(x, y - 14, w / 2, 6.4, 4, 12, 0.03), c, { line: 0.6, smooth: true, amp: 0.15, light: pale(c, 0.5) });
      else s.shape(box(l, y - h, w, 5), c, { line: 0.6, amp: 0.2 }), s.shape(box(l, y - h + 7, w, 3), c, { line: 0.5, amp: 0.2 });
      if (style !== 1) s.strokes([[l + 0.8, y - h, l + 0.8, y - 6], [l + w - 0.8, y - h, l + w - 0.8, y - 6]], dark(c, 0.3), 1.3, { alpha: 1 });
      hits.push({ id: e.id, place: "table", entry: e, x: l, y: y - h - 1, w, h: h + 2, color: c, twin: null });
    };
    seat.filter((q) => q.back).forEach(chair);
    s.shape([...along(-6), ...along(7).reverse()], "#fbf3df", { line: 0.9, amp: 0.3, smooth: false });
    s.shape([...along(7), ...along(17).reverse()], (c, b) => { const g = c.createLinearGradient(0, b[1], 0, b[3]); g.addColorStop(0, "#eadfc4"); g.addColorStop(1, "#c9b994"); return g; }, { line: 0.9, amp: 0.5 });
    s.line(along(13.6), "#ae3448", 1.5, { amp: 0.3, smooth: true, alpha: 0.9 });
    const fold = []; for (let x = TB.x; x < end; x += 8.2) fold.push([x, yy(x) + 8, x + 1, yy(x) + 16]);
    s.strokes(fold, "#9b8a66", 0.55, { alpha: 0.6 });
    const pr = rng(31 + q);
    for (const { x, back } of seat) {
      const y = yy(x) + (back ? -2.6 : 3.4);
      s.shape(blob(x, y, 3.5, 1.7, 2, 9, 0.02), "#f4e8cf", { line: 0.45, smooth: true, amp: 0.1 });
      s.shape(blob(x, y - 0.3, 1.8, 0.9, 2, 8, 0.1), ["#c7693f", "#dfa126", "#7f9a6b", "#ae3448"][(pr() * 4) | 0], { line: 0, smooth: true });
      if (back && pr() > 0.45) s.shape(box(x + 5, y - 5.4, 2.4, 6.6), ["#2b6675", "#7f9a6b", "#e98a7a"][(pr() * 3) | 0], { line: 0.4, amp: 0.1 });
    }
    seat.filter((q) => !q.back).forEach(chair);
    seat.forEach(({ e, x, back }, i) => {
      const r = lampSize(e.minutes), lx = x + (back ? -2 : 2), y0 = rope(lx), y = y0 + (back ? 4 : 11 + (i % 3) * 3) + r, c = e.minutes === null ? "#efe4c6" : pick(LAMPS, e.id, 2);
      s.line([[lx, y0], [lx, y - r]], "#3a3230", 0.5, { amp: 0.05 });
      s.shape(blob(lx, y, r, r * 1.14, 2, 11, 0.02), c, { smooth: true, line: 0.6, amp: 0.1, light: "#fff6cf", ink: "#7a4a24" });
      s.strokes([[lx - r * 0.5, y - r * 1.08, lx + r * 0.5, y - r * 1.08], [lx - r * 0.4, y + r * 1.08, lx + r * 0.4, y + r * 1.08]], "#7a4a24", 0.9, { alpha: 1 });
      lights.push({ x: lx, y, r: 8 + r * 4.4, i: 0.75, lamp: 1, size: r, color: c, flicker: i % 4 === 0 });
      hits.push({ id: e.id, place: "table", entry: e, x: lx - r, y: y - r, w: r * 2, h: r * 2, color: c, lamp: 1 });
    });
    if (!q) {
      cat(s, TB.x - 14, 1000);
      person(s, end + 24, yy(end) + 14, 27, "#2b6675", { flip: -1 });
      if (pairs > 20) person(s, end + 40, yy(end) + 20, 25, "#c7693f", { flip: -1, hair: "#1c1a1c" });
    }
  }
  return { mid: TB.x + 100 };
}

// ---------- The whole town ----------
export function build(entries) {
  const s = new Sheet(), hits = [], lights = [];
  const of = (p) => entries.filter((e) => e.place === p);
  land(s);
  const rooms = library(s, of("library"), hits, lights);
  table(s, of("table"), hits, lights);
  water(s);
  farLand(s);
  const span = bridge(s, of("bridge"), hits, lights);
  foreground(s);
  return { items: s.items, hits, lights, rooms, span, byId: new Map(hits.filter((h) => !h.lamp).map((h) => [h.id, h])) };
}
export { mix, MONTHS };
