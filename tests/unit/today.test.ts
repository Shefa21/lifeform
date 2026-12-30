import { readFileSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { shortMinutes } from "@/lib/minutes";
import { forgetPictures, isKept, keepPictures, pictureKey, showPicture, signOf } from "@/lib/own-valley";
import { pieceFromId, hourOf, HOURS, isBangla, sizeFor, stageOf } from "@/lib/today";
import { paints } from "@/lib/story-colours";
import { pictureOf, scaleOf } from "@/world/objects";
import { brightness } from "@/world/still";
import { PLACE_IDS } from "@/world/town";

const store = (most = Infinity) => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => void m.delete(k), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; }, setItem: (k: string, v: string) => { if (m.size >= most) throw new Error("full"); m.set(k, v); } };
};

describe("Today", () => {
  it("writes the time short, on one line", () => {
    expect([1, 45, 60, 90, 125, 1440].map(shortMinutes)).toEqual(["1m", "45m", "1h", "1h 30m", "2h 5m", "24h"]);
  });
  it("follows the clock", () => {
    expect([0, 4, 5, 8, 9, 16, 17, 19, 20, 23].map(hourOf)).toEqual(["night", "night", "morning", "morning", "day", "day", "evening", "evening", "night", "night"]);
  });
  it("chooses a stage by the number of entries", () => {
    expect([0, 1, 15, 16, 99, 100, 500, 1400, 9999].map(stageOf)).toEqual(["empty", "day1", "day1", "day7", "day7", "day31", "day180", "day365", "day365"]);
  });
  it("knows Bangla, also with some English in it", () => {
    expect([isBangla("মায়ের সাথে রান্না"), isBangla("React নিয়ে পড়লাম"), isBangla("Walked home"), isBangla("Read two chapters of a long novel, পথের পাঁচালী")]).toEqual([true, true, false, false]);
  });
  it("makes sentences smaller when they are longer or many, but never small", () => {
    const words = "went on ", at = (n: number, count: number) => sizeFor(words.repeat(n), count);
    for (const count of [1, 3, 10]) expect([at(2, count), at(8, count), at(15, count), at(30, count)]).toEqual([at(2, count), at(8, count), at(15, count), at(30, count)].sort((a, b) => b - a));
    expect(at(2, 1)).toBeGreaterThan(at(2, 10));
    expect(at(37, 40)).toBeGreaterThanOrEqual(1.2);
    expect(sizeFor("পদার্থবিজ্ঞানের অধ্যায়", 1)).toBeLessThan(sizeFor("মায়ের সাথে রান্না", 1));
  });
  it("has a picture for every stage, light and screen, each under 200 KB", () => {
    for (const stage of ["empty", "day1", "day7", "day31", "day180", "day365"]) for (const shape of ["tall", "wide"]) for (const hour of HOURS) expect(statSync(`public/today/${stage}-${shape}-${hour}.webp`).size).toBeLessThan(200_000);
  });
  it("has a picture for every object", () => {
    for (const place of [...PLACE_IDS, null]) for (let piece = 0; piece < 60; piece++) expect(statSync(`public/today/${pictureOf(place, piece)}.webp`).size).toBeGreaterThan(500);
    expect(statSync(`public/today/${pictureOf("library", null)}.webp`).size).toBeGreaterThan(500);
  });
  it("makes more minutes a larger object, and no minutes the smallest", () => {
    const sizes = [null, 10, 30, 60, 120, 180].map(scaleOf);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(new Set(sizes).size).toBe(6);
  });
  it("keeps every word readable on the water of every light", () => {
    const css = readFileSync("src/app/globals.css", "utf8"), light = (hex: string) => brightness(...(hex.match(/\w\w/g)!.map((x) => parseInt(x, 16)) as [number, number, number]));
    const words = [css.match(/--paper: #(\w+)/)![1], css.match(/--lamp: #(\w+)/)![1], ...Object.values(paints).map((p) => p.name.slice(1))], water = [...css.matchAll(/--deep: #(\w+)/g)].map((m) => m[1]);
    expect(water).toHaveLength(4);
    for (const w of words) for (const d of water) expect((light(w) + 0.05) / (light(d) + 0.05)).toBeGreaterThan(7);
  });
});

describe("the picture of your own valley", () => {
  const four = HOURS.map((h) => [h, `data:${h}`] as [typeof h, string]);
  it("is taken again only when something changed", () => {
    const s = store(), entries = [{ id: "a", minutes: 5 }], sign = signOf(entries, "2027-01-02");
    expect(isKept(s, "me", "tall", sign)).toBe(false);
    keepPictures(s, "me", "tall", sign, four);
    expect([isKept(s, "me", "tall", sign), isKept(s, "me", "wide", sign), isKept(s, "me", "tall", signOf([{ id: "a", minutes: 6 }], "2027-01-02")), isKept(s, "me", "tall", signOf(entries, "2027-01-03"))]).toEqual([true, false, false, false]);
  });
  it("is gone after signing out, and never touches anyone else's", () => {
    const s = store();
    keepPictures(s, "me", "tall", "x", four); keepPictures(s, "you", "tall", "x", four); s.setItem("lifeform-draft-me", "words");
    forgetPictures(s, "me");
    expect([s.getItem(pictureKey("me", "tall", "day")), s.getItem(pictureKey("you", "tall", "day")), s.getItem("lifeform-draft-me")]).toEqual([null, "data:day", "words"]);
  });
  it("leaves nothing half done on a full phone", () => {
    const s = store(3);
    keepPictures(s, "me", "tall", "x", four);
    expect(s.length).toBe(0);
  });
  it("shows your own if there is one, else the stage", () => {
    const s = store(), img = { dataset: { user: "me", stage: "day7", hour: "day", wide: "w" }, src: "", getAttribute() { return this.src; }, setAttribute(_: string, v: string) { this.src = v; } };
    vi.stubGlobal("localStorage", s); vi.stubGlobal("matchMedia", () => ({ matches: false }));
    // As it runs in the page: only its own text
    const show = new Function(`return (${showPicture})`)() as (i: unknown) => void;
    show(img); expect(img.src).toBe("/today/day7-tall-day.webp");
    keepPictures(s, "me", "tall", "x", four);
    show(img); expect(img.src).toBe("data:day");
    vi.unstubAllGlobals();
  });
});

describe("before the World has numbered an entry", () => {
  it("gives it one fixed piece, whatever else is logged", () => {
    const id = "0b6f0c1e-7a53-4f0e-9a3c-2f1d5e8b7c4a";
    expect(pieceFromId(id)).toBe(pieceFromId(id));
    for (let i = 0; i < 200; i++) {
      const piece = pieceFromId(crypto.randomUUID());
      expect(Number.isInteger(piece) && piece >= 0 && piece < 1000).toBe(true);
    }
  });
});
