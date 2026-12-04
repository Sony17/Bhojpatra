"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Input } from "./Input";
import { cn } from "./cn";

/** Eye / eye-off glyph for the visibility toggle (stroke = currentColor). */
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {off ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.4 5.2A9.6 9.6 0 0 1 12 5c5 0 9 4.5 9 7-.4 1-1.2 2.1-2.3 3.1M6.1 6.1C3.9 7.4 2.4 9.6 2 12c.5 1.4 2 3.2 4 4.4A9.3 9.3 0 0 0 12 19c1 0 1.9-.1 2.8-.4" />
        </>
      ) : (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

/**
 * Password field with a show/hide (eye) toggle. Same control styling as
 * `Input`; the toggle is a 48px touch target inside the right edge. Pass
 * `showLabel` / `hideLabel` for the toggle's accessible name (bilingual pages
 * hand in their `t(...)` strings).
 */
export default function PasswordInput({
  className,
  error,
  showLabel = "Show password",
  hideLabel = "Hide password",
  ...rest
}: {
  error?: boolean;
  showLabel?: string;
  hideLabel?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        {...rest}
        error={error}
        type={visible ? "text" : "password"}
        className={cn("pr-12", className)}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? hideLabel : showLabel}
        aria-pressed={visible}
        className="focus-ring absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-control text-ink-soft transition-colors duration-200 hover:text-maroon"
      >
        <EyeIcon off={visible} />
      </button>
    </div>
  );
}
