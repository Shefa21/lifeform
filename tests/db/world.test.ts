import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { worldSchema } from "@/lib/world";
import { goalsInWorld } from "@/lib/world-goals";
import { build, fogOf, PLACE_IDS, STARTING, type Category, type Entry, type PlaceId } from "@/world/town";
import { createUser, deleteUsers, visitor, type TestUser } from "./setup";

type World = { entries: Entry[]; categories: Category[]; reach: Partial<Record<PlaceId, number>>; fog: { name: string; minutes: number; withoutMinutes: number; weeklyTarget: number | null }[] };
const world = async (u: TestUser, today = "2027-02-10") => { const { data, error } = await u.db.rpc("world_data", { today }); if (error) throw error; return worldSchema.parse(data) as World; };
const add = async (u: TestUser, category: string, text: string, more: object = {}) => {
  const { data, error } = await u.db.from("activities").insert({ local_date: "2027-02-01", text, category_id: u.category(category) ?? category, ...more }).select("id").single();
  if (error) throw error;
  return data.id as string;
};
const spots = (w: World) => Object.fromEntries(w.entries.map((e) => [e.text, e.piece]));

let u: TestUser, other: TestUser;
beforeAll(async () => { [u, other] = await Promise.all([createUser(), createUser()]); });
afterAll(deleteUsers);

describe("where things stand", () => {
  it("a new account has the twelve places, and an empty valley", async () => {
    const w = await world(u);
    expect(w.entries).toEqual([]);
    expect(w.reach).toEqual({});
    expect(Object.fromEntries(w.categories.map((c) => [c.name, { place: c.place, kind: c.kind }]))).toEqual(STARTING);
    expect(build(w.entries, w.categories, w.reach, 0)).toEqual({ places: {}, fog: 0, days: new Map() });
  });
  it("an entry without a place still counts as a day, so its tree can grow", async () => {
    const v = await createUser();
    await add(v, "Social media", "Scrolled", { local_date: "2027-01-07" });
    const w = await world(v), town = build(w.entries, w.categories, w.reach, 0);
    expect(w.entries.map((e) => [e.date, e.piece])).toEqual([["2027-01-07", null]]);
    expect([[...town.days.keys()], town.places]).toEqual([["2027-01-07"], {}]);
  });
  it("the database and the app know the same places", async () => {
    for (const place of PLACE_IDS) expect((await other.db.from("categories").insert({ name: `p-${place}`, place })).error, place).toBeNull();
    expect((await other.db.from("categories").insert({ name: "castle", place: "castle" })).error).not.toBeNull();
    expect((await other.db.from("categories").insert({ name: "odd", kind: "better" })).error).not.toBeNull();
    expect((await other.db.from("categories").insert({ name: "none", weekly_target: 0 })).error).not.toBeNull();
  });
  it("numbers entries in the order they arrive, even for past days, and keeps them through edits", async () => {
    const a = await add(u, "Studying", "a", { minutes: 40 }), b = await add(u, "Studying", "b");
    await add(u, "Studying", "past", { local_date: "2027-01-03" });
    expect(spots(await world(u))).toEqual({ a: 0, b: 1, past: 2 });
    await u.db.from("activities").update({ text: "a2", minutes: 90, local_date: "2027-02-05" }).eq("id", a);
    await u.db.from("activities").upsert({ id: b, local_date: "2027-02-01", text: "b2", category_id: u.category("Studying") });
    const w = await world(u);
    expect(spots(w)).toEqual({ a2: 0, b2: 1, past: 2 });
    expect(w.reach).toEqual({ library: 3 });
    expect(w.entries.find((e) => e.text === "a2")).toMatchObject({ date: "2027-02-05", minutes: 90, goal: null });
  });
  it("deleting removes only that piece, and its number is never given again", async () => {
    await u.db.from("activities").delete().eq("text", "past");
    await add(u, "Studying", "new");
    const w = await world(u);
    expect(spots(w)).toEqual({ a2: 0, b2: 1, new: 3 });
    expect(w.reach.library).toBe(4);
  });
  it("an entry moved to another category builds there, and comes back to its own spot", async () => {
    await u.db.from("activities").update({ category_id: u.category("Reading") }).eq("text", "b2");
    let w = await world(u);
    expect(spots(w)).toEqual({ a2: 0, b2: 0, new: 3 });
    expect(w.reach).toEqual({ library: 4, reading: 1 });
    await u.db.from("activities").update({ category_id: u.category("Studying") }).eq("text", "b2");
    w = await world(u);
    expect(spots(w)).toEqual({ a2: 0, b2: 1, new: 3 });
    expect(w.reach.library).toBe(4);
  });
  it("a category moved to another place loses nothing, builds oldest first, and can move back", async () => {
    const at = async (place: string | null) => { expect((await u.db.from("categories").update({ place }).eq("id", u.category("Studying"))).error).toBeNull(); return world(u); };
    expect(spots(await at("orchard"))).toEqual({ b2: 0, new: 1, a2: 2 }); // by date, then by when they were written
    expect(spots(await at(null))).toEqual({ a2: null, b2: null, new: null }); // nothing built, but their days still count
    const back = await at("library");
    expect(spots(back)).toEqual({ a2: 0, b2: 1, new: 3 });
    expect(back.reach).toMatchObject({ library: 4, orchard: 3 });
  });
  it("two categories can share a place without moving each other", async () => {
    await u.db.from("categories").update({ place: "library" }).eq("id", u.category("Work"));
    await add(u, "Work", "shared");
    expect(spots(await world(u))).toEqual({ a2: 0, b2: 1, new: 3, shared: 4 });
  });
  it("twenty saves at the same moment get twenty different spots", async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => add(u, "Walking", `walk ${i}`)));
    const walks = (await world(u)).entries.filter((e) => e.text.startsWith("walk"));
    expect(walks.map((e) => e.piece).sort((x, y) => x! - y!)).toEqual(Array.from({ length: 20 }, (_, i) => i));
  });
  it("carries the goal's name, and hands over more than a thousand entries at once", async () => {
    const v = await createUser(), goal = (await v.db.from("goals").insert({ name: "পরীক্ষা", starting_point: "x" }).select("id").single()).data!.id;
    const rows = Array.from({ length: 1200 }, (_, i) => ({ local_date: "2027-01-05", text: `t${i}`, category_id: v.category("Rest"), goal_id: i ? null : goal }));
    expect((await v.db.from("activities").insert(rows)).error).toBeNull();
    const w = await world(v);
    expect(new Set(w.entries.map((e) => e.piece)).size).toBe(1200);
    expect(w.entries.find((e) => e.text === "t0")!.goal).toBe("পরীক্ষা");
  });
  it("knows which goal each entry belongs to, also with two goals of one name and more than a thousand entries", async () => {
    const v = await createUser(), other = await createUser();
    const goals = (await v.db.from("goals").insert([1, 2, 3].map(() => ({ name: "Same", starting_point: "x" }))).select("id")).data!.map((g) => g.id as string);
    await add(other, "Rest", "not mine", { goal_id: (await other.db.from("goals").insert({ name: "Same", starting_point: "x" }).select("id").single()).data!.id });
    const rows = Array.from({ length: 1300 }, (_, i) => ({ local_date: "2027-01-05", text: `t${i}`, category_id: v.category("Rest"), minutes: i === 1 ? null : 1, goal_id: i < 1100 ? goals[0] : i < 1103 ? goals[1] : null }));
    expect((await v.db.from("activities").insert(rows)).error).toBeNull();
    const { data, goals: shown } = await goalsInWorld(v.db, (await world(v)) as Parameters<typeof goalsInWorld>[1]);
    expect(data.entries.filter((e) => e.goalId === goals[0])).toHaveLength(1100);
    expect(data.entries.filter((e) => e.goalId === goals[1]).map((e) => e.text).sort()).toEqual(["t1100", "t1101", "t1102"]);
    // The third has nothing to light up
    expect(shown.map((g) => [g.id, g.text]).sort()).toEqual([[goals[0], "18h 19m · 1,100 activities, 1 without minutes"], [goals[1], "3m · 3 activities"]].sort());
  });
});

