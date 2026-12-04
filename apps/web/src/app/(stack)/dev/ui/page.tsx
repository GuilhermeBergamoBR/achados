"use client";

import { BellRing, Heart, Mail, Search, Trash2, Wifi } from "lucide-react";
import { useState } from "react";
import { CategoryIcon, PersonaBadge, SupportBadge } from "@/components/domain/badges";
import { Main } from "@/components/layout/app-shell";
import { useTheme } from "@/components/layout/theme-provider";
import { AppHeader } from "@/components/patterns/app-header";
import { BottomSheet, ConfirmDialog } from "@/components/patterns/overlays";
import { SegmentedControl } from "@/components/patterns/segmented-control";
import { EmptyState, ErrorState, OfflineBanner, StepIndicator } from "@/components/patterns/states";
import { StickyActionBar, StickyActionBarSpacer } from "@/components/patterns/sticky-action-bar";
import { useToast } from "@/components/patterns/toast";
import { Button } from "@/components/primitives/button";
import { Checkbox, RadioGroup, Switch } from "@/components/primitives/choice-controls";
import { Chip, ChipRow } from "@/components/primitives/chip";
import { CurrencyField } from "@/components/primitives/currency-field";
import { IconButton } from "@/components/primitives/icon-button";
import { SelectField } from "@/components/primitives/select-field";
import { Skeleton } from "@/components/primitives/skeleton";
import { Slider } from "@/components/primitives/slider";
import { StatusBadge } from "@/components/primitives/status-badge";
import { TextArea, TextField } from "@/components/primitives/text-field";
import type { ThemePreference } from "@/lib/theme";
import { SimulationSection } from "./simulation-section";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h2">{title}</h2>
      <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">{children}</div>
    </section>
  );
}

