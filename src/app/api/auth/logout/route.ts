import { destroySession, getSessionUser } from "@/lib/auth";
import { deletePushTokensForUser, isMissingTable } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  // Signing out also stops mobile-app pushes for this account (the app
  // re-registers its token on the next sign-in). Best-effort: a missing
  // push_tokens table or a DB blip never blocks the sign-out.
  try {
    const user = await getSessionUser();
    if (user) await deletePushTokensForUser(user.id);
  } catch (err) {
    if (!isMissingTable(err)) console.error("Failed to clear push tokens on logout", err);
  }
  await destroySession();
  return Response.json({ ok: true });
}
