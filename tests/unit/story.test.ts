import { describe, expect, it } from "vitest";
import { parsePeriod } from "@/lib/periods";
import { buildStory, categoryFact, partsOf, sentenceOf, type Screen, type Wrapped } from "@/lib/story";
import { monthCombinations, paints } from "@/lib/story-colours";

const empty: Wrapped = {
  activities: 1, days: 1, minutes: 0, without_minutes: 1,
  categories: [{ name: "Family", minutes: 0, times: 1, without_minutes: 1 }],
  goals: [], previous: null, longest: null, most_frequent: null, top_category: null, months: [], fullest_month: null,
};
const say = (s: Screen) => (s.kind === "fact" ? [s.before, s.big, s.after].filter(Boolean).join(" ") : s.kind);
const cat = (name: string, minutes: number, times = 1, without_minutes = 0) => categoryFact({ name, minutes, times, without_minutes });
const month = parsePeriod("2027-01")!;

describe("Wrapped wording", () => {
  it("says it the way people do", () => {
    expect(say(cat("Studying", 840))).toBe("You spent 14 hours studying");
    expect(say(cat("Walking", 320))).toBe("You walked for 320 minutes");
    expect(say(cat("Friends", 540))).toBe("You spent 9 hours with friends");
    expect(say(cat("Social media", 660))).toBe("You spent 11 hours on social media");
    expect(say(cat("রান্না", 90))).toBe("You spent 1 hour 30 minutes on রান্না");
  });
  it("counts activities without minutes as times", () => {
    expect(say(cat("Family", 0, 3, 3))).toBe("You logged Family 3 times");
    expect(cat("Studying", 60, 3, 2)).toMatchObject({ note: "And twice without minutes." });
  });
});

describe("Wrapped screens", () => {
  it("skips every screen without enough data", () => {
    expect(buildStory(month, empty).map(say)).toEqual(["cover", "You logged 1 activity", "You logged Family once", "end"]);
  });
  it("tells a full month, and compares without judging", () => {
    const w: Wrapped = {
      ...empty, activities: 7, days: 4, minutes: 265, without_minutes: 2, top_category: "Studying",
      categories: [{ name: "Studying", minutes: 165, times: 2, without_minutes: 0 }, { name: "Walking", minutes: 100, times: 3, without_minutes: 0 }],
      goals: [{ id: "1", name: "Paper", starting_point: "Outline", target: null, minutes: 165, times: 2, without_minutes: 0, status_then: null, status_now: "active" }],
      previous: { activities: 2, minutes: 300, change: -35, categories: [{ name: "Reading", minutes: 0, previous_minutes: 60, change: -60 }] },
      longest: { text: "Write", minutes: 120, local_date: "2027-01-01" },
    };
    const screens = buildStory(month, w);
    expect(screens.map(say)).toEqual([
      "cover", "You logged 4 hours 25 minutes", "You spent 2 hours 45 minutes studying", "You walked for 100 minutes", "bars",
      "2 hours 45 minutes went toward Paper", "You logged 35 minutes less than in December", "changes",
      "Your longest single activity was 2 hours Write, on January 1", "end",
    ]);
    expect(screens[1]).toMatchObject({ note: "2 activities had no minutes, so they aren't in this time." });
  });
  it("adds months, and goals then and now, to half-years and years", () => {
    const w: Wrapped = {
      ...empty, minutes: 90, top_category: "Reading",
      months: [{ month: "2027-01-01", minutes: 60, times: 1, top_category_minutes: 60 }, { month: "2027-02-01", minutes: 30, times: 1, top_category_minutes: 0 }],
      fullest_month: { month: "2027-01-01", minutes: 60 },
      goals: [{ id: "1", name: "Swim", starting_point: "Can float", target: null, minutes: 0, times: 0, without_minutes: 0, status_then: "active", status_now: "let_go" }],
    };
    const screens = buildStory(parsePeriod("2027-h1")!, w);
    expect(screens.filter((s) => s.kind === "bars").map((s) => s.title)).toEqual(["Month by month", "Reading, month by month"]);
    expect(screens.find((s) => s.kind === "goal")).toEqual({ kind: "goal", name: "Swim", then: "Can float", now: "Let go. Nothing logged in this time.", target: null, about: { goal: "1" } });
  });
  const fog: Wrapped = {
    ...empty, activities: 9, days: 5, minutes: 1560, without_minutes: 1, top_category: "Social media",
    categories: [{ name: "Social media", minutes: 1320, times: 5, without_minutes: 1 }, { name: "Reading", minutes: 240, times: 4, without_minutes: 0 }],
    previous: { activities: 4, minutes: 1200, change: 360, categories: [{ name: "Social media", minutes: 1320, previous_minutes: 960, change: 360 }] },
  };
  it("says fog directly", () => {
    const screens = buildStory(month, fog, { less: ["Social media"] });
    expect(screens.slice(2, 4).map(say)).toEqual(["You spent 4 hours reading", "Social media took 22 hours 6 hours more than in December"]);
    expect(screens[3]).toMatchObject({ about: { category: "Social media", less: true }, note: "And once without minutes." });
  });
  it("makes one sentence of a fact", () => {
    expect(sentenceOf({ before: "You spent", big: "14 hours", after: "studying" })).toBe("You spent 14 hours studying");
    expect(sentenceOf({ before: "Social media took", big: "22 hours", after: "6 hours more than in January" })).toBe("Social media took 22 hours, 6 hours more than in January");
  });
  it("opens with what really happened to the chosen change, once", () => {
    const first = (category: string, direction: "more" | "less", w = fog) => buildStory(month, w, { less: ["Social media"], chosen: { category, direction } }).map(say);
    const less = first("Social media", "less");
    expect(less[1]).toBe("You chose less Social media. You logged 22 hours 6 hours more than in December");
    expect(less.filter((s) => s.includes("Social media"))).toHaveLength(1);
    expect(first("Reading", "more")[1]).toBe("You chose more Reading. You logged 4 hours the same as in December");
    expect(first("Walking", "more")[1]).toBe("You chose more Walking. You logged none in January");
    expect(first("Family", "more", empty)[1]).toBe("You chose more Family. You logged it once");
    expect(first("Reading", "more", { ...fog, previous: null })[1]).toBe("You chose more Reading. You logged 4 hours");
  });
});

describe("Wrapped colours", () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  it.each(Object.entries(paints))("%s: text and bars are readable", (_, p) => {
    expect(contrast(p.ground, p.text)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.ground, p.mark)).toBeGreaterThanOrEqual(3);
  });
  it("gives each month its own combination", () => {
    expect(new Set(monthCombinations.map(String)).size).toBe(12);
    for (const c of monthCombinations) expect(new Set(c).size).toBe(3);
  });
});

it("keeps a number beside its word", () => {
  expect(partsOf("2 hours 1 minute more")).toEqual(["2 hours", "1 minute", "more"]);
  expect(partsOf("1,250 minutes")).toEqual(["1,250 minutes"]);
  expect(partsOf("Read for 3 hours, পথের পাঁচালী").join(" ")).toBe("Read for 3 hours, পথের পাঁচালী");
});
