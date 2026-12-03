/** Destinatário relativo ("Eu", "[nome]", "Ambos") ↔ IDs reais dos membros (contrato: recipient_profile_ids). */
import type { Household, Member, Recipient } from "./types";

export function partnerOf(h: Household): Member | null {
  return h.members.find((m) => !m.isSelf) ?? null;
}

export function selfOf(h: Household): Member {
  const me = h.members.find((m) => m.isSelf);
  if (!me) throw new Error("sessão sem o membro atual");
  return me;
}

/** recipient_profile_ids (vazio = todos da casa) → visão relativa ao membro logado. */
export function recipientFromIds(ids: string[], h: Household): Recipient {
  const me = selfOf(h);
  const others = h.members.filter((m) => !m.isSelf);
  if (ids.length === 0) return h.members.length > 1 ? "both" : "self";
  const hasMe = ids.includes(me.id);
  const hasOther = others.some((o) => ids.includes(o.id));
  if (hasMe && hasOther) return "both";
  return hasMe ? "self" : "partner";
}

/** Visão relativa → IDs para gravar. "Ambos" grava lista vazia (= todos, inclusive quem entrar depois). */
export function idsFromRecipient(r: Recipient, h: Household): string[] {
  if (r === "both") return [];
  if (r === "self") return [selfOf(h).id];
  const p = partnerOf(h);
  if (!p) throw new Error("não há outra pessoa na casa");
  return [p.id];
}

export function recipientLabel(r: Recipient, partnerName: string | null): string {
  return r === "self" ? "Eu" : r === "partner" ? (partnerName ?? "Ela") : "Ambos";
}

/** Subtítulo do feed: singular quando só há uma pessoa (screens §5). */
export function feedSubtitle(h: Household): string {
  return h.members.length > 1 ? "Boas oportunidades para vocês." : "Boas oportunidades para você.";
}
