import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUser, deleteUsers, visitor, type TestUser } from "./setup";

let a: TestUser;
let b: TestUser;
let goalB: string;
let activityB: string;

beforeAll(async () => {
  [a, b] = await Promise.all([createUser(), createUser()]);
  goalB = (await b.db.from("goals").insert({ name: "B's goal", starting_point: "Start" }).select("id").single()).data!.id;
  activityB = (
    await b.db
      .from("activities")
      .insert({ local_date: "2027-01-01", text: "B's secret", category_id: b.category("Reading"), minutes: 30, goal_id: goalB })
      .select("id")
      .single()
  ).data!.id;
  expect((await b.db.from("month_changes").insert({ month: "2027-02-01", category_id: b.category("Reading"), direction: "more" })).error).toBeNull();
});
afterAll(deleteUsers);

const tables = ["profiles", "categories", "goals", "goal_changes", "activities", "world_places", "world_pieces", "month_changes"] as const;

describe("user A and user B", () => {
  it.each(tables)("%s: B has rows, and A sees none of them", async (table) => {
    const own = await b.db.from(table).select("user_id");
    expect(own.error).toBeNull();
    expect(own.data!.length).toBeGreaterThan(0);
    const seen = await a.db.from(table).select("user_id");
    expect(seen.error).toBeNull();
    expect(seen.data!.filter((row) => row.user_id !== a.id)).toEqual([]);
    expect((await a.db.from(table).select("user_id").eq("user_id", b.id)).data).toEqual([]);
  });

  it("A cannot change B's rows", async () => {
    expect((await a.db.from("activities").update({ text: "hacked" }).eq("id", activityB).select()).data).toEqual([]);
    expect((await a.db.from("goals").update({ name: "hacked" }).eq("id", goalB).select()).data).toEqual([]);
    expect((await a.db.from("categories").update({ hidden: true }).eq("user_id", b.id).select()).data).toEqual([]);
    expect((await a.db.from("profiles").update({ time_zone: "UTC" }).eq("user_id", b.id).select()).data).toEqual([]);
    const { data } = await b.db.from("activities").select("text, goals(name)").eq("id", activityB).single();
    expect(data).toEqual({ text: "B's secret", goals: { name: "B's goal" } });
    expect((await b.db.from("categories").select("id").eq("hidden", true)).data).toEqual([]);
    expect((await b.db.from("profiles").select("time_zone").single()).data).toEqual({ time_zone: "Asia/Dhaka" });
  });

  it("A cannot delete B's rows", async () => {
    await a.db.from("activities").delete().eq("id", activityB);
    await a.db.from("categories").delete().eq("user_id", b.id);
    await a.db.from("goals").delete().eq("id", goalB);
    expect((await b.db.from("activities").select("id")).data).toHaveLength(1);
    expect((await b.db.from("categories").select("id")).data).toHaveLength(12);
    expect((await b.db.from("goals").select("id")).data).toHaveLength(1);
  });

  it("A cannot add rows as B, or take over B's row by reusing its id", async () => {
    const mine = { local_date: "2027-01-01", text: "x", category_id: a.category("Work") };
    expect((await a.db.from("activities").insert({ ...mine, user_id: b.id })).error).not.toBeNull();
    expect((await a.db.from("activities").upsert({ ...mine, id: activityB })).error).not.toBeNull();
    expect((await a.db.from("categories").insert({ name: "x", user_id: b.id })).error).not.toBeNull();
    expect((await a.db.from("goals").insert({ name: "x", starting_point: "x", user_id: b.id })).error).not.toBeNull();
    expect((await b.db.from("activities").select("text").eq("id", activityB).single()).data!.text).toBe("B's secret");
  });

  it("A cannot link an activity to B's category or goal", async () => {
    const base = { local_date: "2027-01-01", text: "x" };
    expect((await a.db.from("activities").insert({ ...base, category_id: b.category("Work") })).error?.code).toBe("23503");
    expect((await a.db.from("activities").insert({ ...base, category_id: a.category("Work"), goal_id: goalB })).error?.code).toBe("23503");
  });

  it("A cannot give away a row", async () => {
    const { data } = await a.db.from("categories").insert({ name: "Mine" }).select("id").single();
    expect((await a.db.from("categories").update({ user_id: b.id }).eq("id", data!.id)).error).not.toBeNull();
  });

  it("A cannot change, remove or add B's choice for a month, nor choose B's category", async () => {
    const row = { month: "2027-02-01", direction: "less" };
    expect((await a.db.from("month_changes").update({ direction: "less" }).eq("user_id", b.id).select()).data).toEqual([]);
    await a.db.from("month_changes").delete().eq("user_id", b.id);
    expect((await a.db.from("month_changes").upsert({ ...row, user_id: b.id, category_id: b.category("Work") })).error).not.toBeNull();
    expect((await a.db.from("month_changes").insert({ ...row, category_id: b.category("Work") })).error?.code).toBe("23503");
    expect((await b.db.from("month_changes").select("direction")).data).toEqual([{ direction: "more" }]);
  });

  it("goal history cannot be written by hand", async () => {
    const row = { user_id: b.id, goal_id: goalB, changed_on: "2027-01-01", field: "status" };
    expect((await b.db.from("goal_changes").insert(row)).error).not.toBeNull();
    expect((await b.db.from("goal_changes").delete().eq("goal_id", goalB)).error).not.toBeNull();
  });

  it("totals, suggestions and export show only the user's own data", async () => {
    expect((await a.db.from("goal_totals").select("*").eq("goal_id", goalB)).data).toEqual([]);
    expect((await a.db.from("category_counts").select("*").eq("category_id", b.category("Reading"))).data).toEqual([]);
    expect((await a.db.rpc("past_activities")).data).toEqual([]);
    const { data } = await a.db.rpc("export_data");
    expect(data.profile.user_id).toBe(a.id);
    expect(JSON.stringify(data)).not.toContain(b.id);
  });

  it("a signed-out visitor can read and call nothing", async () => {
    const db = visitor();
    for (const table of [...tables, "goal_totals", "category_counts"]) {
      expect((await db.from(table).select("*")).error, table).not.toBeNull();
    }
    expect((await db.rpc("export_data")).error).not.toBeNull();
    expect((await db.rpc("past_activities")).error).not.toBeNull();
  });
});
