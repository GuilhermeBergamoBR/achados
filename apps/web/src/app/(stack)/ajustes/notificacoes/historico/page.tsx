import type { Metadata } from "next";
import { HistoryView } from "./history-view";

export const metadata: Metadata = { title: "Histórico de notificações" };

export default function HistoryPage() {
  return <HistoryView />;
}
