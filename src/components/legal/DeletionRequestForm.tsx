"use client";

import { useState, type FormEvent } from "react";
import { Button, Field, Input, Textarea } from "@/components/ui";

/**
 * Web account-deletion request (for people without the app). Files the
 * request through POST /api/contact, so it lands in the admin Inbox. The
 * phone is optional there for "Account deletion" subjects; the email is the
 * account to delete.
 */
export default function DeletionRequestForm() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const reason = String(data.get("reason") ?? "").trim();
    setError("");
    if (!name || !email) {
      setError("Please enter your name and the email address of your account.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          ...(phone ? { phone } : {}),
          subject: "Account deletion request (website)",
          message: [
            "Please delete my Bhojpatra account and personal data.",
            `Account email: ${email}`,
            ...(phone ? [`Phone: ${phone}`] : []),
            ...(reason ? [`Reason: ${reason}`] : []),
            "Requested from www.bhojpatra.co.in/delete-account.",
          ].join("\n"),
        }),
      });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(json?.error ?? "Something went wrong. Please try again.");
        return;
      }
      setDone(true);
    } catch {
      setError("Your request didn't go through — please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="rounded-control border border-maroon/20 bg-cream/40 p-4">
        <p className="font-semibold text-ink">Deletion request received</p>
        <p className="text-body mt-1 text-ink/70">
          Our team will verify it and delete your account within 7 days, and email you when it&apos;s done.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Field label="Your name" htmlFor="del-name" required>
        <Input id="del-name" name="name" autoComplete="name" required />
      </Field>
      <Field
        label="Account email"
        htmlFor="del-email"
        required
        hint="The email you sign in to Bhojpatra with."
      >
        <Input id="del-email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Mobile number" htmlFor="del-phone" hint="Optional — helps us verify it's you.">
        <Input
          id="del-phone"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          placeholder="98XXXXXXXX"
        />
      </Field>
      <Field label="Reason" htmlFor="del-reason" hint="Optional.">
        <Textarea id="del-reason" name="reason" maxLength={500} />
      </Field>
      {error && (
        <p role="alert" className="text-caption font-medium text-maroon">
          {error}
        </p>
      )}
      <Button type="submit" loading={submitting} fullWidth>
        Request account deletion
      </Button>
    </form>
  );
}
