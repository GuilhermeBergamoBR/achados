import type { Metadata } from "next";
import { DigestView } from "./digest-view";

export const metadata: Metadata = { title: "Seu resumo" };

export default async function DigestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DigestView id={id} />;
}
