import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { AuthGate } from "@/components/layout/auth-gate";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <AppShell variant="stack">
      <AuthGate>{children}</AuthGate>
    </AppShell>
  );
}
