import type { Metadata } from "next";
import { Suspense } from "react";
import { HouseholdSetupView } from "./household-setup-view";

export const metadata: Metadata = { title: "Sua casa" };

export default function Page() {
  return (
    <Suspense>
      <HouseholdSetupView />
    </Suspense>
  );
}
