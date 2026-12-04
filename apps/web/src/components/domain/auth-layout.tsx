import type { ReactNode } from "react";

/** Moldura das telas de acesso (screens §1): marca centralizada, sem navegação. */
export function AuthBrand() {
  return (
    <div className="mt-8 flex flex-col items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon.svg" alt="" width={72} height={72} className="size-18 rounded-2xl" />
      <p className="text-display text-primary">Achados</p>
    </div>
  );
}

export function AuthIllustration({ children }: { children: ReactNode }) {
  return <div className="mx-auto mt-6 flex size-24 items-center justify-center rounded-full bg-primary-soft text-primary">{children}</div>;
}
