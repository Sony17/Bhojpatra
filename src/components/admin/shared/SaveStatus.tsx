import type { SaveState } from "./useSaveAction";

/** Inline result of a Save: in progress, confirmed by the server, or failed. */
export default function SaveStatus({
  state,
  message,
  className = "",
}: {
  state: SaveState;
  message?: string;
  className?: string;
}) {
  if (state === "idle") return null;
  if (state === "error") {
    return (
      <span role="alert" className={`text-xs font-semibold text-maroon ${className}`}>
        Not saved. {message}
      </span>
    );
  }
  return (
    <span
      role="status"
      className={`text-xs font-medium ${state === "saved" ? "text-maroon" : "text-ink-soft"} ${className}`}
    >
      {state === "saving" ? "Saving…" : "Saved ✓"}
    </span>
  );
}
