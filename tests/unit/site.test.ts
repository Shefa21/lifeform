import { describe, expect, it } from "vitest";
import { OF } from "@/world/built";
import { PLAN, toLocal } from "@/world/plan";
import { route } from "@/world/route";
import { site, stretches } from "@/world/site";
import { PLACE_IDS, wallsOf, type PlaceId } from "@/world/town";

const RISING: PlaceId[] = ["library", "reading", "workshop", "house", "cinema"], LIT = [OF.glass, OF.window, OF.fire, OF.paper, OF.film, OF.rug, OF.leather];
const steps = (id: PlaceId) => Array.from({ length: 40 }, (_, i) => wallsOf(id, i + 1)).filter((h): h is number => h !== null);

describe("a building that is still going up", () => {
  it("covers exactly the places that rise", () => expect(PLACE_IDS.filter((id) => wallsOf(id, 1) !== null).sort()).toEqual([...RISING].sort()));

  it.each(RISING)("has no glass, light or furniture before the %s has a roof", (id) => {
    for (const now of steps(id)) {
      const g = site(id, now)!, marks = new Set(Array.from(g.attributes.mark.array, Math.floor));
      expect(LIT.filter((m) => marks.has(m)), `${now}`).toEqual([]);
      expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(true);
      g.dispose();
    }
  });

  it("builds the same site from the same number of entries", () => expect(site("house", 5)!.attributes.position.array).toEqual(site("house", 5)!.attributes.position.array));

  it("never lets a stretch of wall sink when an entry is added", () => {
    const full = () => 9.5, holes: [number, number, number, number][] = [[4, 1.6, 2, 8]];
    for (let now = 1; now < 10; now += 0.3) { const a = stretches(25, now, full, holes, 5), b = stretches(25, now + 0.3, full, holes, 5); a.forEach((s, i) => { expect(b[i].top).toBeGreaterThanOrEqual(s.top); expect(s.top).toBeGreaterThanOrEqual(Math.min(9.5, now)); expect(s.top).toBeLessThanOrEqual(9.5); }); }
  });

  it.each(RISING)("leaves the way to every piece of the %s free of poles and walls", (id) => {
    const all = steps(id);
    for (const [i, now] of all.entries()) {
      if (i % 4 && i !== all.length - 1) continue;
      const p = site(id, now)!.attributes.position, way = route(id, PLAN[id].spot(i, 0.5), { yaw: 0.05, pitch: 0.11 });
      for (let s = 0.5; s <= way.last; s += 0.05) {
        const [x, y, z] = toLocal(PLAN[id].at, PLAN[id].turn, way.at(s).eye);
        let near = Infinity; for (let v = 0; v < p.count; v++) near = Math.min(near, (p.getX(v) - x) ** 2 + (p.getY(v) - y) ** 2 + (p.getZ(v) - z) ** 2);
        expect(Math.sqrt(near), `${id} ${i + 1} entries at ${s.toFixed(2)}`).toBeGreaterThan(0.2);
      }
    }
  });
});
