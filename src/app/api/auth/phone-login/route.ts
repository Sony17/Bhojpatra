import { listUsers, saveUser, toPublicUser } from "@/lib/users";
import { createSession } from "@/lib/auth";
import { firebaseProjectId, verifyFirebasePhoneToken } from "@/lib/firebaseToken";
import { matchAccountByPhone } from "@/lib/phoneLogin";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/phone-login { idToken }
 *
 * The browser proves it owns a mobile number with Firebase Phone Auth (Google
 * sends + checks the OTP), then hands us the Firebase ID token. We verify it
 * and open a normal Bhojpatra session for the one account with that number.
 * Saying "no account" here leaks nothing: the caller already proved they own
 * the number.
 */
export async function POST(request: Request) {
  if (!firebaseProjectId()) {
    return Response.json(
      { error: "Mobile OTP login isn't available right now. Please log in with email." },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  const idToken = typeof body.idToken === "string" ? body.idToken : "";
  if (!idToken) {
    return Response.json({ error: "Missing verification token." }, { status: 400 });
  }

  let phone: string;
  try {
    phone = await verifyFirebasePhoneToken(idToken);
  } catch (err) {
    console.warn("Phone login: token rejected", err);
    return Response.json(
      { error: "We couldn't verify your number. Please request a new code." },
      { status: 401 },
    );
  }

  const match = matchAccountByPhone(await listUsers(), phone);
  if (match.kind === "none") {
    return Response.json(
      {
        error:
          "No Bhojpatra account uses this mobile number. Log in with email and add it in My Profile, or create an account.",
      },
      { status: 404 },
    );
  }
  if (match.kind === "many") {
    return Response.json(
      {
        error:
          "This mobile number is on more than one account. Please log in with your email instead.",
      },
      { status: 409 },
    );
  }

  const user = match.user;
  try {
    user.phoneVerifiedAt = new Date().toISOString();
    await saveUser(user);
    await createSession(user);
  } catch (err) {
    console.error("Phone login failed", err);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
  return Response.json({ user: toPublicUser(user) });
}
