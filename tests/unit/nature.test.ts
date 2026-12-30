import { describe, expect, it } from "vitest";
import { alive, dayIndex, groveAt, groveOf, groveSight, lifeOf, monthOfIndex, nearestGrove, PEAKS, peakSight, risen, riseOf, valleyLand, yearIndex } from "@/world/nature";
import { HOME, PLAN, toLocal, type V3 } from "@/world/plan";
import { route } from "@/world/route";
import { height, shoreDistance } from "@/world/terrain";
import { build, monthsOf, PLACE_IDS, wallsOf, type Category, type Entry } from "@/world/town";
import { Travel } from "@/world/travel";

const all = Array.from({ length: 366 }, (_, i) => i), home = { yaw: 0.05, pitch: 0.11 };
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 864e5).toISOString().slice(0, 10));
const cats: Category[] = [{ id: "s", name: "Social media", place: null, kind: "less", weeklyTarget: null }];
const log = (dates: string[]): Entry[] => dates.map((date, i) => ({ id: `e${i}`, date, text: "Made up", minutes: null, categoryId: "s", goal: null, piece: null }));

describe("groves", () => {
  it("gives each of the 366 days its own spot, and February 29 too", () => {
    const seen = new Set(days("2028-01-01", 366).map(dayIndex));
    expect(seen.size).toBe(366);
    expect([dayIndex("2027-03-01"), dayIndex("2028-03-01"), monthOfIndex(59), monthOfIndex(60)]).toEqual([60, 60, 1, 2]);
    expect(new Set(all.map((i) => { const g = groveAt(i, 0); return `${g.x.toFixed(1)},${g.z.toFixed(1)}`; })).size).toBe(366);
  });
  it("keeps every tree on dry ground and apart from the others, for four years", () => {
    const first = all.map((i) => groveAt(i, 0));
    for (const i of all) for (const y of [0, 1, 2, 3]) { const g = groveAt(i, y); expect(shoreDistance(g.x, g.z), `day ${i} year ${y}`).toBeGreaterThan(0.8); expect(height(g.x, g.z), `day ${i} year ${y}`).toBeGreaterThan(0.15); }
    for (const a of first) for (const b of first) if (a.index < b.index) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(4);
  });
  it("puts a second year beside the first, never on top of it", () => {
    expect([yearIndex("2027-05-01"), yearIndex("2028-05-01"), yearIndex("2031-05-01")]).toEqual([0, 1, 0]);
    for (const i of all) { const a = groveAt(i, 0), b = groveAt(i, 1); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.2); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(5.5); }
  });
  it("shows the first week from the shore, on a laptop, and its first tree on a phone", () => {
    const aside = (i: number) => Math.abs(Math.atan2(groveAt(i, 0).x, 0.2 - groveAt(i, 0).z)) * 57.3;
    for (let i = 0; i < 7; i++) expect(aside(i), `day ${i + 1}`).toBeLessThan(32);
    expect(aside(0)).toBeLessThan(13);
  });
  it("grows nothing before the first entry, and missed days take nothing away", () => {
    const none = lifeOf([]), some = lifeOf(["2027-01-01", "2027-01-09"]), full = lifeOf(days("2027-01-01", 365));
    for (let x = -100; x < 100; x += 7) for (let z = -200; z < -5; z += 7) for (const rank of [0, 0.5, 0.99]) {
      const g = nearestGrove(x, z);
      expect(alive(none, g.index, g.far, rank)).toBe(false);
      if (alive(some, g.index, g.far, rank)) expect(alive(lifeOf(["2027-01-01", "2027-01-09", "2027-02-20"]), g.index, g.far, rank)).toBe(true);
      if (g.index !== 59) expect(alive(full, g.index, g.far, rank)).toBe(true);
    }
  });
});

describe("mountains", () => {
  const flat = (rise: ReturnType<typeof risen>) => valleyLand((x, z) => 600 + x * 0.01 + z * 0.01, rise);
  const top = (m: number, k = 1): [number, number] => [Math.sin((PEAKS[m].at * Math.PI * k) / 180) * PEAKS[m].far, -Math.cos((PEAKS[m].at * Math.PI) / 180) * PEAKS[m].far];
  it("rise with every logged day, and a full month rises all the way", () => {
    expect(riseOf(0, "2027-02")).toBe(0);
    for (let d = 1; d <= 31; d++) expect(riseOf(d, "2027-01")).toBeGreaterThan(riseOf(d - 1, "2027-01"));
    expect([riseOf(28, "2027-02"), riseOf(29, "2028-02"), riseOf(30, "2027-04"), riseOf(31, "2027-12")]).toEqual([1, 1, 1, 1]);
  });
  it("each lift their own land and leave the others low", () => {
    for (let m = 0; m < 12; m++) {
      const land = flat(risen([[`2027-${String(m + 1).padStart(2, "0")}`, 31]])), bare = flat(risen([]));
      expect(land(...top(m)).y, `month ${m + 1}`).toBeGreaterThan(bare(...top(m)).y + 200);
      for (let k = 0; k < 12; k++) if (k !== m) expect(land(...top(k)).y, `month ${m + 1} at ${k + 1}`).toBeLessThan(land(...top(m)).y);
    }
  });
  it("are low and bare before any month, and exactly the full valley after twelve", () => {
    const carved = (x: number, z: number) => 40 + Math.abs(x) * 0.2 - z * 0.1, bare = valleyLand(carved, risen([])), full = valleyLand(carved, risen(monthsOf(days("2027-01-01", 365)).entries()));
    for (const far of [400, 900, 1500, 3000]) for (const a of [-0.8, -0.3, 0, 0.4, 0.9]) { const x = Math.sin(a) * far, z = -Math.cos(a) * far; expect(bare(x, z).y).toBeLessThan(110); expect(full(x, z).y).toBeCloseTo(carved(x, z), 1); }
  });
  it("never lower a mountain when another day or a second year is added", () => {
    const one = flat(risen([["2027-03", 9]])), two = flat(risen([["2027-03", 10], ["2028-03", 31], ["2028-07", 12]]));
    for (let far = 260; far < 5000; far *= 1.3) for (let a = -0.95; a < 1; a += 0.19) { const x = Math.sin(a) * far, z = -Math.cos(a) * far; expect(two(x, z).y).toBeGreaterThanOrEqual(one(x, z).y - 0.01); }
  });
});