/** Catálogo interno do design system (incremento 1). Dados aqui são de demonstração. */
export default function DevUiPage() {
  const { preference, setPreference } = useTheme();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [cents, setCents] = useState<number | null>(35000);
  const [desc, setDesc] = useState("");
  const [discount, setDiscount] = useState(20);
  const [free, setFree] = useState(true);
  const [notify, setNotify] = useState(true);
  const [freq, setFreq] = useState("instant");
  const [cat, setCat] = useState("todos");
  const [period, setPeriod] = useState<"7" | "30" | "90">("30");
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [loading, setLoading] = useState(false);

  return (
    <>
      <AppHeader title="Design system" subtitle="Catálogo de componentes (demonstração)" variant="detail" backHref="/ajustes" />
      <Main className="gap-8">
        <Section title="Tema">
          <SegmentedControl<ThemePreference>
            label="Tema"
            value={preference}
            onChange={setPreference}
            options={[
              { value: "system", label: "Sistema" },
              { value: "light", label: "Claro" },
              { value: "dark", label: "Escuro" },
            ]}
          />
        </Section>

        <SimulationSection />

        <Section title="Tipografia">
          <p className="text-display">Achados</p>
          <p className="text-price-large tabular text-primary">R$ 289,90</p>
          <p className="text-h1">Título h1</p>
          <p className="text-h2">Título h2</p>
          <p className="text-h3">Título h3</p>
          <p className="text-body">Corpo: Encontramos algo que vale a pena.</p>
          <p className="text-label">Rótulo</p>
          <p className="text-caption text-text-secondary">Legenda secundária</p>
        </Section>

        <Section title="Botões">
          <Button>Primário</Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="outline" leadingIcon={Search}>
            Contorno com ícone
          </Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="danger" leadingIcon={Trash2}>
            Excluir
          </Button>
          <Button
            loading={loading}
            loadingLabel="Enviando link..."
            onClick={() => {
              setLoading(true);
              setTimeout(() => setLoading(false), 1500);
            }}
          >
            Receber link de acesso
          </Button>
          <Button disabled>Desabilitado</Button>
          <div className="flex gap-2">
            <IconButton icon={BellRing} accessibleLabel="Histórico de avisos" dot />
            <IconButton icon={Heart} accessibleLabel="Favoritar" variant="outline" />
            <IconButton icon={Search} accessibleLabel="Buscar" variant="filled" />
          </div>
        </Section>

        <Section title="Campos">
          <TextField label="Seu e-mail" type="email" autoComplete="email" placeholder="voce@email.com" leadingIcon={Mail} value={email} onChange={(e) => setEmail(e.target.value)} helperText="Enviaremos um link seguro para você entrar." />
          <TextField label="Nome do monitoramento" required error="Preencha o nome do monitoramento." defaultValue="" />
          <CurrencyField label="Preço máximo" valueInCents={cents} onChange={setCents} helperText="Considere o valor total da compra, incluindo frete." max={100_000_00} />
          <TextArea label="Descreva com suas palavras" maxLength={500} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Quero um jogo de panelas antiaderentes, de preferência Tramontina, por até R$ 350." helperText="Conte o que seria um bom achado para você." />
          <SelectField label="Avaliação mínima" defaultValue="4.5" options={[{ value: "", label: "Sem mínimo" }, { value: "4", label: "4,0" }, { value: "4.5", label: "4,5" }, { value: "4.8", label: "4,8" }]} />
          <Slider label="Desconto real mínimo" value={discount} onChange={setDiscount} step={5} formatValue={(v) => `${v}%`} helperText="Comparamos com o histórico, não apenas com o desconto anunciado pela loja." />
        </Section>

        <Section title="Escolhas">
          <Checkbox label="Frete grátis" description="Ou retirada grátis na loja." checked={free} onCheckedChange={setFree} />
          <Checkbox label="Cashback disponível" checked={false} onCheckedChange={() => {}} disabled disabledReason="Nenhuma das lojas selecionadas permite verificar cashback." />
          <Switch label="Receber notificações" description="Desative para acompanhar seus achados apenas pelo app." checked={notify} onCheckedChange={setNotify} />
          <RadioGroup
            legend="Com que frequência?"
            value={freq}
            onValueChange={setFreq}
            options={[
              { value: "instant", label: "Assim que encontrar", description: "Um aviso a cada novo achado relevante." },
              { value: "interval", label: "Resumo periódico", description: "Reunimos as ofertas em um único aviso." },
              { value: "daily", label: "Resumo diário", description: "Um resumo dos melhores achados do dia." },
              { value: "urgent_only", label: "Só urgentes", description: "Apenas oportunidades com prazo curto ou urgência comprovada." },
            ]}
          />
        </Section>

        <Section title="Chips e selos">
          <ChipRow label="Categorias">
            {[
              ["todos", "Todos"],
              ["casa", "Casa"],
              ["viagens", "Viagens"],
              ["comida", "Comida"],
              ["eletronicos", "Eletrônicos"],
              ["moda", "Moda"],
            ].map(([id, label]) => (
              <Chip key={id} label={label!} selected={cat === id} onSelect={() => setCat(id!)} icon={id === "todos" ? undefined : undefined} />
            ))}
          </ChipRow>
          <div className="flex flex-wrap gap-2">
            <Chip variant="tag" label="Tramontina" removable onRemove={() => toast({ message: "Tag removida." })} />
            <PersonaBadge recipient="self" />
            <PersonaBadge recipient="partner" partnerName="Giovanna" />
            <PersonaBadge recipient="both" />
          </div>
          <div className="flex flex-wrap gap-2">
            <SupportBadge status="supported" />
            <SupportBadge status="partial" />
            <SupportBadge status="experimental" />
            <SupportBadge status="unavailable" />
            <StatusBadge label="Ativo" variant="success" />
            <StatusBadge label="Pausado" />
            <StatusBadge label="Com atenção" variant="warning" />
            <StatusBadge label="Novo" variant="info" />
          </div>
          <div className="flex flex-wrap gap-2">
            {["casa", "viagens", "comida", "eletronicos", "moda", "lazer", "saude", "outros"].map((c) => (
              <CategoryIcon key={c} categoryId={c} container />
            ))}
          </div>
        </Section>

        <Section title="Progresso e controles">
          <StepIndicator currentStep={5} totalSteps={7} label="Critérios" />
          <SegmentedControl<"7" | "30" | "90">
            label="Período do histórico"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "7", label: "7 dias" },
              { value: "30", label: "30 dias" },
              { value: "90", label: "90 dias" },
            ]}
          />
        </Section>

        <Section title="Carregando">
          <div className="flex gap-3">
            <Skeleton variant="image" width={80} height={80} />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton width="70%" />
              <Skeleton width="40%" height={28} />
              <Skeleton width="55%" />
            </div>
          </div>
          <Skeleton variant="chart" />
        </Section>

        <Section title="Estados">
          <OfflineBanner hasCachedData lastSyncedAt={new Date(Date.now() - 42 * 60_000)} onRetry={() => toast({ message: "Tentando reconectar..." })} />
          <EmptyState icon={Search} compact title="Nada que valha a pena por enquanto" description="Continuamos procurando. Quando aparecer algo bom, você vai saber." actionLabel="Ver meus monitoramentos" onAction={() => {}} />
          <ErrorState compact title="Não conseguimos carregar seus achados" onRetry={() => toast({ message: "Tentando novamente...", variant: "info" })} technicalCode="DEMO-500" />
        </Section>

        <Section title="Sobreposições e avisos">
          <Button variant="outline" onClick={() => setSheet(true)}>
            Abrir sheet
          </Button>
          <Button variant="outline" onClick={() => setDialog(true)}>
            Abrir diálogo destrutivo
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => toast({ message: "Preferência salva.", variant: "success" })}>
              Toast sucesso
            </Button>
            <Button variant="secondary" onClick={() => toast({ message: "Monitoramento arquivado.", variant: "undo", actionLabel: "Desfazer", onAction: () => toast({ message: "Restaurado." }) })}>
              Toast desfazer
            </Button>
            <Button variant="secondary" onClick={() => toast({ message: "Sem conexão agora.", variant: "warning" })}>
              Toast aviso
            </Button>
            <Button variant="secondary" onClick={() => toast({ message: "Não conseguimos salvar.", variant: "error" })}>
              Toast erro
            </Button>
          </div>
        </Section>

        <StickyActionBarSpacer withCaption />
      </Main>

      <BottomSheet
        open={sheet}
        onOpenChange={setSheet}
        title="Dois descontos diferentes"
        footer={
          <Button variant="primary" onClick={() => setSheet(false)}>
            Entendi
          </Button>
        }
      >
        <div className="flex flex-col gap-4 text-body">
          <div>
            <p className="text-body-strong">Desconto real</p>
            <p className="text-text-secondary">Comparação com os preços que observamos para esta mesma oferta.</p>
          </div>
          <div>
            <p className="text-body-strong">Desconto anunciado</p>
            <p className="text-text-secondary">Comparação com o preço de referência informado pela loja.</p>
          </div>
          <p>Usamos o desconto real para avaliar a qualidade do achado.</p>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={dialog}
        onOpenChange={setDialog}
        title="Pausar para vocês dois?"
        description="Este monitoramento é compartilhado. Novos achados deixarão de ser procurados para ambos."
        confirmLabel="Pausar monitoramento"
        onConfirm={() => {
          setDialog(false);
          toast({ message: "Monitoramento pausado.", variant: "success" });
        }}
        extraAction={
          <Button variant="ghost" fullWidth onClick={() => setDialog(false)}>
            Silenciar só para mim
          </Button>
        }
      />

      <StickyActionBar caption="O preço pode mudar na loja.">
        <Button leadingIcon={Wifi}>Abrir na loja</Button>
      </StickyActionBar>
    </>
  );
}
