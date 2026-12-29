import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUser, deleteUsers, type TestUser } from "./setup";

let u: TestUser;
beforeAll(async () => {
  u = await createUser("Asia/Dhaka");
});
afterAll(deleteUsers);

const newGoal = async (name: string) =>
  (await u.db.from("goals").insert({ name, starting_point: "Here" }).select("id").single()).data!.id as string;

describe("a new account", () => {
  it("has its time zone and the twelve starting categories in order", async () => {
    const v = await createUser("America/New_York");
    expect((await v.db.from("profiles").select("time_zone, world_enabled").single()).data).toEqual({ time_zone: "America/New_York", world_enabled: false });
    const { data } = await v.db.from("categories").select("name").order("sort_order");
    expect(data!.map((c) => c.name)).toEqual([
      "Studying", "Work", "Projects", "Walking", "Exercise", "Friends", "Family", "Reading", "Social media", "Entertainment", "Chores", "Rest",
    ]);
  });
  it("falls back to UTC for an unknown time zone, and later refuses one", async () => {
    const v = await createUser("Mars/Base");
    expect((await v.db.from("profiles").select("time_zone").single()).data!.time_zone).toBe("UTC");
    expect((await v.db.from("profiles").update({ time_zone: "Mars/Base" }).eq("user_id", v.id)).error).not.toBeNull();
  });
});

describe("activities", () => {
  it("keeps the local date, Bangla text and missing minutes exactly as given", async () => {
    const row = { local_date: "2027-01-01", text: "নদীর ধারে হাঁটা", note: "ভালো লেগেছে", category_id: u.category("Walking"), minutes: null };
    const { data } = await u.db.from("activities").insert(row).select("local_date, text, note, category_id, minutes, goal_id").single();
    expect(data).toEqual({ ...row, goal_id: null });
  });
  it("saving the same form twice keeps one activity, with the latest text", async () => {
    const id = randomUUID();
    const row = { id, local_date: "2027-01-02", text: "First", category_id: u.category("Work"), minutes: 10 };
    await u.db.from("activities").upsert(row);
    await u.db.from("activities").upsert({ ...row, text: "Second" });
    expect((await u.db.from("activities").select("text").eq("local_date", "2027-01-02")).data).toEqual([{ text: "Second" }]);
  });
  it.each([0, -5, 1441, 1.5])("refuses %s minutes", async (minutes) => {
    const { error } = await u.db.from("activities").insert({ local_date: "2027-01-03", text: "x", category_id: u.category("Work"), minutes });
    expect(error).not.toBeNull();
  });
  it("refuses blank text and a missing category", async () => {
    expect((await u.db.from("activities").insert({ local_date: "2027-01-03", text: "  ", category_id: u.category("Work") })).error).not.toBeNull();
    expect((await u.db.from("activities").insert({ local_date: "2027-01-03", text: "x" })).error).not.toBeNull();
  });
});

describe("goal totals", () => {
  it("adds minutes and counts activities without minutes separately", async () => {
    const goal = await newGoal("Paper");
    const base = { text: "Write", category_id: u.category("Studying"), goal_id: goal };
    await u.db.from("activities").insert([
      { ...base, local_date: "2027-02-01", minutes: 90 },
      { ...base, local_date: "2027-02-02", minutes: 45 },
      { ...base, local_date: "2027-02-03", minutes: null },
      { ...base, local_date: "2027-02-03", minutes: 500, goal_id: null },
    ], { defaultToNull: false });
    const total = async () => (await u.db.from("goal_totals").select("*").eq("goal_id", goal).single()).data;
    expect(await total()).toEqual({ goal_id: goal, activity_count: 3, total_minutes: 135, without_minutes: 1 });
    await u.db.from("activities").update({ minutes: 60 }).eq("goal_id", goal).eq("local_date", "2027-02-01");
    await u.db.from("activities").delete().eq("goal_id", goal).eq("local_date", "2027-02-02");
    expect(await total()).toEqual({ goal_id: goal, activity_count: 2, total_minutes: 60, without_minutes: 1 });
  });
  it("shows zero for a goal with no activities", async () => {
    const goal = await newGoal("Empty");
    expect((await u.db.from("goal_totals").select("*").eq("goal_id", goal).single()).data).toEqual({
      goal_id: goal, activity_count: 0, total_minutes: 0, without_minutes: 0,
    });
  });
});

