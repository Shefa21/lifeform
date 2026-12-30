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
 * Minutes come only from the same text. A similar one may have taken a very different time.
 */
export function suggest(text: string, past: PastActivity[]): PastActivity | null {
  const typed = normalise(text);
  if (typed.length < 2) return null;
  const all = past.map((activity) => ({ activity, name: normalise(activity.text) }));
  const same = all.find((p) => p.name === typed);
  if (same) return same.activity;
  const similar =
    (typed.length >= 3 ? all.find((p) => p.name.startsWith(typed)) : undefined) ??
    all.find((p) => p.name.length >= 3 && typed.startsWith(`${p.name} `));
  return similar ? { ...similar.activity, minutes: null } : null;
}
