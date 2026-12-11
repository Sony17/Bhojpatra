"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAdminSession, loginAdmin } from "@/lib/adminAuth";
import BrandIcon from "@/components/BrandIcon";
import CreamLogo from "@/components/CreamLogo";
import { Button, controlClass } from "@/components/ui";

const inputClass = controlClass;

/** `?next=` when it is an admin page on this site (never `//host`, `/\\host`
 *  or the login page itself), else the dashboard. Set by the auth proxy and the
 *  admin shell so a deep link survives signing in. */
function adminNextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  const safe =
    next.startsWith("/admin/") &&
    !next.includes("\\") &&
    !next.startsWith("/admin/login");
  return safe ? next : "/admin/dashboard";
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already signed in → skip straight to the dashboard.
  const admin = useAdminSession();
  useEffect(() => {
    if (admin) router.replace(adminNextPath());
  }, [admin, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    const result = await loginAdmin(email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? "Invalid email or password.");
      return;
    }
    // Full navigation: a client push can replay a prefetched →/login redirect.
    window.location.assign(adminNextPath());
  }

  return (
    // Brand surface: the same maroon + cream-logo treatment as the admin rail,
    // so the sign-in screen reads as Bhojpatra before the panel loads.
    <div className="flex min-h-screen flex-col items-center justify-center bg-maroon px-4 py-12 text-ink">
      <div className="mb-8 flex flex-col items-center text-center">
        <CreamLogo className="h-14 w-[222px]" />
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.25em] text-cream">
          Platform Control
        </p>
      </div>
      <div className="w-full max-w-sm rounded-card border border-cream bg-white p-7 shadow-card sm:p-8">
        <header className="mb-7 text-center">
          <BrandIcon className="mx-auto mb-3 h-12 w-12 bg-maroon" />
          <h1 className="font-display text-2xl text-maroon">Admin Login</h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            Sign in to access the control panel.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm text-ink-soft">
              Email Address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm text-ink-soft">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Enter your password"
                className={`${inputClass} pr-16`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="focus-ring absolute inset-y-0 right-0 flex items-center px-3 text-sm font-medium text-maroon hover:underline"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-control border border-maroon/30 bg-maroon/5 px-3 py-2 text-sm text-maroon">
              {error}
            </p>
          )}

          <Button type="submit" loading={submitting} size="lg" fullWidth className="mt-1">
            Log In
          </Button>
        </form>
      </div>
      <p className="mt-6 text-xs text-cream">
        Authorised Bhojpatra staff only.
      </p>
    </div>
  );
}
