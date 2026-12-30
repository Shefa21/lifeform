import { describe, expect, it } from "vitest";
import { dayPath } from "@/lib/dates";
import { arrival, SETTLES, without } from "@/world/arrive";
import { PLAN, TABLE, toLocal } from "@/world/plan";
import { build, newPieceText, PLACE_IDS, type Category, type Entry } from "@/world/town";
import { Travel } from "@/world/travel";

const home = { yaw: 0.05, pitch: 0.11 };
const cats: Category[] = [...PLACE_IDS.map((id): Category => ({ id, name: id, place: id, kind: "notice", weeklyTarget: null })), { id: "social", name: "Social media", place: null, kind: "less", weeklyTarget: null }];
const entry = (id: string, categoryId: string, piece: number | null, date = "2027-01-02"): Entry => ({ id, date, text: "Made up", minutes: 30, categoryId, goal: null, piece });
const entries = [...PLACE_IDS.flatMap((id) => [0, 1, 2].map((n) => entry(`${id}${n}`, id, n))), entry("reel", "social", null, "2027-01-03")];
const town = build(entries, cats, {}, 0);
const walk = (t: Travel, seconds: number, each: () => void = () => {}) => { for (let k = 0; k < seconds * 60; k++) { t.step(1 / 60); each(); } };

describe("a new piece on its way", () => {
  it("ends exactly in its spot, at full size", () => {
    for (const id of PLACE_IDS) expect(arrival(id, PLAN[id].spot(4, 0.5), 1), id).toEqual({ off: [0, 0, 0], size: 1 });
  });
  it("moves without jumps", () => {
    for (const id of PLACE_IDS) for (const n of [0, 5, 30]) {
      const spot = PLAN[id].spot(n, 0.5), far = Math.hypot(...spot.eye.map((v, i) => v - spot.focus[i]));
      let last = arrival(id, spot, 0);
      for (let t = 0.01; t <= 1.0001; t += 0.01) { const now = arrival(id, spot, t); expect(Math.hypot(...now.off.map((v, i) => v - last.off[i])), `${id} at ${t}`).toBeLessThan(far * 0.045); expect(now.size).toBeGreaterThanOrEqual(last.size); last = now; }
    }
  });
  it("keeps lanterns and boats on the water, and grows plants where they stand", () => {
    for (let t = 0; t < 1; t += 0.1) {
      for (const id of ["lakeside", "boats"] as const) expect(arrival(id, PLAN[id].spot(2, 0.5), t).off[1]).toBe(0);
      for (const id of ["garden", "orchard"] as const) expect(arrival(id, PLAN[id].spot(2, 0.5), t).off).toEqual([0, 0, 0]);
    }
  });
  it("leaves only its own spot empty meanwhile, and the building as large as it is", () => {
    const less = without(town, "house1");
    expect(less.places.house).toEqual({ reach: 3, pieces: town.places.house!.pieces.filter((e) => e.id !== "house1") });
    for (const id of PLACE_IDS) if (id !== "house") expect(less.places[id]).toBe(town.places[id]);
    expect(less.days).toBe(town.days);
    expect(without(town, "unknown")).toBe(town);
  });
});

describe("going to a new entry", () => {
  it("flies there in one go, and sets the piece down only once we stand before it", () => {
    for (const id of PLACE_IDS) {
      const t = new Travel(home, town); let there = 0, down = 0, clock = 0;
      t.show(`${id}2`);
      walk(t, 12, () => { clock += 1 / 60; if (t.came > 0 && !there) { there = clock; expect(t.last - t.s, id).toBeLessThan(0.06); } if (there && !t.arriving && !down) down = clock; });
      expect([t.place, t.stop, t.entry?.id, t.arriving], id).toEqual([id, "piece", `${id}2`, null]);
      expect(there, id).toBeLessThan(5); expect(down - there, id).toBeCloseTo(SETTLES(id), 0);
      expect(t.shelved).toBe(id === "library" ? "library2" : null);
    }
  });
  it("takes a book from its shelf again when it is opened again", () => {
    const t = new Travel(home, town); t.show("library2"); walk(t, 10); expect(t.shelved).toBe("library2");
    t.open(t.entry!); expect([t.shelved, t.stop]).toEqual([null, "piece"]);
  });
  it("goes to the day's tree when the category has no place", () => {
    const t = new Travel(home, town); t.show("reel"); walk(t, 8);
    expect([t.stop, t.look?.date, t.arriving]).toEqual(["day", "2027-01-03", null]);
  });
  it("puts the piece in its place at once when the visitor moves on", () => {
    for (const leave of [(t: Travel) => t.back(), (t: Travel) => t.whole(), (t: Travel) => t.go("path"), (t: Travel) => t.zoom(-0.6), (t: Travel) => t.open(t.pieces("house")[0])]) {
      const t = new Travel(home, town); t.show("house2"); walk(t, 2); expect(t.arriving?.id).toBe("house2");
      leave(t); expect(t.arriving).toBe(null); walk(t, 14); expect(t.arriving).toBe(null);
    }
  });
  it("shows it already in place with reduced motion", () => {
    const t = new Travel(home, town); t.setStill(true); t.show("house2"); t.step(1 / 60);
    expect([t.stop, t.entry?.id, t.arriving, t.settled]).toEqual(["piece", "house2", null, true]);
  });
  it("does nothing for an entry that is gone", () => { const t = new Travel(home, town); t.show("gone"); walk(t, 1); expect(t.stop).toBe("valley"); });
});

describe("the line after saving", () => {
  const less = { name: "Social media", place: null, kind: "less" };
  it("says what the entry became, and never guesses", () => {
    expect(newPieceText({ name: "Work", place: "bridge", kind: "notice" }, true)).toBe("A stone in the bridge, new in your valley.");
    expect(newPieceText(less, true)).toBe("Social media is part of this month's fog. The day has its tree.");
    // An entry for an earlier month adds nothing to this month's fog
    expect(newPieceText(less, false)).toBe("The day has its tree in your valley.");
    expect(newPieceText({ name: "Other", place: null, kind: "notice" }, true)).toBe("The day has its tree in your valley.");
  });
  it("carries the new entry to its day", () => {
    expect(dayPath("2027-01-02", "2027-01-02")).toBe("/"); expect(dayPath("2027-01-01", "2027-01-02")).toBe("/?d=2027-01-01");
    expect(dayPath("2027-01-02", "2027-01-02", "abc")).toBe("/?new=abc"); expect(dayPath("2027-01-01", "2027-01-02", "abc")).toBe("/?d=2027-01-01&new=abc");
  });
});

it("lifts a chair over the table, not through it", () => {
  for (let n = 0; n < 22; n++) {
    const spot = PLAN.table.spot(n, 0.5), chair = spot.parts.find((p) => p.shape === "chair")!;
    for (let t = 0.3; t < 1; t += 0.02) {
      const { off } = arrival("table", spot, t), [along, , across] = toLocal([TABLE.x, 0, TABLE.z], TABLE.turn, [chair.p[0] + off[0], 0, chair.p[2] + off[2]]);
      if (Math.abs(across) < 0.4 && Math.abs(along) < 4) expect(off[1], `chair ${n} at ${t.toFixed(2)}`).toBeGreaterThan(0.75);
    }
  }
});
