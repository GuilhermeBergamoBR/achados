"use client";

import { Main } from "@/components/layout/app-shell";
import { useTheme } from "@/components/layout/theme-provider";
import { AppHeader } from "@/components/patterns/app-header";
import { RadioGroup } from "@/components/primitives/choice-controls";
import type { ThemePreference } from "@/lib/theme";

export default function AppearancePage() {
  const { preference, setPreference } = useTheme();
  return (
    <>
      <AppHeader title="Aparência" variant="detail" backHref="/ajustes" />
      <Main>
        <section className="rounded-lg border border-border bg-surface px-4 py-2">
          <RadioGroup
            legend="Tema"
            value={preference}
            onValueChange={(v) => setPreference(v as ThemePreference)}
            options={[
              { value: "system", label: "Sistema", description: "Acompanha o modo claro/escuro do seu aparelho." },
              { value: "light", label: "Claro" },
              { value: "dark", label: "Escuro" },
            ]}
          />
        </section>
        <p className="text-caption text-text-secondary">A escolha fica salva neste aparelho.</p>
      </Main>
    </>
  );
}
