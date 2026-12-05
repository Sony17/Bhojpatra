/**
 * POST /api/push/unregister — the mobile apps drop this phone's push token on
 * sign-out and account deletion. Body: { token }.
 *
 * Deletes the row only when it belongs to the signed-in user. Always answers
 * { ok: true } (no session, unknown token or a missing table included), so
 * the app's sign-out never stalls on it.
 */
import { getSessionUser } from "@/lib/auth";
import { deleteUserPushToken, isMissingTable } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (user && token) await deleteUserPushToken(token, user.id);
  } catch (err) {
    if (!isMissingTable(err)) console.error("Failed to unregister push token", err);
  }
  return Response.json({ ok: true });
}
