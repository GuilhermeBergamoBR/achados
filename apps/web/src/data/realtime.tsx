"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { dataSource, getSupabase } from "@/lib/supabase/client";

/**
 * Atualização ao vivo (inc. 7): novos achados da casa e avisos da pessoa chegam sem recarregar.
 * A RLS do Realtime entrega só as linhas que a pessoa pode ler. O feed mostra o banner de novos achados.
 */
export function RealtimeSync() {
  const qc = useQueryClient();
  useEffect(() => {
    if (dataSource() !== "supabase") return;
    const sb = getSupabase();
    let timer: ReturnType<typeof setTimeout> | null = null;
    // agrupa rajadas (um ciclo do motor grava vários achados de uma vez)
    const refresh = (keys: string[][]) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => keys.forEach((queryKey) => void qc.invalidateQueries({ queryKey })), 800);
    };
    const channel = sb
      .channel("achados-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "matches" }, () => refresh([["offers"], ["monitors"]]))
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, () => refresh([["notifications"], ["offers"]]))
      .subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      void sb.removeChannel(channel);
    };
  }, [qc]);
  return null;
}
