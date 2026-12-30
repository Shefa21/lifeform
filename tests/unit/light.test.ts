// The World's light: the user's clock decides it, and it moves gently from one hour to the next.
import { describe, expect, it } from "vitest";
import { air, key } from "@/world/air";
import { HOURS, LIGHTS, passTime, setHour, TURN, turning, turnTo } from "@/world/light";
import { HOURS as TODAYS } from "@/lib/today";

const seen = () => ({ day: air.uDay.value, night: air.uNight.value, dawn: air.uDawn.value, lamps: air.uLamps.value, haze: air.uHazeCool.value.toArray(), from: key.dir.value.toArray() });
const wait = (seconds: number, near = 0) => { for (let t = 0; t < seconds; t += 0.1) passTime(0.1, near); };

describe("the light of the World", () => {
  it("knows the same four hours as Today", () => expect(HOURS).toEqual(TODAYS));

  it.each(HOURS)("arrives at the same %s by waiting as by opening then", (hour) => {
    setHour(hour); const opened = seen();
    for (const before of HOURS) { setHour(before); turnTo(hour); wait(TURN + 0.2); expect(turning()).toBe(false); expect(seen()).toEqual(opened); }
  });

  it("never jumps, and turns back from where it is", () => {
    setHour("day"); turnTo("evening"); wait(TURN / 2);
    const half = air.uDay.value; expect(half).toBeGreaterThan(0.2); expect(half).toBeLessThan(0.8);
    turnTo("night"); passTime(0.1, 0); expect(Math.abs(air.uDay.value - half)).toBeLessThan(0.02);
    wait(TURN + 0.2); expect([air.uDay.value, air.uNight.value]).toEqual([0, 1]);
  });

  it("leaves its own list of lights alone", () => { const kept = JSON.stringify(LIGHTS); HOURS.forEach((h) => { turnTo(h); wait(3, 1); }); expect(JSON.stringify(LIGHTS)).toBe(kept); });

  it("lets eyes get used to the dark, only at night", () => {
    setHour("night"); passTime(0.1, 0); const far = key.col.value.r; passTime(0.1, 1); expect(key.col.value.r).toBeGreaterThan(far);
    setHour("day"); passTime(0.1, 0); const day = key.col.value.r; passTime(0.1, 1); expect(key.col.value.r).toBe(day);
  });
});