describe("deleting and hiding", () => {
  it("deletes an unused category or goal, but never one with activities", async () => {
    const goal = await newGoal("Mistake");
    const category = (await u.db.from("categories").insert({ name: "Mistake" }).select("id").single()).data!.id;
    const activity = (
      await u.db.from("activities").insert({ local_date: "2027-03-01", text: "x", category_id: category, goal_id: goal }).select("id").single()
    ).data!.id;
    expect((await u.db.from("categories").delete().eq("id", category)).error?.code).toBe("23503");
    expect((await u.db.from("goals").delete().eq("id", goal)).error?.code).toBe("23503");
    await u.db.from("activities").delete().eq("id", activity);
    expect((await u.db.from("categories").delete().eq("id", category).select("id")).data).toHaveLength(1);
    expect((await u.db.from("goals").delete().eq("id", goal).select("id")).data).toHaveLength(1);
  });
  it("renaming and hiding a category keeps its activities", async () => {
    const id = u.category("Chores");
    await u.db.from("activities").insert({ local_date: "2027-03-02", text: "Dishes", category_id: id, minutes: 15 });
    await u.db.from("categories").update({ name: "Housework", hidden: true }).eq("id", id);
    const { data } = await u.db.from("activities").select("text, minutes, categories(name)").eq("category_id", id);
    expect(data).toEqual([{ text: "Dishes", minutes: 15, categories: { name: "Housework" } }]);
    expect((await u.db.from("category_counts").select("activity_count").eq("category_id", id).single()).data).toEqual({ activity_count: 1 });
  });
  it("refuses two categories with the same name", async () => {
    expect((await u.db.from("categories").insert({ name: " work " })).error?.code).toBe("23505");
  });
});

describe("goal history", () => {
  it("records what changed, and nothing when nothing did", async () => {
    const goal = await newGoal("Marathon");
    await u.db.from("goals").update({ status: "paused" }).eq("id", goal);
    await u.db.from("goals").update({ status: "paused" }).eq("id", goal);
    const { data } = await u.db.from("goal_changes").select("field, old_value, new_value").eq("goal_id", goal).order("id");
    expect(data).toEqual([
      { field: "name", old_value: null, new_value: "Marathon" },
      { field: "starting_point", old_value: null, new_value: "Here" },
      { field: "status", old_value: null, new_value: "active" },
      { field: "status", old_value: "active", new_value: "paused" },
    ]);
  });
});

describe("suggestions and export", () => {
  it("returns the latest entry for each text, newest first", async () => {
    const v = await createUser();
    const c = v.category("Walking");
    await v.db.from("activities").insert([
      { local_date: "2027-01-01", text: "Walk", category_id: c, minutes: 20 },
      { local_date: "2027-01-05", text: "walk ", category_id: c, minutes: 40 },
      { local_date: "2027-01-03", text: "Swim", category_id: c, minutes: null },
    ]);
    const { data } = await v.db.rpc("past_activities");
    expect(data).toEqual([
      { text: "walk ", category_id: c, minutes: 40, goal_id: null },
      { text: "Swim", category_id: c, minutes: null, goal_id: null },
    ]);
  });

  it("exports every row, past the API's 1000-row limit", async () => {
    const v = await createUser();
    const goal = (await v.db.from("goals").insert({ name: "Read", starting_point: "0 books" }).select("id").single()).data!.id;
    const rows = Array.from({ length: 1205 }, (_, i) => ({
      local_date: "2027-01-01", text: `Entry ${i}`, category_id: v.category("Reading"), minutes: (i % 60) + 1, goal_id: goal, note: i === 0 ? "নোট" : null,
    }));
    expect((await v.db.from("activities").insert(rows)).error).toBeNull();
    const { data, error } = await v.db.rpc("export_data");
    expect(error).toBeNull();
    expect(data).toMatchObject({ format: "lifeform-export", version: 1, profile: { user_id: v.id } });
    expect(data.activities).toHaveLength(1205);
    expect(new Set(data.activities.map((x: { text: string }) => x.text)).size).toBe(1205);
    expect(data.activities.reduce((sum: number, x: { minutes: number }) => sum + x.minutes, 0)).toBe(rows.reduce((sum, x) => sum + x.minutes, 0));
    expect(data.activities.find((x: { text: string }) => x.text === "Entry 0").note).toBe("নোট");
    expect(data.categories).toHaveLength(12);
    expect(data.goals).toHaveLength(1);
    expect(data.goal_changes).toHaveLength(3);
    expect(Object.keys(data.activities[0]).sort()).toEqual(
      ["category_id", "created_at", "goal_id", "id", "local_date", "minutes", "note", "text", "updated_at", "user_id"],
    );
  });
});
