import { describe, expect, it } from "vitest";
import { addDays, isDate, localDate, needsDayQuestion } from "@/lib/dates";
import { formatMinutes, parseMinutes } from "@/lib/minutes";
import { activitySchema, goalSchema } from "@/lib/schemas";
import { suggest, type PastActivity } from "@/lib/suggest";

describe("local dates", () => {
  it("uses the user's day, not the UTC day", () => {
    const now = new Date("2026-12-31T19:30:00Z");
    expect(localDate(now, "Asia/Dhaka")).toBe("2027-01-01");
    expect(localDate(now, "UTC")).toBe("2026-12-31");
    expect(localDate(now, "America/Los_Angeles")).toBe("2026-12-31");
  });
  it("changes exactly at local midnight", () => {
    expect(localDate(new Date("2026-12-31T17:59:59Z"), "Asia/Dhaka")).toBe("2026-12-31");
    expect(localDate(new Date("2026-12-31T18:00:00Z"), "Asia/Dhaka")).toBe("2027-01-01");
  });
  it("moves across months, years and leap days", () => {
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });
  it("rejects dates that do not exist", () => {
    expect(isDate("2027-02-29")).toBe(false);
    expect(isDate("2027-13-01")).toBe(false);
    expect(isDate("2027-1-1")).toBe(false);
    expect(isDate("2028-02-29")).toBe(true);
  });
});

describe("today or yesterday", () => {
  const timeZone = "Asia/Dhaka";
  const at = (time: string) => new Date(`2027-01-10T${time}+06:00`);
  const ask = (time: string, date: string, openedAsToday: boolean) =>
    needsDayQuestion({ now: at(time), date, openedAsToday, timeZone });

  it("asks from midnight until 4 AM", () => {
    expect(ask("00:00:00", "2027-01-10", true)).toBe(true);
    expect(ask("03:59:59", "2027-01-10", true)).toBe(true);
    expect(ask("04:00:00", "2027-01-10", true)).toBe(false);
    expect(ask("23:59:59", "2027-01-10", true)).toBe(false);
  });
  it("asks when the form was opened as today before midnight", () => {
    expect(ask("00:05:00", "2027-01-09", true)).toBe(true);
  });
  it("does not question a past day chosen on purpose", () => {
    expect(ask("01:00:00", "2027-01-09", false)).toBe(false);
    expect(ask("01:00:00", "2027-01-05", false)).toBe(false);
  });
});

describe("minutes", () => {
  it("keeps empty as not given, never zero", () => {
    expect(parseMinutes("")).toBeNull();
    expect(parseMinutes("  ")).toBeNull();
    expect(parseMinutes("0")).toBe("invalid");
  });
  it("reads Latin and Bangla digits", () => {
    expect(parseMinutes("45")).toBe(45);
    expect(parseMinutes("৪৫")).toBe(45);
  });
  it("rejects anything that is not 1 to 1440 whole minutes", () => {
    for (const bad of ["1441", "1.5", "-5", "abc", "1e3"]) expect(parseMinutes(bad)).toBe("invalid");
    expect(parseMinutes("1440")).toBe(1440);
  });
  it("reads the way people say it", () => {
    expect(formatMinutes(0)).toBe("0 minutes");
    expect(formatMinutes(1)).toBe("1 minute");
    expect(formatMinutes(45)).toBe("45 minutes");
    expect(formatMinutes(60)).toBe("1 hour");
    expect(formatMinutes(200)).toBe("3 hours 20 minutes");
  });
});

describe("suggestions", () => {
  const p = (text: string, minutes: number | null): PastActivity => ({ text, minutes, category_id: "c", goal_id: null });
  const past = [p("Walk to the river", 40), p("Walk", 20), p("বাংলা বই পড়া", 30), p("Call Ma", null)];

  it("prefers the same text over a newer similar one", () => {
    expect(suggest("  walk ", past)?.minutes).toBe(20);
  });
  it("matches the start of a past text, and longer versions of one", () => {
    expect(suggest("walk to", past)?.text).toBe("Walk to the river");
    expect(suggest("walk in the park", past)?.text).toBe("Walk");
    expect(suggest("walk to", past)?.category_id).toBe("c");
  });
  it("suggests minutes only when the text is the same", () => {
    expect(suggest("Walk to", past)?.minutes).toBeNull();
    expect(suggest("walk in the park", past)?.minutes).toBeNull();
    expect(suggest("বাংলা বই", past)?.minutes).toBeNull();
    expect(suggest("WALK  to the river", past)?.minutes).toBe(40);
    expect(past[0].minutes).toBe(40);
  });
  it("works in Bangla", () => {
    expect(suggest("বাংলা বই", past)?.text).toBe("বাংলা বই পড়া");
    expect(suggest("বাংলা বই পড়া", past)?.minutes).toBe(30);
  });
  it("does not invent minutes or matches", () => {
    expect(suggest("Call Ma", past)?.minutes).toBeNull();
    expect(suggest("walking", past)).toBeNull();
    expect(suggest("w", past)).toBeNull();
    expect(suggest("", past)).toBeNull();
  });
});

describe("input rules", () => {
  const id = "3f2a4b8e-0a57-4d0a-9f0e-0d9a1f7f2c11";
  const activity = { id, local_date: "2027-01-01", text: " হাঁটা ", category_id: id, minutes: null, goal_id: null, note: "" };

  it("accepts an activity without minutes, goal or note", () => {
    expect(activitySchema.parse(activity)).toMatchObject({ text: "হাঁটা", minutes: null, goal_id: null, note: null });
  });
  it("rejects a missing text, category or part minutes", () => {
    expect(activitySchema.safeParse({ ...activity, text: "  " }).success).toBe(false);
    expect(activitySchema.safeParse({ ...activity, category_id: "" }).success).toBe(false);
    expect(activitySchema.safeParse({ ...activity, minutes: 1.5 }).success).toBe(false);
  });
  it("needs a goal name and starting point, but no target", () => {
    const goal = { id, name: "Paper", starting_point: "Outline", target: "", target_date: null, status: "active" };
    expect(goalSchema.parse(goal).target).toBeNull();
    expect(goalSchema.safeParse({ ...goal, starting_point: "" }).success).toBe(false);
  });
});
