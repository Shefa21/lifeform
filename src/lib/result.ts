import { unstable_rethrow } from "next/navigation";

export type Result = { ok: true } | { ok: false; error: string };

export const fail = (error: string): Result => ({ ok: false, error });

export const SIGNED_OUT = "You've been signed out. What you typed is still here. Sign in again in another window, then retry.";
export const NOT_SAVED = "That didn't save. What you typed is still here. Check your connection and try again.";
export const NOT_DELETED = "That didn't delete. Check your connection and try again.";

/**
 * Runs a server action. A dropped connection becomes an ordinary error, so forms keep their text.
 * Actions that finish with a redirect "throw" it, which counts as success.
 */
export async function attempt(action: () => Promise<Result>, onSuccess?: () => void, notDone = NOT_SAVED): Promise<Result> {
  try {
    const result = (await action()) ?? fail(notDone);
    if (result.ok) onSuccess?.();
    return result;
  } catch (error) {
    try {
      unstable_rethrow(error);
    } catch (redirecting) {
      onSuccess?.();
      throw redirecting;
    }
    return fail(notDone);
  }
}
