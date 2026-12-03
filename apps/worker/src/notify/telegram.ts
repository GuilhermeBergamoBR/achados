/** Fallback opcional (desligado por padrão): só usado se a pessoa tiver telegram_chat_id e o bot estiver configurado. */
import { env } from "../env.ts";
import { fetchRaw } from "../http.ts";

export function telegramEnabled(chatId: string | null | undefined): chatId is string {
  return !!chatId && !!env().TELEGRAM_BOT_TOKEN;
}

export async function sendTelegram(chatId: string, text: string, url?: string): Promise<void> {
  const token = env().TELEGRAM_BOT_TOKEN;
  if (!token) return;
  await fetchRaw(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: url ? `${text}\n${url}` : text, disable_web_page_preview: false }),
    retries: 2,
    minIntervalMs: 0,
  });
}
