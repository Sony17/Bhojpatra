/**
 * Shared wording + helpers for admin writes, so every Save button reports a
 * failure the same way instead of pretending it worked.
 */

export const OFFLINE_SAVE_MESSAGE =
  "You're offline, so this wasn't saved. Reconnect and press Save again.";

/** `fetch` rejects with a TypeError only when the request never got an answer
 *  (offline, DNS, connection reset). Browsers word it differently, so test the
 *  type rather than the message. */
export function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError;
}

/** Best human message for a failed write response. */
export async function saveErrorMessage(res: Response): Promise<string> {
  if (res.status === 401 || res.status === 403) {
    return "Your admin session has expired. Sign in again, then press Save.";
  }
  const json = (await res.json().catch(() => null)) as { error?: unknown } | null;
  if (json && typeof json.error === "string" && json.error.trim()) return json.error;
  if (res.status === 413) return "That's too large to save. Try a smaller image.";
  return "Couldn't save. Please try again.";
}

/** Turn anything thrown by a save into a message for the admin. */
export function describeSaveError(err: unknown): string {
  if (isNetworkError(err)) return OFFLINE_SAVE_MESSAGE;
  if (err instanceof Error && err.message) return err.message;
  return "Couldn't save. Please try again.";
}
