import { describe, expect, it } from "vitest";
import { HOME, isClear, PLAN, SHADE, SHELF, toLocal, type V3 } from "@/world/plan";
import { groveAt } from "@/world/nature";
import { route } from "@/world/route";
import { height, shoreDistance } from "@/world/terrain";
import { build, PLACE_IDS, type Category, type Entry, type PlaceId } from "@/world/town";
import { Travel } from "@/world/travel";

const TRUNKS = [...SHADE.map(([x, z]) => [x, z]), ...Array.from({ length: 366 }, (_, i) => [0, 1, 2, 3].map((y) => groveAt(i, y))).flat().map((g) => [g.x, g.z])];
const home = { yaw: 0.05, pitch: 0.11 };
const some = [0, 1, 2, 3, 7, 12, 25, 40, 63, 64, 100, 131, 200, 260, 299, 340, 420];
const apart = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The first thing the camera would hit on its way, or null. */
function hits(id: PlaceId, n: number) {
  const way = route(id, PLAN[id].spot(n, 0.5), home);
  for (let s = 0; s <= way.last; s += 0.01) {
    const { eye } = way.at(s), where = `${id} #${n} at ${s.toFixed(2)} (${eye.map((v) => v.toFixed(1))})`;
    for (const other of PLACE_IDS) {
      const p = PLAN[other], [x, y, z] = toLocal(p.at, p.turn, eye);
      if (p.walls.some(([a, b, c, i, j, k]) => Math.abs(x - a) < i + 0.12 && Math.abs(y - b) < j && Math.abs(z - c) < k + 0.12)) return `${where} goes through a wall of the ${other}`;
    }
    const [lx, ly] = toLocal(PLAN.library.at, PLAN.library.turn, eye), indoors = id === "library" && Math.abs(lx) < 13 && ly > 0.5;
    if (!indoors && eye[1] < Math.max(0, height(eye[0], eye[2])) + 0.5) return `${where} is underground or under water`;
    if (TRUNKS.some(([a, b]) => Math.hypot(eye[0] - a, eye[2] - b) < 0.9)) return `${where} hits a tree`;
  }
  return null;
}

describe("the camera", () => {
  it.each(PLACE_IDS)("never goes through walls, trees or ground on the way to the %s", (id) => {
    expect(some.map((n) => hits(id, n)).filter(Boolean)).toEqual([]);
  });
  it("starts and ends every way exactly where it should, without jumps", () => {
    for (const id of PLACE_IDS) {
      const spot = PLAN[id].spot(5, 0.5), way = route(id, spot, home);
      expect(way.at(0).eye).toEqual(HOME);
      expect(apart(way.at(way.last).eye, spot.eye), id).toBeLessThan(0.6);
      let before = way.at(0);
      for (let s = 0.004; s <= way.last; s += 0.004) {
        const now = way.at(s);
        expect(apart(now.eye, before.eye), `${id} at ${s}`).toBeLessThan(1.6);
        expect(Math.abs(now.yaw - before.yaw), `${id} turns at ${s}`).toBeLessThan(0.06);
        before = now;
      }
    }
  });
});

describe("where pieces stand", () => {
  it("gives every entry its own spot, and the same one every time", () => {
    for (const id of PLACE_IDS) {
      const spots = Array.from({ length: 260 }, (_, n) => PLAN[id].spot(n, 0.5));
      expect(PLAN[id].spot(77, 0.5)).toEqual(spots[77]);
      const seen = new Set(spots.map((s) => s.parts.map((p) => p.p.map((v) => v.toFixed(2)).join()).join("|")));
      expect(seen.size, id).toBe(260);
    }
  });
  it("makes longer entries larger, and never makes one vanish", () => {
    for (const id of PLACE_IDS) for (const n of [0, 9, 70]) {
      const small = PLAN[id].spot(n, 0).parts, large = PLAN[id].spot(n, 1).parts, bulk = (l: typeof small) => l.reduce((t, p) => t + p.s[0] * p.s[1] * p.s[2], 0);
      expect(bulk(large), `${id} ${n}`).toBeGreaterThan(bulk(small));
      expect(Math.min(...small.flatMap((p) => p.s))).toBeGreaterThan(0.008);
    }
  });
  it("puts lanterns and boats on water, and everything else on land", () => {
    for (let n = 0; n < 250; n++) {
      for (const id of ["lakeside", "boats"] as const) { const [x, , z] = PLAN[id].spot(n, 1).focus; expect(shoreDistance(x, z), `${id} ${n}`).toBeLessThan(-1); }
      for (const id of ["garden", "orchard", "path", "steps"] as const) { const [x, , z] = PLAN[id].spot(n, 1).focus; expect(height(x, z), `${id} ${n}`).toBeGreaterThan(-0.05); }
    }
  });
  it("keeps places from standing in each other", () => {
    const crowded: string[] = [];
    for (const a of PLACE_IDS) for (const b of PLACE_IDS) for (let n = 0; n < 200; n += 3) {
      if (a === b) continue;
      const [x, y, z] = toLocal(PLAN[b].at, PLAN[b].turn, PLAN[a].spot(n, 1).focus);
      if (PLAN[b].walls.some(([p, q, r, i, j, k]) => Math.abs(x - p) < i && Math.abs(y - q) < j && Math.abs(z - r) < k)) crowded.push(`${a} ${n} in ${b}`);
    }
    expect(crowded).toEqual([]);
  });
  it("has shelf room in the library for years of entries, and keeps trees off the plots", () => {
    expect(SHELF.cases * SHELF.rows * SHELF.across).toBeGreaterThan(2500);
    for (const id of ["library", "reading", "workshop", "house", "cinema", "garden"] as const) expect(isClear(PLAN[id].at[0], PLAN[id].at[2]), id).toBe(true);
  });
});

