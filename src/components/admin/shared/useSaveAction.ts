"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { describeSaveError, OFFLINE_SAVE_MESSAGE } from "@/lib/saveErrors";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Runs an admin write and tracks its real outcome: "Saved" only appears once
 * the server confirms, and a failure keeps a readable message on screen.
 * Returns whether the write succeeded so callers can keep their draft on
 * failure.
 */
export function useSaveAction() {
  const [state, setState] = useState<SaveState>("idle");
  const [message, setMessage] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(async (write: () => Promise<unknown>): Promise<boolean> => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setState("error");
      setMessage(OFFLINE_SAVE_MESSAGE);
      return false;
    }
    setState("saving");
    setMessage("");
    try {
      await write();
      if (alive.current) setState("saved");
      return true;
    } catch (err) {
      if (alive.current) {
        setState("error");
        setMessage(describeSaveError(err));
      }
      return false;
    }
  }, []);

  /** Clear a stale "Saved" / error once the admin edits again. */
  const reset = useCallback(() => {
    setState("idle");
    setMessage("");
  }, []);

  return { state, message, run, reset, saving: state === "saving" };
}
