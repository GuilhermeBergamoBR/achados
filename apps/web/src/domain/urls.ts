/**
 * Validação de URL para "Adicionar site" (flows §8 / screens §9C).
 * Roda no cliente (feedback imediato) E no servidor (autoritativo; o servidor ainda resolve DNS
 * e bloqueia IPs privados/rebinding, o que o navegador não consegue).
 */
export type UrlCheck = { ok: true; normalized: string } | { ok: false; reason: string };

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i;
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateIPv4(host: string): boolean {
  const m = host.match(IPV4);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

export function checkSiteUrl(input: string): UrlCheck {
  const raw = input.trim();
  if (!raw) return { ok: false, reason: "Cole o endereço do site." };
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { ok: false, reason: "Esse endereço não parece válido. Ex.: https://www.exemplo.com.br/ofertas" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, reason: "Use um endereço que comece com https:// ou http://." };
  if (url.username || url.password) return { ok: false, reason: "Não inclua usuário ou senha no endereço." };
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || PRIVATE_HOST.test(host) || isPrivateIPv4(host) || host.startsWith("[")) return { ok: false, reason: "Use o endereço público de uma loja ou site de ofertas." };
  url.hash = "";
  return { ok: true, normalized: url.toString() };
}
