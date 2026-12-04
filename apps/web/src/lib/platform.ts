/** Detecção de plataforma para o guia de instalação e a permissão de notificações (screens §2, §3). */
export type Platform = "ios" | "android" | "other";

export function detectPlatform(ua: string, maxTouchPoints = 0): Platform {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

/** iOS só recebe Web Push a partir do 16.4 e com o app na Tela de Início. */
export function iosVersion(ua: string): number | null {
  const m = ua.match(/OS (\d+)[_.](\d+)/);
  return m ? Number(m[1]) + Number(m[2]) / 10 : null;
}

export type PushSupport = "supported" | "needs_install" | "unsupported";
export function pushSupport(p: { platform: Platform; standalone: boolean; hasNotification: boolean; hasPushManager: boolean; ua: string }): PushSupport {
  if (p.platform === "ios") {
    const v = iosVersion(p.ua);
    if (v !== null && v < 16.4) return "unsupported";
    if (!p.standalone) return "needs_install";
  }
  return p.hasNotification && p.hasPushManager ? "supported" : "unsupported";
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
