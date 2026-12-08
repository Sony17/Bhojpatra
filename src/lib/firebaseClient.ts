"use client";

/**
 * Browser-side Firebase, used only for Phone (mobile OTP) sign-in. Google sends
 * and checks the SMS under its own DLT registration; we then trade the Firebase
 * ID token for a normal Bhojpatra session at /api/auth/phone-login.
 */
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { firebaseWebConfig } from "@/lib/firebaseConfig";

export function firebaseAuth(): Auth {
  const app = getApps().length ? getApp() : initializeApp(firebaseWebConfig);
  const auth = getAuth(app);
  auth.useDeviceLanguage(); // SMS + reCAPTCHA in the phone's language
  return auth;
}
