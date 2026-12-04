import type { Metadata } from "next";
import { OfferDetailView } from "./offer-detail-view";

export const metadata: Metadata = { title: "Detalhe do achado" };

export default async function OfferDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fb?: string }> }) {
  const { id } = await params;
  const { fb } = await searchParams;
  // ?fb= vem dos botões 👍/👎 da notificação (Android/desktop): o service worker não tem a sessão
  return <OfferDetailView id={id} feedbackFromPush={fb === "like" || fb === "dislike" ? fb : null} />;
}
