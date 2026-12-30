import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { parsePeriod } from "@/lib/periods";
import { buildStory, wrappedSchema } from "@/lib/story";
import { createUser, deleteUsers, type TestUser } from "./setup";

vi.mock("@/lib/world-ready", () => ({ WORLD_READY: true }));
const { changesFor } = await import("@/lib/month-change");
let u: TestUser;
beforeAll(async () => {
  u = await createUser();
  const row = (local_date: string, category: string, minutes: number | null) => ({ local_date, text: "x", category_id: u.category(category), minutes });
  expect((await u.db.from("activities").insert([row("2027-01-03", "Social media", 600), row("2027-01-31", "Social media", 360), row("2027-02-01", "Social media", 700), row("2027-02-28", "Social media", 80), row("2027-02-10", "Social media", null), row("2027-03-01", "Social media", 999), row("2027-02-10", "Reading", 30)])).error).toBeNull();
});
afterAll(deleteUsers);

it("keeps one choice for each month, and the next Wrapped tells what was logged", async () => {
  const january = parsePeriod("2027-01")!, february = parsePeriod("2027-02")!;
  const choose = (direction: string) => u.db.from("month_changes").upsert({ user_id: u.id, month: "2027-02-01", category_id: u.category("Social media"), direction });
  expect((await changesFor(u.db, january, "2027-01-31")).next).toMatchObject({ month: "2027-02-01", name: "February", chosen: null });
  expect((await choose("more")).error).toBeNull();
  expect((await choose("less")).error).toBeNull();
  expect((await u.db.from("month_changes").select("direction")).data).toEqual([{ direction: "less" }]);
  expect((await changesFor(u.db, january, "2027-02-20")).next!.chosen).toEqual({ category_id: u.category("Social media"), direction: "less" });
  expect((await changesFor(u.db, january, "2027-03-01")).next).toBeUndefined(); // February is over
  const { less, chosen } = await changesFor(u.db, february, "2027-02-28");
  const w = wrappedSchema.parse((await u.db.rpc("wrapped", { start_date: february.start, end_date: february.end, previous_start: february.previousStart, previous_end: february.previousEnd })).data);
  expect(buildStory(february, w, { less, chosen })[1]).toMatchObject({ before: "You chose less Social media. You logged", big: "13 hours", after: "3 hours less than in January", note: "And once without minutes." });
  expect((await u.db.rpc("export_data")).data.month_changes).toMatchObject([{ month: "2027-02-01", direction: "less" }]);
});
it("accepts only the first day of a month, and more or less", async () => {
  const add = (row: object) => u.db.from("month_changes").insert({ month: "2027-05-01", category_id: u.category("Rest"), direction: "more", ...row });
  expect((await add({ month: "2027-05-02" })).error?.message).toMatch(/violates check constraint/);
  expect((await add({ direction: "stop" })).error?.message).toMatch(/violates check constraint/);
});
