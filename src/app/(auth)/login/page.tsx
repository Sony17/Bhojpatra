import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import AlreadySignedIn from "@/components/auth/AlreadySignedIn";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Log In — Bhojpatra",
  description: "Log in to your Bhojpatra account to manage your celebrations.",
  robots: { index: false },
};

// Mirrors DASHBOARD_PATH in lib/session — that module is "use client", so its
// values aren't readable from this server component.
const HOME_FOR_ROLE: Record<string, string> = {
  customer: "/bookings",
  vendor: "/vendor/dashboard",
  partner: "/partner/dashboard",
  admin: "/admin/dashboard",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // A visitor who is already signed in has nothing to do here — forward them
  // to their role's dashboard (or the gate's safe `?next=` path). Rendered as a
  // client hand-off rather than a server `redirect()`, which throws during
  // render and trips the React 19.2 dev-overlay crash. A DB hiccup just shows
  // the form, as before.
  const user = await getSessionUser().catch(() => null);
  if (user) {
    const next = (await searchParams).next;
    const safeNext =
      typeof next === "string" &&
      next.startsWith("/") &&
      !next.startsWith("//") &&
      !next.startsWith("/login")
        ? next
        : "";
    const home = HOME_FOR_ROLE[user.role] ?? "/dashboard";
    return <AlreadySignedIn to={safeNext || home} />;
  }
  return <AuthForm mode="login" />;
}
