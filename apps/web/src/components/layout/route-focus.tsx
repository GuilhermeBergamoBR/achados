"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Em navegação client-side, leva o foco ao h1 da nova tela (leitores de tela anunciam a página)
 * sem rolar. No primeiro carregamento, não mexe no foco.
 */
export function RouteFocus() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const h = document.querySelector<HTMLElement>("[data-route-focus]");
    h?.focus({ preventScroll: true });
  }, [path]);
  return null;
}
