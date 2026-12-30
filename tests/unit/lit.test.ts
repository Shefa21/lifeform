import { describe, expect, it } from "vitest";
import { litOf, toward } from "@/world/lit";
import { build, type Category, type Entry } from "@/world/town";

const categories: Category[] = [
  { id: "study", name: "Studying", place: "library", kind: "more", weeklyTarget: null },
  { id: "walk", name: "Walking", place: "path", kind: "more", weeklyTarget: null },
  { id: "none", name: "Other", place: null, kind: "more", weeklyTarget: null },
];
const entry = (id: string, categoryId: string, piece: number | null, goalId: string | null, date = "2027-01-04"): Entry => ({ id, date, text: id, minutes: 30, categoryId, goal: goalId && "Same name", goalId, piece });
const town = build([entry("a", "study", 0, "g1"), entry("b", "study", 1, "g2"), entry("c", "walk", 0, "g1"), entry("d", "none", null, "g1"), entry("e", "none", null, "g1"), entry("f", "none", null, null, "2027-01-05")], categories, { library: 2, path: 1 }, 0);

describe("lighting up a goal", () => {
  it("lights every piece of that goal and nothing else, also when two goals share a name", () => {
    expect([...litOf(town, (e) => e.goalId === "g1").ids].sort()).toEqual(["a", "c", "d", "e"]);
    const other = litOf(town, (e) => e.goalId === "g2");
    expect([...other.ids]).toEqual(["b"]);
    expect(other).toMatchObject({ hall: true, glows: [], lamps: [] });
  });
  it("gives entries without a place one lit tree for the day", () => {
    const lit = litOf(town, (e) => e.categoryId === "none" && e.goalId === "g1");
    expect(lit.glows).toHaveLength(1);
    expect(lit.lamps.length).toBeGreaterThan(3);
    expect(lit.hall).toBe(false);
  });
  it("turns to what is lit, and stays when it can already be seen", () => {
    const at = (x: number, z: number) => ({ ids: new Set(["x"]), hall: false, lamps: [], glows: [{ p: [x, 1, z] as [number, number, number], size: 1 }] });
    expect(toward(at(0, -50), 0, 0.3, 0.6)).toBe(0);
    expect(toward(at(30, -50), 0, 0.3, 0.6)).toBeLessThan(-0.2);
    expect(toward(at(-30, -50), 0, 0.3, 0.6)).toBeGreaterThan(0.2);
  });
});
