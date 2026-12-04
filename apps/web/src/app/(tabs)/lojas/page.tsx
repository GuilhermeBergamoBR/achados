import type { Metadata } from "next";
import { Suspense } from "react";
import { StoresView } from "./stores-view";

export const metadata: Metadata = { title: "Lojas e sites" };

export default function StoresPage() {
  return (
    <Suspense>
      <StoresView />
    </Suspense>
  );
}
