import type { Metadata } from "next";
import { HealthView } from "./health-view";

export const metadata: Metadata = { title: "Saúde do sistema" };

export default function HealthPage() {
  return <HealthView />;
}
