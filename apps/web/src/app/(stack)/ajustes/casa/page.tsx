import type { Metadata } from "next";
import { HouseholdView } from "./household-view";

export const metadata: Metadata = { title: "Casa e dispositivos" };

export default function HouseholdPage() {
  return <HouseholdView />;
}
