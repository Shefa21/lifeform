import { describe, expect, it } from "vitest";
import { PLAN } from "@/world/plan";
import { build, fogOf, PLACE_IDS, sizeOf, stageOf, STARTING, type Category, type Entry, type LessMonth } from "@/world/town";

const cat = (id: string, place: Category["place"], kind: Category["kind"] = "notice"): Category => ({ id, name: id, place, kind, weeklyTarget: null });
const entry = (id: string, categoryId: string, piece: number | null, minutes: number | null = 30): Entry => ({ id, date: "2027-01-05", text: id, minutes, categoryId, goal: null, piece });
const month = (minutes: number, withoutMinutes = 0, weeklyTarget: number | null = null): LessMonth => ({ minutes, withoutMinutes, weeklyTarget });

describe("the category decides the place", () => {
  it("follows the agreed table for the starting categories", () => {
    expect(Object.fromEntries(Object.entries(STARTING).map(([n, s]) => [n, s.place]))).toEqual({ Studying: "library", Reading: "reading", Work: "bridge", Projects: "workshop", Friends: "table", Family: "house", Walking: "path", Exercise: "steps", Entertainment: "cinema", Chores: "garden", Rest: "lakeside", "Social media": null });
    expect(Object.entries(STARTING).filter(([, s]) => s.kind === "less").map(([n]) => n)).toEqual(["Social media"]);
  });
  it("never looks at the words", () => {
    const t = build([{ ...entry("a", "chores", 0), text: "Studied in the library" }], [cat("chores", "garden"), cat("study", "library")], {}, 0);
    expect(Object.keys(t.places)).toEqual(["garden"]);
  });
  it("builds nothing for no entries, no place, or an entry without a number", () => {
    expect(build([], [cat("a", "library")], { library: 9 }, 0).places).toEqual({});
    expect(build([entry("x", "a", 0), entry("y", "gone", 0), entry("z", "b", null)], [cat("a", null), cat("b", "path")], {}, 0).places).toEqual({});
  });
  it("one entry begins its own place and no other", () => {
    const t = build([entry("x", "a", 0)], PLACE_IDS.map((p) => cat(p === "house" ? "a" : p, p)), {}, 0);
    expect(Object.keys(t.places)).toEqual(["house"]);
  });
});

describe("minutes decide the size", () => {
  it("no minutes is the smallest piece, and more minutes never makes a smaller one", () => {
    const sizes = [null, 1, 5, 30, 60, 120, 180, 1440].map(sizeOf);
    expect(sizes[0]).toBe(0);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(sizes[1]).toBeGreaterThan(sizes[0]);
    expect(sizes.at(-1)).toBe(1);
  });
  it.each(PLACE_IDS)("%s: size changes a piece, never where it stands", (id) => {
    const small = PLAN[id].spot(5, 0).parts[0], large = PLAN[id].spot(5, 1).parts[0];
    expect(Math.hypot(small.p[0] - large.p[0], small.p[2] - large.p[2])).toBeLessThan(0.75);
    expect(JSON.stringify(small)).not.toBe(JSON.stringify(large));
  });
});

describe("one entry changes only its own piece", () => {
  const cats = [cat("s", "library"), cat("w", "path")], all = Array.from({ length: 40 }, (_, i) => entry(`e${i}`, i % 2 ? "s" : "w", Math.floor(i / 2), i * 7 || null)), reach = { library: 20, path: 20 };
  const drawn = (list: Entry[], r = reach) => { const t = build(list, cats, r, 0); return new Map(Object.entries(t.places).flatMap(([id, p]) => p.pieces.map((e) => [e.id, JSON.stringify(PLAN[id as "library"].spot(e.piece!, sizeOf(e.minutes)))]))); };
  const changed = (a: Map<string, string>, b: Map<string, string>) => [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k));
  it("the same data always builds the same valley, in any order", () => expect(changed(drawn(all), drawn([...all].reverse()))).toEqual([]));
  it("adding", () => expect(changed(drawn(all), drawn([...all, entry("new", "s", 20)], { library: 21, path: 20 }))).toEqual(["new"]));
  it("editing", () => expect(changed(drawn(all), drawn(all.map((e) => (e.id === "e7" ? { ...e, minutes: 200, text: "other", date: "2026-12-30" } : e))))).toEqual(["e7"]));
  it("deleting", () => expect(changed(drawn(all), drawn(all.filter((e) => e.id !== "e7")))).toEqual(["e7"]));
});

describe("buildings", () => {
  it("grow with what was ever added, and deleting never shrinks them", () => {
    expect([1, 89, 90, 220, 380, 5000].map((n) => stageOf("library", n))).toEqual([1, 1, 2, 3, 4, 4]);
    const left = build([entry("x", "a", 0)], [cat("a", "library")], { library: 240 }, 0);
    expect(left.places.library!.reach).toBe(240);
  });
});

describe("fog", () => {
  it("is clear with no Less categories and with no entries", () => {
    expect(fogOf([], "2027-01-31")).toBe(0);
    expect(fogOf([month(0), month(0, 0, 60)], "2027-01-31")).toBe(0);
  });
  it("half of the fog means exactly the weekly target, in a short month and a long one", () => {
    expect(fogOf([month((140 * 28) / 7, 0, 140)], "2027-02-28")).toBeCloseTo(0.5);
    expect(fogOf([month((140 * 31) / 7, 0, 140)], "2027-01-10")).toBeCloseTo(0.5);
    expect(fogOf([month(30 * 31)], "2027-01-31")).toBeCloseTo(0.5); // no target: 30 minutes a day
  });
  it("a day without entries adds nothing: only the counted minutes matter, not the date", () => {
    expect(fogOf([month(100)], "2027-01-02")).toBe(fogOf([month(100)], "2027-01-31"));
  });
  it("an entry without minutes is one thin wisp", () => {
    expect(fogOf([month(0, 1)], "2027-01-31")).toBeCloseTo(0.005);
  });
  it("thickens with minutes and with a second category, and never passes 1", () => {
    const levels = [0, 60, 300, 900, 3000, 40000].map((m) => fogOf([month(m)], "2027-01-31"));
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(levels.at(-1)).toBeLessThanOrEqual(1);
    expect(fogOf([month(300), month(300)], "2027-01-31")).toBeGreaterThan(fogOf([month(300)], "2027-01-31"));
  });
  it("hides, and never takes anything away", () => {
    const list = [entry("x", "a", 0), entry("y", "a", 1)];
    expect(build(list, [cat("a", "library")], {}, 1).places).toEqual(build(list, [cat("a", "library")], {}, 0).places);
  });
});
