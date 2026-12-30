// Stands in for saving. Nothing leaves this page.
import type { ActivityInput } from "@/lib/schemas";
import type { Result } from "@/lib/result";

export async function saveActivity(input: ActivityInput): Promise<Result> {
  await new Promise((r) => setTimeout(r, 250));
  if (!navigator.onLine) throw new TypeError("offline");
  dispatchEvent(new CustomEvent("kept", { detail: input }));
  return { ok: true };
}
export const deleteActivity = async (): Promise<Result> => ({ ok: true });
export const setTimeZone = async (): Promise<Result> => ({ ok: true });
