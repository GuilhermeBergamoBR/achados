import type { Metadata } from "next";
import { OnboardingView } from "./onboarding-view";

export const metadata: Metadata = { title: "Vamos começar" };

export default function OnboardingPage() {
  return <OnboardingView />;
}
