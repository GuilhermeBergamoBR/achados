import type { Metadata } from "next";
import { Suspense } from "react";
import { ConfirmView } from "./confirm-view";

export const metadata: Metadata = { title: "Confirmando acesso" };

export default function Page() {
  return (
    <Suspense>
      <ConfirmView />
    </Suspense>
  );
}