describe("visiting a day or a month", () => {
  /** The first thing the camera would hit on its way, or null. */
  function hits(name: string, way: ReturnType<typeof route>, index = -1) {
    for (let s = 0; s <= 1; s += 0.02) {
      const { eye } = way.at(s), where = `${name} at ${s.toFixed(2)} (${eye.map((v) => v.toFixed(1))})`;
      for (const id of PLACE_IDS) { const p = PLAN[id], [x, y, z] = toLocal(p.at, p.turn, eye as V3); if (p.walls.some(([a, b, c, i, j, k]) => Math.abs(x - a) < i + 0.12 && Math.abs(y - b) < j && Math.abs(z - c) < k + 0.12)) return `${where} goes through the ${id}`; }
      if (eye[1] < Math.max(0, height(eye[0], eye[2])) + 0.5) return `${where} is underground or under water`;
      if (s > 0.98 && index >= 0) { const n = nearestGrove(eye[0], eye[2]); if (n.far < 0.9) return `${where} stands in a tree`; }
    }
    return null;
  }
  // In four parts: together they take about five seconds, the most one test may take
  it.each([0, 1, 2, 3])("never flies through a wall or the ground, for all 366 trees (part %i of 0 to 3)", (part) => {
    expect(all.filter((i) => i % 4 === part).map((i) => hits(`day ${i}`, route({ ...groveSight(i, 0), stop: "day" }, null, home), i)).filter(Boolean)).toEqual([]);
  });
  it("never flies through a wall or the ground, for all mountains", () => {
    for (const range of [0, 1]) for (let m = 0; m < 12; m++) expect(hits(`month ${m} range ${range}`, route({ ...peakSight(m, range, 1), stop: "month" }, null, home))).toBeNull();
  });
  it("goes to a tree, on to the next logged day, and home again", () => {
    const town = build(log(["2027-01-01", "2027-01-02", "2027-01-05", "2027-02-03"]), cats, {}, 0), t = new Travel(home, town), run = () => { let e = t.step(0).eye; for (let k = 0; k < 900; k++) e = t.step(1 / 60).eye; return e; };
    t.go({ kind: "day", date: "2027-01-02" }); run(); expect([t.stop, t.look?.date]).toEqual(["day", "2027-01-02"]);
    expect([t.next(-1)?.date, t.next(1)?.date]).toEqual(["2027-01-01", "2027-01-05"]);
    t.go(t.next(1)!); run(); expect([t.stop, t.look?.date]).toEqual(["day", "2027-01-05"]);
    t.go({ kind: "month", date: "2027-02" }); run(); expect([t.stop, t.look?.date, t.next(1)]).toEqual(["month", "2027-02", null]);
    t.go({ kind: "month", date: "2027-06" }); expect(t.look?.date).toBe("2027-02"); // nothing was logged in June
    t.back(); expect([run(), t.stop, t.look]).toEqual([HOME, "valley", null]);
    t.go({ kind: "day", date: "2027-02-03" }); run(); t.refresh(build(log(["2027-01-01"]), cats, {}, 0)); expect([t.stop, t.look]).toEqual(["valley", null]);
  });
});

describe("days in the town", () => {
  it("counts a day whose only entry has no place, and each day once", () => {
    const town = build(log(["2027-01-03", "2027-01-01", "2027-01-03"]), cats, {}, 0);
    expect([...town.days.keys()]).toEqual(["2027-01-01", "2027-01-03"]); expect(town.days.get("2027-01-03")).toHaveLength(2);
    expect(Object.keys(town.places)).toEqual([]); expect([...monthsOf(town.days.keys())]).toEqual([["2027-01", 2]]);
  });
  it("keeps a day's tree where it is when other days come and go", () => { const before = groveOf("2027-04-10"); groveOf("2027-04-09"); expect(groveOf("2027-04-10")).toEqual(before); });
  it("raises buildings bit by bit, high enough for what they already hold", () => {
    for (const id of PLACE_IDS) for (let n = 1; n < 60; n++) {
      const now = wallsOf(id, n), next = wallsOf(id, n + 1);
      if (now !== null && next !== null) expect(next, `${id} ${n}`).toBeGreaterThan(now);
      if (id === "house" && now !== null) for (let k = 0; k < n; k++) for (const p of PLAN.house.spot(k, 1).parts) if (p.shape === "pane") expect(p.p[1] + p.s[1] / 2 - PLAN.house.at[1], `window ${k} of ${n}`).toBeLessThan(now + 0.05);
    }
    expect([wallsOf("library", 1)! < 2, wallsOf("library", 30), wallsOf("garden", 1)]).toEqual([true, null, null]);
  });
});
