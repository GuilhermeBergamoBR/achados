import type { Metadata } from "next";
import { OfferDetailView } from "./offer-detail-view";

export const metadata: Metadata = { title: "Detalhe do achado" };

export default async function OfferDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OfferDetailView id={id} />;
}
