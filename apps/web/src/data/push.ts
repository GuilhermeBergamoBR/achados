"use client";

import { useCallback, useEffect, useState } from "react";
import { detectPlatform, isStandalone, pushSupport, type Platform, type PushSupport } from "@/lib/platform";

export interface PushEnv {
  platform: Platform;
  support: PushSupport;
  permission: NotificationPermission | "unsupported";
}

/** Suporte e permissão de notificações NESTE aparelho (o navegador é a fonte da verdade). */
export function usePushEnv() {
  const [env, setEnv] = useState<PushEnv | null>(null);
  const read = useCallback(() => {
    const ua = navigator.userAgent;
    const platform = detectPlatform(ua, navigator.maxTouchPoints);
    const support = pushSupport({ platform, ua, standalone: isStandalone(), hasNotification: "Notification" in window, hasPushManager: "PushManager" in window });
    setEnv({ platform, support, permission: "Notification" in window ? Notification.permission : "unsupported" });
  }, []);
  useEffect(() => {
    read();
    // a pessoa pode mudar a permissão nas configurações do aparelho e voltar
    const onVis = () => document.visibilityState === "visible" && read();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [read]);
  /** pedido nativo: SOMENTE por ação direta da pessoa (botão) */
  const request = useCallback(async () => {
    if (!("Notification" in window)) return "denied" as const;
    const p = await Notification.requestPermission();
    read();
    return p;
  }, [read]);
  return { env, request, refresh: read };
}
