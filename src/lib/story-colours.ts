import type { Period } from "./periods";

// The valley's own colours: its water at night and by day, its lanterns, its embers and its first light.
const night = "#131B25", lake = "#1F5A5E", lamp = "#F4BD6E", ember = "#A5362F", dawn = "#EBC4AE", paper = "#F7F1E5", dark = "#23150F";

/** `mark` is for bars. `name` is the same colour as light, for a title on dark water. Every pair is contrast-checked in tests. */
export type Paint = { ground: string; text: string; mark: string; name: string };
export const paints = {
  night: { ground: night, text: paper, mark: lamp, name: paper },
  lamp: { ground: lamp, text: dark, mark: dark, name: lamp },
  ember: { ground: ember, text: paper, mark: "#FFD9A0", name: "#FF9F82" },
  lake: { ground: lake, text: paper, mark: lamp, name: "#8ED3CF" },
  dawn: { ground: dawn, text: dark, mark: ember, name: dawn },
} satisfies Record<string, Paint>;
type Name = keyof typeof paints;

// Twelve months, twelve combinations. The first is the cover.
export const monthCombinations: [Name, Name, Name][] = [
  ["lake", "dawn", "night"], ["ember", "night", "dawn"], ["dawn", "lamp", "lake"],
  ["lamp", "lake", "dawn"], ["lake", "lamp", "ember"], ["ember", "dawn", "lake"],
  ["lamp", "ember", "night"], ["night", "lamp", "lake"], ["dawn", "ember", "lamp"],
  ["lamp", "night", "ember"], ["night", "lake", "lamp"], ["ember", "lamp", "night"],
];
const longCombinations: Record<"half" | "year", Name[]> = {
  half: ["lamp", "night", "ember", "dawn", "lake"],
  year: ["night", "ember", "lamp", "lake", "dawn"],
};

export function paintsFor(period: Pick<Period, "kind" | "start">): Paint[] {
  const names = period.kind === "month" ? monthCombinations[Number(period.start.slice(5, 7)) - 1] : longCombinations[period.kind];
  return names.map((n) => paints[n]);
}
