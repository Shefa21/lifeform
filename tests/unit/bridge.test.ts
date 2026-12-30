import { describe, expect, it } from "vitest";
import { ARCHES, STONES } from "@/world/plan";
import { stageOf } from "@/world/town";

describe("the stones of the bridge", () => {
  it("never leaves a stone in the air", () => {
    for (const [x, y, w] of STONES) {
      if (y < 0) continue;
      const under = STONES.some(([a, b, c]) => Math.abs(b + 0.93 - y) < 0.01 && Math.abs(a - x) < (c + w) / 2);
      // Over an opening, the arch or its timber frame carries it
      const carried = ARCHES.some((q) => Math.abs(x - q.mid) < q.half + 0.3 && y > 0.9);
      expect(under || carried, `stone at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBe(true);
    }
  });
  it("lays each course before the next, and never two stones in one spot", () => {
    STONES.forEach(([x, y, w], i) => {
      if (i) expect(y).toBeGreaterThanOrEqual(STONES[i - 1][1]);
      for (const [a, b, c] of STONES.slice(0, i)) if (b === y) expect(Math.abs(a - x)).toBeGreaterThan((c + w) / 2);
    });
  });
  it("is finished with its last stone", () => {
    expect([1, STONES.length - 1, STONES.length].map((n) => stageOf("bridge", n))).toEqual([1, 1, 2]);
  });
});
