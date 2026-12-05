/**
 * POST /api/push/register — the mobile apps register this phone's Expo push
 * token after sign-in.
 *
 * Body: { token: "ExponentPushToken[…]", platform: "android" | "ios",
 *         role?: string (hint only, ignored), app?: "bhojpatra" | "bhojpatra-partner" }
 *
 * The owner (user id + role) always comes from the session, never the body.
 * A token already registered to another account (a shared phone) moves to
 * this one. Until the `push_tokens` table exists this answers 503, which the
 * apps ignore (they retry on the next sign-in).
 */
import { getSessionUser } from "@/lib/auth";
import { isMissingTable, upsertPushToken } from "@/lib/store";

export const dynamic = "force-dynamic";

const TOKEN_RE = /^Expo(nent)?PushToken\[.+\]$/;
const PLATFORMS = new Set(["android", "ios"]);
const APPS = new Set(["bhojpatra", "bhojpatra-partner"]);

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  const platform = typeof body.platform === "string" ? body.platform.trim() : "";
  if (!TOKEN_RE.test(token) || token.length > 256) {
    return Response.json({ error: "Invalid push token." }, { status: 400 });
  }
  if (!PLATFORMS.has(platform)) {
    return Response.json({ error: "Invalid platform." }, { status: 400 });
  }
  const rawApp = typeof body.app === "string" ? body.app.trim() : "";
  const app = APPS.has(rawApp)
    ? rawApp
    : user.role === "customer"
      ? "bhojpatra"
      : "bhojpatra-partner";

  try {
    await upsertPushToken({ token, userId: user.id, role: user.role, app, platform });
  } catch (err) {
    if (isMissingTable(err)) {
      console.warn("[push] register skipped: push_tokens table does not exist yet");
      return Response.json(
        { error: "Push notifications aren't available yet." },
        { status: 503 },
      );
    }
    console.error("Failed to register push token", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }

  return Response.json({ ok: true });
}
