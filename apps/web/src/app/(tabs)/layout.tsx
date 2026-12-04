import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { AuthGate } from "@/components/layout/auth-gate";

export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell variant="tabs">
      <AuthGate>{children}</AuthGate>
    </AppShell>
  );
}
