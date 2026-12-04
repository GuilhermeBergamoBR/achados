"use client";

import { SerwistProvider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";

/** Registra o service worker em produção (em dev o cache atrapalharia o recarregamento). */
export function ServiceWorker({ children }: { children: ReactNode }) {
  return (
    <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DISABLE_SW === "1"}>
      {children}
    </SerwistProvider>
  );
}
