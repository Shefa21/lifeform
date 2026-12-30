// How Today looks: which light, which stage of the valley, and how large the words are. Only looks, never numbers to read.
export type Hour = "morning" | "day" | "evening" | "night";
export const HOURS: Hour[] = ["morning", "day", "evening", "night"];
/** The light of the user's own clock. */
export const hourOf = (hour: number): Hour => (hour >= 5 && hour < 9 ? "morning" : hour >= 9 && hour < 17 ? "day" : hour >= 17 && hour < 20 ? "evening" : "night");

/** The pictures that come with the app, and from how many entries each one fits. */
const STAGES: [from: number, name: string][] = [[1400, "day365"], [500, "day180"], [100, "day31"], [16, "day7"], [1, "day1"], [0, "empty"]];
export const stageOf = (entries: number) => STAGES.find(([from]) => entries >= from)?.[1] ?? "empty";

/** Bangla needs a little more room between lines. */
export const isBangla = (text: string) => (text.match(/[\u0980-\u09ff]/g)?.length ?? 0) > text.length / 4;

const letters = (word: string) => [...new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(word)].length;
/** Which book, chair or plant an entry gets before the World has numbered it: always the same one for the same entry. */
export const pieceFromId = (id: string) => parseInt(id.slice(-6), 16) % 1000;

/** The width of the longest word, in parts of the letter size. Bangla letters are wider. */
export const longestWord = (text: string) => Math.max(...text.split(/\s+/).map((w) => letters(w) * (isBangla(w) ? 0.74 : 0.52)));
/**
 * Short sentences on a quiet day are the largest. Long ones, and full days, get smaller but never small. In rem, for a phone.
 * The longest word must fit beside its object: a word is never broken to make it larger.
 */
export function sizeFor(text: string, entries: number): number {
  const length = text.length, longest = longestWord(text);
  const sizes = entries === 1 ? [3, 2.5, 2.05, 1.6] : entries < 5 ? [2.2, 1.95, 1.65, 1.4] : [1.8, 1.62, 1.42, 1.26];
  return Math.max(1.2, Math.min(sizes[length <= 42 ? 0 : length <= 84 ? 1 : length <= 150 ? 2 : 3], Math.round(1250 / longest) / 100));
}
