import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parsePeriod } from "@/lib/periods";
import { backdateGoal, createUser, deleteUsers, type TestUser } from "./setup";

type Row = { local_date: string; text: string; category_id: string; minutes: number | null; goal_id: string | null };

let u: TestUser;
let other: TestUser;
let paper: string;
let run: string;
let idle: string;
let gone: string;
const wrapped = async (user: TestUser, key: string) => {
  const p = parsePeriod(key)!;
  const { data, error } = await user.db.rpc("wrapped", {
    start_date: p.start, end_date: p.end, previous_start: p.previousStart, previous_end: p.previousEnd,
  });
  if (error) throw error;
  return data;
};
const goal = async (user: TestUser, name: string, starting_point: string) =>
  (await user.db.from("goals").insert({ name, starting_point }).select("id").single()).data!.id as string;

beforeAll(async () => {
  [u, other] = await Promise.all([createUser(), createUser()]);
  [paper, run, idle, gone] = [await goal(u, "Paper", "An outline"), await goal(u, "Run 5k", "1 km"), await goal(u, "Idle", "Nothing"), await goal(u, "Old", "Long ago")];
  await u.db.from("goals").update({ status: "finished" }).eq("id", paper);
  await u.db.from("goals").update({ status: "let_go" }).eq("id", gone);
  // Paper: active from January 5, finished March 20. Old: let go before 2027 began.
  await backdateGoal(paper, ["2027-01-05", "2027-03-20"]);
  await backdateGoal(run, ["2026-11-01"]);
  await backdateGoal(idle, ["2027-02-10"]);
  await backdateGoal(gone, ["2026-01-01", "2026-06-01"]);

  const a = (local_date: string, text: string, category: string, minutes: number | null, goal_id: string | null = null): Row => ({
    local_date, text, category_id: u.category(category), minutes, goal_id,
  });
  const { error } = await u.db.from("activities").insert([
    a("2026-12-31", "Read", "Reading", 60),
    a("2026-12-10", "Walk", "Walking", 40),
    // January: first and last days count.
    a("2027-01-01", "Walk", "Walking", 30),
    a("2027-01-01", "Write", "Studying", 120, paper),
    a("2027-01-15", "walk ", "Walking", 50),
    a("2027-01-15", "Write", "Studying", 45, paper),
    a("2027-01-20", "Call Ma", "Family", null),
    a("2027-01-31", "Jog", "Exercise", 20, run),
    a("2027-01-31", "Walk", "Walking", null),
    // February
    a("2027-02-01", "Write", "Studying", 200, paper),
    a("2027-02-28", "Dishes", "Chores", 10),
    // June 30 is in the half-year, July 1 is not.
    a("2027-06-30", "Swim", "Exercise", 35),
    a("2027-07-01", "Swim", "Exercise", 1000),
    a("2027-12-31", "Party", "Friends", 240),
    a("2028-01-01", "Sleep", "Rest", 600),
  ]);
  if (error) throw error;
  await other.db.from("activities").insert({ local_date: "2027-01-10", text: "Secret", category_id: other.category("Work"), minutes: 999 });
});
afterAll(deleteUsers);

describe("monthly Wrapped", () => {
  it("adds up January, and never guesses missing minutes", async () => {
    const w = await wrapped(u, "2027-01");
    expect(w).toMatchObject({ activities: 7, days: 4, minutes: 265, without_minutes: 2 });
    expect(w.categories).toEqual([
      { name: "Studying", minutes: 165, times: 2, without_minutes: 0 },
      { name: "Walking", minutes: 80, times: 3, without_minutes: 1 },
      { name: "Exercise", minutes: 20, times: 1, without_minutes: 0 },
      { name: "Family", minutes: 0, times: 1, without_minutes: 1 },
    ]);
    expect(w.longest).toEqual({ text: "Write", minutes: 120, local_date: "2027-01-01" });
    expect(w.most_frequent).toEqual({ text: "Walk", times: 3 });
  });

  it("compares with the month before", async () => {
    const { previous } = await wrapped(u, "2027-01");
    expect(previous).toEqual({
      activities: 2, minutes: 100, change: 165,
      categories: [
        { name: "Studying", minutes: 165, previous_minutes: 0, change: 165 },
        { name: "Reading", minutes: 0, previous_minutes: 60, change: -60 },
        { name: "Walking", minutes: 80, previous_minutes: 40, change: 40 },
        { name: "Exercise", minutes: 20, previous_minutes: 0, change: 20 },
      ],
    });
    expect((await wrapped(u, "2027-02")).previous.change).toBe(210 - 265);
    expect((await wrapped(u, "2026-12")).previous).toBeNull();
  });

  it("gives time for each goal", async () => {
    const { goals } = await wrapped(u, "2027-01");
    expect(goals.filter((g: { times: number }) => g.times > 0)).toEqual([
      { id: paper, name: "Paper", starting_point: "An outline", target: null, minutes: 165, times: 2, without_minutes: 0, status_then: null, status_now: "active" },
      { id: run, name: "Run 5k", starting_point: "1 km", target: null, minutes: 20, times: 1, without_minutes: 0, status_then: "active", status_now: "active" },
    ]);
  });

  it("is empty, not wrong, for a month with nothing in it", async () => {
    expect(await wrapped(u, "2027-04")).toMatchObject({
      activities: 0, days: 0, minutes: 0, without_minutes: 0, categories: [], longest: null, most_frequent: null, top_category: null, fullest_month: null,
    });
  });

  it("changes when an old activity is edited", async () => {
    const row = u.db.from("activities");
    await row.update({ minutes: 25 }).eq("text", "Dishes");
    expect((await wrapped(u, "2027-02")).minutes).toBe(225);
    await u.db.from("activities").update({ minutes: 10 }).eq("text", "Dishes");
    expect((await wrapped(u, "2027-02")).minutes).toBe(210);
  });

  it("follows a renamed or hidden category", async () => {
    await u.db.from("categories").update({ name: "Kitchen", hidden: true }).eq("id", u.category("Chores"));
    expect((await wrapped(u, "2027-02")).categories.map((c: { name: string }) => c.name)).toEqual(["Studying", "Kitchen"]);
  });
});

