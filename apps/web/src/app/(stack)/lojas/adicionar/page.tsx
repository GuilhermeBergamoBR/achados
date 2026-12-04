import type { Metadata } from "next";
import { AddSiteView } from "./add-site-view";

export const metadata: Metadata = { title: "Adicionar site" };

export default function AddSitePage() {
  return <AddSiteView />;
}
