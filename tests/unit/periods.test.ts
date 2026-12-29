import { describe, expect, it } from "vitest";
import { isOpen, parsePeriod, periodsWith } from "@/lib/periods";

const dates = (key: string) => {
  const p = parsePeriod(key)!;
  return [p.start, p.end, p.previousStart, p.previousEnd];
};

describe("Wrapped periods", () => {
  it("covers whole months, including February and leap years", () => {
    expect(dates("2027-02")).toEqual(["2027-02-01", "2027-02-28", "2027-01-01", "2027-01-31"]);
    expect(dates("2028-02")).toEqual(["2028-02-01", "2028-02-29", "2028-01-01", "2028-01-31"]);
    expect(dates("2027-01")).toEqual(["2027-01-01", "2027-01-31", "2026-12-01", "2026-12-31"]);
    expect(dates("2027-12")).toEqual(["2027-12-01", "2027-12-31", "2027-11-01", "2027-11-30"]);
  });
  it("covers January 1 to June 30, and the whole year", () => {
    expect(dates("2027-h1")).toEqual(["2027-01-01", "2027-06-30", "2026-07-01", "2026-12-31"]);
    expect(dates("2027")).toEqual(["2027-01-01", "2027-12-31", "2026-01-01", "2026-12-31"]);
  });
  it("rejects anything else in the address", () => {
    for (const key of ["2027-13", "2027-00", "2027-h2", "27", "", "2027-1", "../x"]) expect(parsePeriod(key)).toBeNull();
  });
  it("opens on the last day, not before", () => {
    const opens = (key: string, today: string) => isOpen(parsePeriod(key)!, today);
    expect(opens("2027-01", "2027-01-30")).toBe(false);
    expect(opens("2027-01", "2027-01-31")).toBe(true);
    expect(opens("2027-h1", "2027-06-29")).toBe(false);
    expect(opens("2027-h1", "2027-06-30")).toBe(true);
    expect(opens("2027", "2027-12-30")).toBe(false);
    expect(opens("2027", "2027-12-31")).toBe(true);
  });
  it("lists only periods with activities, newest first", () => {
    expect(periodsWith(["2027-07-01", "2027-06-01", "2026-12-01"]).map((p) => p.key)).toEqual([
      "2027", "2027-07", "2027-h1", "2027-06", "2026", "2026-12",
    ]);
  });
});