describe("half-year and yearly Wrapped", () => {
  it("covers January 1 to June 30, month by month", async () => {
    const w = await wrapped(u, "2027-h1");
    expect(w).toMatchObject({ activities: 10, days: 7, minutes: 510, top_category: "Studying", fullest_month: { month: "2027-01-01", minutes: 265 } });
    expect(w.months).toEqual([
      { month: "2027-01-01", minutes: 265, times: 7, top_category_minutes: 165 },
      { month: "2027-02-01", minutes: 210, times: 2, top_category_minutes: 200 },
      { month: "2027-03-01", minutes: 0, times: 0, top_category_minutes: 0 },
      { month: "2027-04-01", minutes: 0, times: 0, top_category_minutes: 0 },
      { month: "2027-05-01", minutes: 0, times: 0, top_category_minutes: 0 },
      { month: "2027-06-01", minutes: 35, times: 1, top_category_minutes: 0 },
    ]);
    expect(w.previous).toMatchObject({ activities: 2, minutes: 100, change: 410 });
  });

  it("covers the whole year and nothing outside it", async () => {
    const w = await wrapped(u, "2027");
    expect(w).toMatchObject({ activities: 12, minutes: 1750, top_category: "Exercise" });
    expect(w.months).toHaveLength(12);
    expect(w.months.reduce((sum: number, m: { minutes: number }) => sum + m.minutes, 0)).toBe(1750);
    expect(w.previous).toMatchObject({ minutes: 100, change: 1650 });
  });

  it("shows goals then and now, and leaves out one let go before it began", async () => {
    const { goals } = await wrapped(u, "2027-h1");
    const seen = Object.fromEntries(goals.map((g: { name: string; status_then: string; status_now: string }) => [g.name, [g.status_then, g.status_now]]));
    expect(seen).toEqual({ Paper: [null, "finished"], "Run 5k": ["active", "active"], Idle: [null, "active"] });
  });
});

describe("Wrapped, checked against a separate count", () => {
  it("matches for a year of random activities", async () => {
    const v = await createUser();
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const names = ["Studying", "Work", "Walking", "Friends", "Social media"];
    const rows: Row[] = Array.from({ length: 1500 }, () => ({
      local_date: new Date(Date.UTC(2029, 0, 1 + random(430))).toISOString().slice(0, 10),
      text: `Thing ${random(40)}`,
      category_id: v.category(names[random(names.length)]),
      minutes: random(6) === 0 ? null : 1 + random(180),
      goal_id: null,
    }));
    expect((await v.db.from("activities").insert(rows)).error).toBeNull();
    const nameOf = new Map(names.map((n) => [v.category(n), n]));
    const sum = (list: Row[]) => list.reduce((total, r) => total + (r.minutes ?? 0), 0);

    await Promise.all(["2029", "2029-h1", "2029-02", "2029-12", "2030-01"].map(async (key) => {
      const p = parsePeriod(key)!;
      const inside = rows.filter((r) => r.local_date >= p.start && r.local_date <= p.end);
      const earlier = rows.filter((r) => r.local_date >= p.previousStart && r.local_date <= p.previousEnd);
      const w = await wrapped(v, key);
      expect(w.activities, key).toBe(inside.length);
      expect(w.minutes, key).toBe(sum(inside));
      expect(w.days, key).toBe(new Set(inside.map((r) => r.local_date)).size);
      expect(w.without_minutes, key).toBe(inside.filter((r) => r.minutes === null).length);
      for (const c of w.categories) {
        const list = inside.filter((r) => nameOf.get(r.category_id) === c.name);
        expect([c.minutes, c.times], `${key} ${c.name}`).toEqual([sum(list), list.length]);
      }
      for (const m of w.months) expect(m.minutes, m.month).toBe(sum(inside.filter((r) => r.local_date.startsWith(m.month.slice(0, 7)))));
      expect(w.longest.minutes, key).toBe(Math.max(...inside.map((r) => r.minutes ?? 0)));
      if (earlier.length) expect(w.previous.change, key).toBe(sum(inside) - sum(earlier));
      else expect(w.previous, key).toBeNull();
    }));
  });
});

describe("privacy", () => {
  it("never includes another user's activities or months", async () => {
    expect(JSON.stringify(await wrapped(u, "2027"))).not.toContain("Secret");
    expect(await wrapped(other, "2027-01")).toMatchObject({ activities: 1, minutes: 999, goals: [] });
    expect((await other.db.rpc("wrapped_months")).data).toEqual([{ month: "2027-01-01" }]);
    expect((await u.db.rpc("wrapped_months")).data!.map((m: { month: string }) => m.month)).toEqual([
      "2028-01-01", "2027-12-01", "2027-07-01", "2027-06-01", "2027-02-01", "2027-01-01", "2026-12-01",
    ]);
  });
});
