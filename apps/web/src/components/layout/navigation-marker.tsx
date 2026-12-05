"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Marca o documento depois da primeira troca de tela, para animar só as navegações (não a primeira carga). */
export function NavigationMarker() {
  const path = usePathname();
  const first = useRef(path);
  useEffect(() => {
    if (path !== first.current) document.documentElement.dataset.navigated = "1";
  }, [path]);
  return null;
}
