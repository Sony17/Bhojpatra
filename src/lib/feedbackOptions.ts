/**
 * Feedback form vocabulary, shared by the website form, the admin view and the
 * API's validation. Client-safe (no server imports). The mobile apps send the
 * same English `value` strings; anything outside these lists is rejected.
 */

/** "How did you hear about Bhojpatra?" — `value` is what gets stored. */
export const HEARD_FROM: { value: string; en: string; hi: string }[] = [
  { value: "Google search", en: "Google search", hi: "Google सर्च" },
  { value: "Instagram", en: "Instagram", hi: "Instagram" },
  { value: "Facebook", en: "Facebook", hi: "Facebook" },
  { value: "WhatsApp", en: "WhatsApp", hi: "WhatsApp" },
  { value: "YouTube", en: "YouTube", hi: "YouTube" },
  { value: "Friend or family", en: "Friend or family", hi: "दोस्त या परिवार" },
  { value: "Caterer or venue", en: "A caterer or venue", hi: "कैटरर या वेन्यू" },
  { value: "Attended an event", en: "At an event I attended", hi: "किसी इवेंट में" },
  { value: "Other", en: "Other", hi: "अन्य" },
];

export const HEARD_FROM_VALUES = HEARD_FROM.map((h) => h.value);

/** Platform-experience scale, 1 (worst) to 5 (best). */
export const RATING_LABELS: Record<number, { en: string; hi: string }> = {
  1: { en: "Poor", hi: "खराब" },
  2: { en: "Needs work", hi: "सुधार चाहिए" },
  3: { en: "Okay", hi: "ठीक-ठाक" },
  4: { en: "Good", hi: "अच्छा" },
  5: { en: "Excellent", hi: "बेहतरीन" },
};

/** Where the feedback was sent from. */
export const FEEDBACK_SOURCES = ["web", "android", "ios"] as const;
export type FeedbackSource = (typeof FEEDBACK_SOURCES)[number];

export const FEEDBACK_MESSAGE_MAX = 2000;

export interface FeedbackRecord {
  id: string;
  createdAt: string; // ISO
  /** Platform experience, 1–5. */
  rating: number;
  /** One of HEARD_FROM_VALUES. */
  heardFrom: string;
  /** Free text when heardFrom is "Other". */
  heardFromOther?: string;
  message?: string;
  source: FeedbackSource;
  /** App version when sent from the mobile apps. */
  appVersion?: string;
  /** From the session when signed in, else whatever the visitor typed. */
  userId?: string;
  name?: string;
  email?: string;
  role?: string;
}
