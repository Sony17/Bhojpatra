"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { useSession, refreshSession, ACCOUNT_LABEL } from "@/lib/session";
import { Button, Card, Field, Input, Badge } from "@/components/ui";

/**
 * "My Profile" — edit the display name (the one place the name is editable),
 * with the login email shown read-only. Saving PATCHes `/api/auth/profile` and
 * then `refreshSession()`s so the header/menu pick up the new name immediately.
 */
export default function ProfileView() {
  const { t } = useLang();
  const session = useSession();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [initialised, setInitialised] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  // Seed the field once the session resolves (children mount after the guard,
  // so this is usually immediate).
  useEffect(() => {
    if (session && !initialised) {
      setName(session.name ?? "");
      setPhone(session.phone ?? "");
      setInitialised(true);
    }
  }, [session, initialised]);

  const savedName = (session?.name ?? "").trim();
  const savedPhone = (session?.phone ?? "").trim();
  const dirty = name.trim() !== savedName || phone.trim() !== savedPhone;

  const displayName =
    name.trim() ||
    savedName ||
    session?.accounts
      .map((a) => t(ACCOUNT_LABEL[a].en, ACCOUNT_LABEL[a].hi))
      .join(" · ") ||
    t("Account", "अकाउंट");
  const initial = displayName.charAt(0).toUpperCase();

  async function save() {
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const d = (await res.json().catch(() => ({}))) as {
        error?: string;
        user?: { phone?: string };
      };
      if (!res.ok) {
        throw new Error(d.error || t("We couldn't save that — please try again.", "सेव नहीं हो पाया — कृपया फिर कोशिश करें।"));
      }
      await refreshSession();
      // The server normalises the phone (drops +91 / spaces) — mirror it so the
      // form isn't left "dirty" against the refreshed session.
      const fresh = (d as { user?: { phone?: string } }).user;
      setPhone(fresh?.phone ?? "");
      setSaved(true);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : t("Something went wrong.", "कुछ गड़बड़ हो गई।"),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card padding="lg" className="space-y-6">
      <div className="flex items-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-maroon text-lg font-semibold text-cream">
          {initial}
        </span>
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-ink">
            {displayName}
          </p>
          <p className="truncate text-sm text-ink-soft">{session?.email}</p>
        </div>
      </div>

      <div className="grid max-w-md grid-cols-1 gap-4">
        <Field label={t("Name", "नाम")} hint={t("Shown across Bhojpatra.", "भोजपत्र पर दिखाया जाता है।")}>
          <Input
            value={name}
            maxLength={80}
            placeholder={t("Your name", "आपका नाम")}
            autoComplete="name"
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
              setError("");
            }}
          />
        </Field>
        <Field
          label={t("Phone", "फ़ोन")}
          hint={t(
            "10-digit mobile — used to reach you about your bookings.",
            "10 अंकों का मोबाइल — आपकी बुकिंग के बारे में संपर्क के लिए।",
          )}
        >
          <Input
            type="tel"
            inputMode="tel"
            value={phone}
            maxLength={16}
            placeholder={t("e.g. 98765 43210", "जैसे 98765 43210")}
            autoComplete="tel"
            onChange={(e) => {
              setPhone(e.target.value);
              setSaved(false);
              setError("");
            }}
          />
        </Field>
        <Field
          label={t("Email", "ईमेल")}
          hint={t("Your login email can't be changed.", "आपका लॉगिन ईमेल बदला नहीं जा सकता।")}
        >
          <Input value={session?.email ?? ""} disabled readOnly />
        </Field>
      </div>

      <div>
        <p className="text-caption font-semibold text-ink">
          {t("Account type", "अकाउंट प्रकार")}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {session?.accounts.map((a) => (
            <Badge key={a} tone="soft">
              {t(ACCOUNT_LABEL[a].en, ACCOUNT_LABEL[a].hi)}
            </Badge>
          ))}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-maroon">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {/* Enabled only once something changed; while the form is clean a
            plain hint says why there's nothing to save. */}
        <Button type="button" onClick={save} loading={saving} disabled={saving || !dirty}>
          {t("Save changes", "बदलाव सेव करें")}
        </Button>
        {saved && !dirty ? (
          <span role="status" className="text-sm font-medium text-ink">
            <span aria-hidden className="text-maroon">✓</span>{" "}
            {t("Saved", "सेव हो गया")}
          </span>
        ) : (
          !dirty && (
            <span className="text-sm text-ink-soft">
              {t(
                "No changes yet — edit your name or phone to save.",
                "अभी कोई बदलाव नहीं — सेव करने के लिए नाम या फ़ोन बदलें।",
              )}
            </span>
          )
        )}
      </div>
    </Card>
  );
}
