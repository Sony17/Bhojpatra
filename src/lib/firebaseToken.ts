/**
 * Server-side check of a Firebase Auth ID token (from Phone sign-in).
 *
 * Firebase signs ID tokens with Google's rotating keys; verifying them needs
 * only the public JWKS + the project ID — no service-account secret. Rules per
 * https://firebase.google.com/docs/auth/admin/verify-id-tokens (third-party
 * JWT library section). Server-only.
 */
import { createRemoteJWKSet, jwtVerify } from "jose";

const JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

/** A phone sign-in must be this fresh to open a Bhojpatra session. */
const MAX_AUTH_AGE_SEC = 10 * 60;

export function firebaseProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    ""
  );
}

/** Verify the token; returns the E.164 phone it proves (e.g. "+919876543210"). */
export async function verifyFirebasePhoneToken(idToken: string): Promise<string> {
  const projectId = firebaseProjectId();
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not set.");
  const { payload } = await jwtVerify(idToken, JWKS, {
    algorithms: ["RS256"],
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });
  if (typeof payload.sub !== "string" || !payload.sub) {
    throw new Error("Token has no subject.");
  }
  const authTime = Number(payload.auth_time);
  const now = Math.floor(Date.now() / 1000);
  if (!authTime || authTime > now + 60 || now - authTime > MAX_AUTH_AGE_SEC) {
    throw new Error("Phone sign-in is too old — verify again.");
  }
  const phone = payload.phone_number;
  if (typeof phone !== "string" || !phone) {
    throw new Error("Token carries no verified phone number.");
  }
  return phone;
}
