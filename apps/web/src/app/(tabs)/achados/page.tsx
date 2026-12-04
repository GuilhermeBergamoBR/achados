import type { Metadata } from "next";
import { Suspense } from "react";
import { FeedView } from "./feed-view";

export const metadata: Metadata = { title: { absolute: "Achados" } };

export default function FeedPage() {
  // useSearchParams (filtros na URL) exige Suspense no App Router
  return (
    <Suspense>
      <FeedView />
    </Suspense>
  );
}
