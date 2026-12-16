/**
 * Customer feedback store (platform experience + how they heard of us).
 * Written by POST /api/feedback from the website and the mobile apps; read in
 * the admin Inbox → Feedback tab. The table is created on first use.
 */
import { randomUUID } from "crypto";
import { createStore, ensureStoreTable } from "@/lib/store";
import type { FeedbackRecord } from "@/lib/feedbackOptions";

const store = createStore<FeedbackRecord>({ table: "feedback", idField: "id" });

export function newFeedbackId(): string {
  return `FB-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export async function saveFeedback(record: FeedbackRecord): Promise<void> {
  await ensureStoreTable("feedback");
  await store.upsert(record);
}

/** Newest first. */
export async function readFeedback(): Promise<FeedbackRecord[]> {
  await ensureStoreTable("feedback");
  const rows = await store.list();
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
