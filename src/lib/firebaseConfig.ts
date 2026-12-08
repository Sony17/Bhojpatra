/**
 * Firebase web config (public by design) for Phone / mobile-OTP sign-in.
 * Kept free of the Firebase SDK so checking `isPhoneLoginEnabled()` doesn't
 * pull the SDK into the login page bundle — the OTP panel loads it lazily.
 */
export const firebaseWebConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function isPhoneLoginEnabled(): boolean {
  const c = firebaseWebConfig;
  return Boolean(c.apiKey && c.authDomain && c.projectId && c.appId);
}
