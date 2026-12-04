"use client";

import { useEffect, useState } from "react";
import { formatAbsolute, formatRelative } from "@/lib/dates";

/** "Há 12 min" que se atualiza a cada minuto; o título traz a data absoluta. */
export function RelativeTime({ date, absolute = false, className }: { date: Date; absolute?: boolean; className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  // no servidor (sem "agora" estável) mostra a data absoluta, evitando divergência de hidratação
  const text = !now ? formatAbsolute(date, date) : absolute ? formatAbsolute(date, now) : formatRelative(date, now);
  return (
    <time dateTime={date.toISOString()} title={formatAbsolute(date, now ?? date)} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}
