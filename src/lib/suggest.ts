export type PastActivity = {
  text: string;
  category_id: string;
  minutes: number | null;
  goal_id: string | null;
};

const normalise = (text: string) => text.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * The latest similar activity, where `past` is newest first.
 * Best match wins: the same text, then a longer text that starts with what was typed,
 * then a shorter one that what was typed starts with ("walk" for "walk to the river").
 */
export function suggest(text: string, past: PastActivity[]): PastActivity | null {
  const typed = normalise(text);
  if (typed.length < 2) return null;
  const all = past.map((activity) => ({ activity, name: normalise(activity.text) }));
  const match =
    all.find((p) => p.name === typed) ??
    (typed.length >= 3 ? all.find((p) => p.name.startsWith(typed)) : undefined) ??
    all.find((p) => p.name.length >= 3 && typed.startsWith(`${p.name} `));
  return match?.activity ?? null;
}
