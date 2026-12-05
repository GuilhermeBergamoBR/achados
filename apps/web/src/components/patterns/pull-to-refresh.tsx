"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

const THRESHOLD = 72;
const MAX = 110;

/**
 * Puxar para atualizar (plano §6). Só com toque e com a página no topo; o botão "Atualizar" continua
 * sendo a alternativa acessível (teclado, leitor de tela). Desativa o "puxar" nativo do navegador na página.
 */
export function PullToRefresh({ onRefresh, disabled }: { onRefresh: () => Promise<unknown>; disabled?: boolean }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const start = useRef<number | null>(null);
  const cb = useRef(onRefresh);
  cb.current = onRefresh;

  useEffect(() => {
    if (disabled) return;
    const html = document.documentElement;
    const prev = html.style.overscrollBehaviorY;
    html.style.overscrollBehaviorY = "contain";
    let current = 0;
    const onStart = (e: TouchEvent) => {
      start.current = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0]!.clientY : null;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current == null) return;
      const dy = e.touches[0]!.clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) {
        current = 0;
        setPull(0);
        return;
      }
      current = Math.min(MAX, dy * 0.5);
      setPull(current);
    };
    const onEnd = async () => {
      const reached = current >= THRESHOLD;
      start.current = null;
      current = 0;
      setPull(0);
      if (!reached) return;
      setBusy(true);
      try {
        await cb.current();
      } finally {
        setBusy(false);
      }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      html.style.overscrollBehaviorY = prev;
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [disabled]);

  const visible = pull > 4 || busy;
  const ready = pull >= THRESHOLD;
  return (
    <div aria-hidden data-testid="pull-indicator" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+8px)] z-30 flex justify-center" style={{ transform: `translateY(${busy ? 24 : pull * 0.6}px)`, opacity: visible ? 1 : 0 }}>
      <span className={cn("flex size-10 items-center justify-center rounded-full border border-border bg-surface shadow-md", ready || busy ? "text-primary" : "text-text-secondary")}>
        <RefreshCw size={20} strokeWidth={2} className={busy ? "motion-safe:animate-spin" : ""} style={busy ? undefined : { transform: `rotate(${pull * 3}deg)` }} />
      </span>
    </div>
  );
}
