import type { Metadata } from "next";
import { Suspense } from "react";
import { WizardView } from "../wizard-view";

export const metadata: Metadata = { title: "Novo monitoramento" };

export default function NewMonitorPage() {
  return (
    <Suspense>
      <WizardView monitorId={null} />
    </Suspense>
  );
}
