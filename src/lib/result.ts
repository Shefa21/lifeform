import { unstable_rethrow } from "next/navigation";

export type Result = { ok: true } | { ok: false; error: string };

export const fail = (error: string): Result => ({ ok: false, error });

export const SIGNED_OUT = "You've been signed out. What you typed is still here. Sign in again in another window, then retry.";
export const NOT_SAVED = "That didn't save. What you typed is still here. Check your connection and try again.";

/**
 * Runs a server action. A dropped connection becomes an ordinary error, so forms keep their text.
 * Actions that finish with a redirect "throw" it, which counts as success.
 */
export async function attempt(action: () => Promise<Result>, onSuccess?: () => void): Promise<Result> {
  try {
    const result = (await action()) ?? fail(NOT_SAVED);
    if (result.ok) onSuccess?.();
    return result;
  } catch (error) {
    try {
      unstable_rethrow(error);
    } catch (redirecting) {
      onSuccess?.();
      throw redirecting;
    }
    return fail(NOT_SAVED);
  }
}
