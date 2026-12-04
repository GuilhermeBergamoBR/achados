import type { Metadata } from "next";
import { AppHeader } from "@/components/patterns/app-header";
import { PermissionView } from "./permission-view";

export const metadata: Metadata = { title: "Notificações" };

export default function Page() {
  return (
    <>
      <AppHeader title="Notificações" variant="detail" backHref="/configuracao/instalar" />
      <PermissionView />
    </>
  );
}
