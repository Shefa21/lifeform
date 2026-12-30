export const MAX_MINUTES = 1440;

/** Empty means "not given" (null). Anything that isn't a whole number from 1 to 1440 is invalid. */
export function parseMinutes(input: string): number | null | "invalid" {
  const latin = input.trim().replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
  if (latin === "") return null;
  if (!/^\d{1,5}$/.test(latin)) return "invalid";
  const minutes = Number(latin);
  return minutes >= 1 && minutes <= MAX_MINUTES ? minutes : "invalid";
}

const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

/** "45 minutes", "3 hours 20 minutes" */
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return plural(minutes, "minute");
  return minutes === 0 ? plural(hours, "hour") : `${plural(hours, "hour")} ${plural(minutes, "minute")}`;
}

/** "45m", "2h", "1h 30m". For small places where the time must stay on one line. */
export function shortMinutes(total: number): string {
  const hours = Math.floor(total / 60), minutes = total % 60;
  return [hours ? `${hours}h` : "", minutes || !hours ? `${minutes}m` : ""].filter(Boolean).join(" ");
}

export function countActivities(n: number): string {
  return n === 1 ? "1 activity" : `${n.toLocaleString("en-US")} activities`;
}
