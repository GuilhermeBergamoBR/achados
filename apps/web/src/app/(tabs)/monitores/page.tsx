import type { Metadata } from "next";
import { MonitorsView } from "./monitors-view";

export const metadata: Metadata = { title: "Monitoramentos" };

export default function MonitorsPage() {
  return <MonitorsView />;
}