describe("travelling", () => {
  const cats: Category[] = [{ id: "s", name: "Studying", place: "library", kind: "notice", weeklyTarget: null }, { id: "w", name: "Walking", place: "path", kind: "notice", weeklyTarget: null }];
  const entries: Entry[] = Array.from({ length: 60 }, (_, i) => ({ id: `e${i}`, date: "2027-01-02", text: "Made up", minutes: 30, categoryId: i % 2 ? "s" : "w", goal: null, piece: i >> 1 }));
  const town = build(entries, cats, {}, 0);
  const walk = (t: Travel, seconds = 12) => { let last = t.step(0), most = 0; for (let k = 0; k < seconds * 60; k++) { const now = t.step(1 / 60); most = Math.max(most, apart(now.eye, last.eye)); last = now; } return { eye: last.eye, most }; };

  it("goes in step by step, and one tap returns to the whole valley", () => {
    const t = new Travel(home, town), book = town.places.library!.pieces[3];
    t.go("library"); walk(t); expect([t.stop, t.settled]).toEqual(["place", true]);
    t.enter(); walk(t); expect(t.stop).toBe("inside");
    t.open(book); walk(t); expect(t.stop).toBe("piece"); expect(t.entry?.id).toBe(book.id);
    t.back(); expect(t.stop).toBe("inside"); walk(t);
    t.back(); walk(t); expect(t.stop).toBe("place");
    t.open(book); walk(t); t.whole();
    const end = walk(t);
    expect([t.stop, t.place]).toEqual(["valley", null]); expect(end.eye).toEqual(HOME);
  });
  it("moves smoothly between pieces and places, never in a jump", () => {
    const t = new Travel(home, town), [a, b] = town.places.library!.pieces;
    t.go("library"); walk(t); t.enter(); walk(t); t.open(a); walk(t);
    t.open(b); expect(walk(t).most).toBeLessThan(0.3); expect(t.entry?.id).toBe(b.id);
    t.open(town.places.library!.pieces[29]); expect(walk(t).most).toBeLessThan(0.6);
    t.go("path"); expect(walk(t, 16).most).toBeLessThan(4); expect([t.place, t.stop]).toEqual(["path", "place"]);
  });
  it("handles taps in the middle of a flight", () => {
    const t = new Travel(home, town);
    t.go("library"); walk(t, 0.5); t.go("path"); walk(t, 0.3); t.back(); walk(t); expect(t.stop).toBe("valley");
    t.go("path"); walk(t, 0.4); t.open(town.places.path!.pieces[20]); walk(t); expect(t.stop).toBe("piece");
  });
  it("stays put when another entry changes, and steps back when this one is deleted", () => {
    const t = new Travel(home, town), [a, b] = town.places.path!.pieces;
    t.go("path"); walk(t); t.open(b); walk(t);
    t.refresh(build(entries.filter((e) => e.id !== a.id), cats, { path: 30 }, 0)); expect(t.entry?.id).toBe(b.id);
    t.refresh(build(entries.filter((e) => e.id !== b.id), cats, { path: 30 }, 0)); expect([t.stop, t.entry]).toEqual(["place", null]);
  });
});

it("zooming by hand finishes the way it was going", () => {
  const cats: Category[] = [{ id: "s", name: "Studying", place: "library", kind: "notice", weeklyTarget: null }];
  const t = new Travel(home, build([{ id: "a", date: "2027-01-01", text: "Made up", minutes: null, categoryId: "s", goal: null, piece: 0 }], cats, {}, 0));
  t.zoom(0.34, "library"); t.rest(true); expect(t.target).toBeCloseTo(0.34);
  t.zoom(0.34); t.rest(true); expect([t.target, t.stop]).toEqual([1, "place"]);
  t.zoom(-0.34); t.zoom(-0.34); t.rest(false); expect(t.target).toBe(0);
});
