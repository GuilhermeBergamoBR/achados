import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export default function TabsLayout({ children }: { children: ReactNode }) {
  return <AppShell variant="tabs">{children}</AppShell>;
}
