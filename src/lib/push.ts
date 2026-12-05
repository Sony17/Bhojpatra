/**
 * Mobile-app push notifications (Expo push service).
 *
 * SERVER-ONLY. The Bhojpatra and Bhojpatra Partner apps register an Expo push
 * token through POST /api/push/register; this module looks those tokens up and
 * hands messages to Expo, which relays them to FCM / APNs. No credentials live
 * here — Expo holds them. Set `EXPO_ACCESS_TOKEN` only if "enhanced push
 * security" is turned on in the Expo project.
 *
 * Everything here is best-effort, like booking emails (`bookingNotify.ts`): a
 * push failure is logged and never fails or slows the booking / payment
 * request. Use `queuePush` to run the work after the response is sent. The
 * `push_tokens` table may not exist yet (the DDL is applied by hand); that is
 * logged once and otherwise ignored.
 */
import { after } from "next/server";
import {
  deletePushTokens,
  isMissingTable,
  pushTokensForRole,
  pushTokensForUsers,
  type PushTokenRow,
} from "@/lib/store";

/** The Android notification channels the apps create. */
export type PushChannel = "orders" | "bookings" | "payments" | "offers";

export interface PushMessage {
  title: string;
  body: string;
  /** In-app screen opened when the notification is tapped (e.g. /order/BK-1). */
  url: string;
  channelId: PushChannel;
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Expo accepts at most 100 messages per request. */
const BATCH = 100;
const TIMEOUT_MS = 8000;

let missingTableLogged = false;

function logPushError(what: string, err: unknown): void {
  if (isMissingTable(err)) {
    if (!missingTableLogged) {
      missingTableLogged = true;
      console.warn(
        "[push] push_tokens table does not exist yet — push notifications are off until the DDL in schema.sql is applied.",
      );
    }
    return;
  }
  console.error(`[push] ${what}`, err);
}

/**
 * Run push work after the response is sent (Next `after`), so a slow Expo call
 * never delays a booking or payment. Falls back to a detached promise outside
 * a request scope. Never throws.
 */
export function queuePush(task: () => Promise<void>): void {
  const run = async () => {
    try {
      await task();
    } catch (err) {
      logPushError("queued push failed", err);
    }
  };
  try {
    after(run);
  } catch {
    void run();
  }
}

interface ExpoTicket {
  status?: "ok" | "error";
  message?: string;
  details?: { error?: string };
}

async function deliver(rows: PushTokenRow[], msg: PushMessage): Promise<void> {
  const tokens = [...new Set(rows.map((r) => r.token))];
  if (!tokens.length) return;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const stale: string[] = [];
  for (let i = 0; i < tokens.length; i += BATCH) {
    const chunk = tokens.slice(i, i + BATCH);
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(
        chunk.map((to) => ({
          to,
          title: msg.title,
          body: msg.body,
          data: { url: msg.url },
          channelId: msg.channelId,
          sound: "default",
        })),
      ),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = (await res.json().catch(() => null)) as
      | { data?: ExpoTicket[]; errors?: unknown }
      | null;
    if (!res.ok || !Array.isArray(json?.data)) {
      console.error(`[push] Expo rejected a batch (${res.status})`, json?.errors ?? json);
      continue;
    }
    json.data.forEach((ticket, idx) => {
      if (ticket?.status !== "error") return;
      if (ticket.details?.error === "DeviceNotRegistered") {
        stale.push(chunk[idx]);
      } else {
        console.error(`[push] ticket error: ${ticket.message ?? ticket.details?.error ?? "unknown"}`);
      }
    });
  }
  if (stale.length) await deletePushTokens(stale);
}

/** Push one message to every registered device of these users. Never throws. */
export async function sendPush(userIds: string[], msg: PushMessage): Promise<void> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  try {
    await deliver(await pushTokensForUsers(ids), msg);
  } catch (err) {
    logPushError(`send "${msg.title}" failed`, err);
  }
}

/** Push to every device registered under a role (e.g. "admin"). Never throws. */
export async function sendPushToRole(role: string, msg: PushMessage): Promise<void> {
  try {
    await deliver(await pushTokensForRole(role), msg);
  } catch (err) {
    logPushError(`send "${msg.title}" to ${role} failed`, err);
  }
}
