import type { Metadata } from "next";
import { Suspense } from "react";
import { WizardView } from "../../wizard-view";

export const metadata: Metadata = { title: "Editar monitoramento" };

export default async function EditMonitorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <WizardView monitorId={id} />
    </Suspense>
  );
}
