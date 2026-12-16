import type { Metadata } from "next";
import PublicShell from "@/components/app/PublicShell";
import FeedbackForm from "@/components/feedback/FeedbackForm";

export const metadata: Metadata = {
  title: "Feedback",
  description:
    "Tell us how Bhojpatra is working for you: rate your experience and let us know how you heard about us.",
};

export default function FeedbackPage() {
  return (
    <PublicShell detail chat={false}>
      <FeedbackForm />
    </PublicShell>
  );
}
