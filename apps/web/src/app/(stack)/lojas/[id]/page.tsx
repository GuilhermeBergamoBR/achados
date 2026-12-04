import type { Metadata } from "next";
import { StoreDetailView } from "./store-detail-view";

export const metadata: Metadata = { title: "Detalhes da fonte" };

export default async function StoreDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StoreDetailView id={id} />;
}
