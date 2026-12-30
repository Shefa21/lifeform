import { describe, expect, it } from "vitest";
import { haltFor, linesOf, townThen } from "@/world/journey";
import type { Screen } from "@/lib/story";
import type { WorldData } from "@/lib/world";
import { Travel } from "@/world/travel";

const e = (id: string, date: string, categoryId: string, piece: number | null, more: object = {}) => ({ id, date, text: id, minutes: 30, categoryId, goal: null, goalId: null, piece, ...more });
const data: WorldData = {
  entries: [e("old", "2027-01-20", "s", 0), e("a", "2027-02-03", "s", 1, { goalId: "g" }), e("b", "2027-02-04", "s", 2), e("walk", "2027-02-04", "w", 0, { minutes: 95 }), e("none", "2027-02-05", "x", null, { goalId: "g", minutes: 200 }), e("later", "2027-03-01", "s", 3)],
  categories: [{ id: "s", name: "Studying", place: "library", kind: "notice", weeklyTarget: null }, { id: "w", name: "Walking", place: "path", kind: "notice", weeklyTarget: null }, { id: "x", name: "Social media", place: null, kind: "less", weeklyTarget: null }],
  reach: { library: 4, path: 1 }, fog: [],
};
const span = { start: "2027-02-01", end: "2027-02-28" }, town = townThen(data, span.end);
const fact = (about?: Screen["about"]): Screen => ({ kind: "fact", about, before: "You spent", big: "1 hour" });
const halt = (s: Screen) => haltFor(s, town, data.categories, span);
const lit = (s: Screen) => data.entries.filter((x) => halt(s).lit?.(x)).map((x) => x.id);

describe("Wrapped in the valley", () => {
  it("shows the valley as it stood then", () => {
    expect(town.places.library).toMatchObject({ reach: 3 });
    expect(town.days.has("2027-03-01")).toBe(false);
  });
  it("lights and moves only pieces of that time", () => {
    expect(lit(fact())).toEqual(["a", "b", "walk", "none"]);
    expect(halt(fact({ category: "Studying" }))).toMatchObject({ to: "library", letters: { text: "1 hour", place: "library" } });
    expect(halt(fact({ category: "Studying" })).letters!.pieces.map((p) => p.id)).toEqual(["a", "b"]);
    expect(lit(fact({ goal: "g" }))).toEqual(["a", "none"]);
  });
  it("shows fog as fog, a month as its mountain, and one entry close up", () => {
    expect(halt(fact({ category: "Social media", less: true }))).toEqual({ to: null, lit: null, light: "evening" });
    expect(halt(fact({ month: "2027-02" })).to).toEqual({ kind: "month", date: "2027-02" });
    expect(halt(fact({ entry: { text: "walk", minutes: 95, date: "2027-02-04" } }))).toMatchObject({ to: "path", entry: { id: "walk" } });
    // Without a place, its day's tree
    expect(halt(fact({ entry: { text: "none", minutes: 200, date: "2027-02-05" } }))).toMatchObject({ to: { kind: "day", date: "2027-02-05" }, entry: undefined });
  });
  it("puts hours and minutes on two lines", () => {
    expect(linesOf("14 hours 20 minutes")).toEqual(["14 hours", "20 minutes"]);
    expect(linesOf("14 hours")).toEqual(["14 hours"]);
  });
  it("travels from any stop to any other, and always arrives", () => {
    const t = new Travel({ yaw: 0, pitch: 0.1 }, town), arrive = () => { for (let i = 0; i < 900 && !(t.settled && t.s === t.target && i > 2); i++) t.step(0.03); };
    const walk = town.places.path!.pieces[0], book = town.places.library!.pieces[1];
    for (const [to, entry, stop] of [["library", undefined, "inside"], ["path", walk, "piece"], ["path", undefined, "place"], ["library", book, "piece"], [{ kind: "month", date: "2027-02" }, undefined, "month"], [null, undefined, "valley"], [{ kind: "day", date: "2027-02-05" }, undefined, "day"]] as const) {
      t.tour(to, entry); arrive();
      expect([t.stop, t.settled, t.entry?.id]).toEqual([stop, true, entry?.id]);
    }
    // Someone in a hurry: the last wish counts
    t.tour("library"); t.step(0.1); t.tour("path"); t.step(0.1); t.tour(null); t.step(0.1); t.tour("path", walk); arrive();
    expect([t.stop, t.place]).toEqual(["piece", "path"]);
  });
});