describe("fog", () => {
  it("adds only this month's minutes from Less categories, up to today", async () => {
    const v = await createUser();
    expect((await world(v)).fog).toEqual([{ name: "Social media", minutes: 0, withoutMinutes: 0, weeklyTarget: null }]);
    const social = (more: object) => add(v, "Social media", "scroll", more);
    await social({ local_date: "2027-02-01", minutes: 30 });
    await social({ local_date: "2027-02-10", minutes: 45 });
    await social({ local_date: "2027-02-04" });
    await social({ local_date: "2027-01-31", minutes: 500 });
    await social({ local_date: "2027-02-11", minutes: 500 });
    await add(v, "Work", "not fog", { minutes: 400 });
    expect((await world(v)).fog).toEqual([{ name: "Social media", minutes: 75, withoutMinutes: 1, weeklyTarget: null }]);
    expect((await world(v, "2027-03-01")).fog).toEqual([{ name: "Social media", minutes: 0, withoutMinutes: 0, weeklyTarget: null }]);
    expect((await world(v)).entries.filter((e) => e.piece !== null).map((e) => e.text)).toEqual(["not fog"]);
    await v.db.from("categories").update({ weekly_target: 60 }).eq("id", v.category("Social media"));
    const { fog } = await world(v);
    expect(fog[0].weeklyTarget).toBe(60);
    expect(fogOf(fog, "2027-02-10")).toBeGreaterThan(0.15);
    await v.db.from("categories").update({ kind: "notice" }).eq("id", v.category("Social media"));
    expect((await world(v)).fog).toEqual([]);
  });
});

describe("privacy", () => {
  it("one user never sees or changes another's places and pieces", async () => {
    for (const table of ["world_places", "world_pieces"]) {
      expect((await u.db.from(table).select("*")).data!.length, table).toBeGreaterThan(0);
      expect((await other.db.from(table).select("*")).data, table).toEqual([]);
      expect((await visitor().from(table).select("*")).error, table).not.toBeNull();
      expect((await u.db.from(table).delete().eq("user_id", u.id)).error, table).not.toBeNull();
      expect((await other.db.from(table).insert({ user_id: u.id, place: "library", piece: 99, given: 1 })).error, table).not.toBeNull();
    }
    expect((await world(other)).entries).toEqual([]);
    expect((await visitor().rpc("world_data", { today: "2027-02-10" })).error).not.toBeNull();
    expect((await other.db.rpc("give_pieces", { owner: u.id, of_category: u.category("Work"), only_activity: null })).error).not.toBeNull();
    await other.db.from("categories").update({ place: "tower" }).eq("id", u.category("Studying"));
    expect((await world(u)).categories.find((c) => c.name === "Studying")!.place).toBe("library");
  });
  it("the export carries the pieces, and only one's own", async () => {
    const { data } = await u.db.rpc("export_data");
    expect(data.world_pieces.length).toBeGreaterThan(0);
    expect(data.world_places.length).toBeGreaterThan(0);
    expect((await other.db.rpc("export_data")).data.world_pieces).toEqual([]);
  });
});
