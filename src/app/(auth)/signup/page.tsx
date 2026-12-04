import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Sign Up — Bhojpatra",
  description: "Create a Bhojpatra account to book your next feast.",
  robots: { index: false },
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
