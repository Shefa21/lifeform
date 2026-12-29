import type { Period } from "./periods";

const ink = "#1F2D27", mist = "#F5F7F2", lichen = "#D8E0CF", river = "#2B6675", marigold = "#DFA126", hibiscus = "#AE3448";

/** `mark` is for bars and shapes. Every pair is contrast-checked in tests. */
export type Paint = { ground: string; text: string; mark: string; shape: string };
export const paints = {
  ink: { ground: ink, text: mist, mark: marigold, shape: hibiscus },
  marigold: { ground: marigold, text: ink, mark: ink, shape: hibiscus },
  hibiscus: { ground: hibiscus, text: mist, mark: mist, shape: marigold },
  river: { ground: river, text: mist, mark: mist, shape: marigold },
  lichen: { ground: lichen, text: ink, mark: hibiscus, shape: river },
} satisfies Record<string, Paint>;
type Name = keyof typeof paints;

// Twelve months, twelve combinations. The first is the cover.
export const monthCombinations: [Name, Name, Name][] = [
  ["river", "lichen", "ink"], ["hibiscus", "ink", "lichen"], ["lichen", "marigold", "river"],
  ["marigold", "river", "lichen"], ["river", "marigold", "hibiscus"], ["hibiscus", "lichen", "river"],
  ["marigold", "hibiscus", "ink"], ["ink", "marigold", "river"], ["lichen", "hibiscus", "marigold"],
  ["marigold", "ink", "hibiscus"], ["ink", "river", "marigold"], ["hibiscus", "marigold", "ink"],
];
const longCombinations: Record<"half" | "year", Name[]> = {
  half: ["marigold", "ink", "hibiscus", "lichen", "river"],
  year: ["ink", "hibiscus", "marigold", "river", "lichen"],
};

export function paintsFor(period: Pick<Period, "kind" | "start">): Paint[] {
  const names = period.kind === "month" ? monthCombinations[Number(period.start.slice(5, 7)) - 1] : longCombinations[period.kind];
  return names.map((n) => paints[n]);
}
