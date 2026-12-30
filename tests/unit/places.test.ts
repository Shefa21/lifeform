import { describe, expect, it } from "vitest";
import { BEDS, hullAt, HULLS, isClear, onFloor, PLAN, toLocal, toWorld } from "@/world/plan";
import { GROWS, pieceShapes, shell, strake } from "@/world/places";
import { height } from "@/world/terrain";
import { PLACE_IDS, stageOf } from "@/world/town";

describe("the materials of the places", () => {
  it("gives every part of every building a stuff and whole numbers, at every size", () => {
    for (const id of PLACE_IDS) for (const reach of [1, 30, 100, 170, 400]) {
      const body = shell(id, stageOf(id, reach))?.body;
      if (!body) continue;
      const n = body.attributes.position.count;
      expect([body.attributes.mark?.count, body.attributes.normal.count, body.attributes.uv.count], id).toEqual([n, n, n]);
      for (const name of ["position", "normal", "mark"]) expect(Array.from(body.attributes[name].array).every(Number.isFinite), `${id} ${name}`).toBe(true);
      body.dispose();
    }
    for (const [name, g] of Object.entries(pieceShapes())) if (!GROWS.includes(name as never)) expect(g.attributes.position.count, name).toBeGreaterThan(0);
  });

  it("builds the same building from the same number of entries", () => {
    const once = shell("workshop", 2)!.body.attributes.position.array, twice = shell("workshop", 2)!.body.attributes.position.array;
    expect(twice).toEqual(once);
  });

  it("never changes a building's place when it grows", () => {
    for (const id of PLACE_IDS) { const a = shell(id, 1), b = shell(id, 3); if (a && b) expect([b.at, b.turn], id).toEqual([a.at, a.turn]); }
  });

  it("stands every plant on the soil of its bed, and no bed under the hill", () => {
    const at = PLAN.garden.at, turn = PLAN.garden.turn;
    for (const n of [0, 39, 40, 85, 119, 120, 160, 199, 200, 239]) {
      const [x, y, z] = toLocal(at, turn, PLAN.garden.spot(n, 0.5).parts[0].p), [bx, bz, top] = BEDS[Math.floor(n / 40)];
      expect(Math.abs(x - bx) < 2.6 && Math.abs(z - bz) < 1, `plant ${n} in its bed`).toBe(true);
      expect(y).toBeCloseTo(top, 5);
    }
    for (const [x, z, top] of BEDS) for (const a of [-2.6, 0, 2.6]) for (const b of [-1, 0, 1]) { const q = toWorld(at, turn, [x + a, 0, z + b]); expect(at[1] + top).toBeGreaterThan(height(q[0], q[2])); }
  });

  it("bends every plank along the side of its boat", () => {
    for (const n of [0, 1, 30, 63, 64, 100, 129, 191]) {
      const g = strake(n, 0.04, 0.5), p = g.attributes.position, [cx, cz] = HULLS[Math.floor(n / 64)], row = Math.floor((n % 64) / 8);
      for (let i = 0; i < p.count; i++) {
        const up = [row / 8, (row + 1.1) / 8].map((u) => hullAt(p.getX(i) - cx, Math.min(1, u))), out = Math.abs(p.getZ(i) - cz);
        expect(out > up[0][1] - 0.02 && out < up[1][1] + 0.07, `plank ${n}`).toBe(true);
      }
    }
  });

  it("keeps the tower above the slope, and buildings off each other", () => {
    for (let n = 0; n < 12; n++) { const [x, y, z] = PLAN.tower.spot(n, 0.5).focus; expect(y).toBeGreaterThan(height(x, z)); }
    for (const [cx, cz] of HULLS.slice(1)) for (const x of [-2.8, 2.8]) { const q = toWorld(PLAN.workshop.at, PLAN.workshop.turn, [cx + x, 0, cz]); expect(isClear(q[0], q[2]), "no tree in a boat").toBe(true); expect(onFloor(q[0], q[2], "house,reading")).toBe(false); }
  });

  it("clears grass from a floor only once that building is there", () => {
    const [x, , z] = PLAN.workshop.at;
    expect([onFloor(x, z), onFloor(x, z, "path"), onFloor(x, z, "workshop"), onFloor(x + 30, z)]).toEqual([true, false, true, false]);
  });
});
