"use client";

import { Info } from "lucide-react";
import { ENUM_LABELS, fieldsFor, hasValue, isVisible, supportFor, supportMessage, type FieldDef } from "@/domain/wizard";
import type { MonitorDraft, Store } from "@/domain/types";
import { SegmentedControl } from "../../patterns/segmented-control";
import { Checkbox } from "../../primitives/choice-controls";
import { CurrencyField } from "../../primitives/currency-field";
import { SelectField } from "../../primitives/select-field";
import { Slider } from "../../primitives/slider";
import { TagInput } from "../../primitives/tag-input";
import { TextField } from "../../primitives/text-field";

const AIRPORTS = ["GRU", "CGH", "VCP", "MII", "REC", "MCZ", "SSA", "FOR", "NAT", "GIG", "FLN", "POA", "LIS", "EZE", "SCL"];
const CUISINES = ["Hambúrguer", "Pizza", "Brasileira", "Japonesa", "Árabe", "Italiana", "Outros"];
const RATINGS = ["3", "3.5", "4", "4.5", "4.8"];

/**
 * Formulário de critérios GERADO dos schemas Zod (packages/shared) + metadados.
 * - critérios que nenhuma loja escolhida verifica ficam desabilitados, com explicação;
 * - suporte parcial é avisado; obrigatório × preferência só aparece em critérios preenchidos.
 */
export function CriteriaForm({ draft, onChange, stores, errors }: { draft: MonitorDraft; onChange: (d: MonitorDraft) => void; stores: Store[]; errors: Record<string, string> }) {
  const fields = fieldsFor(draft.schema).filter((f) => isVisible(f, draft.criteria));
  const groups = [...new Set(fields.map((f) => f.group))];

  const setValue = (key: string, value: unknown) => {
    const criteria = { ...draft.criteria };
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) delete criteria[key];
    else criteria[key] = value;
    // critério esvaziado deixa de ser obrigatório
    const required = hasValue(criteria[key]) ? draft.required : draft.required.filter((k) => k !== key);
    onChange({ ...draft, criteria, required });
  };
  const setRequired = (key: string, req: boolean) =>
    onChange({ ...draft, required: req ? [...new Set([...draft.required, key])] : draft.required.filter((k) => k !== key) });

  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
          <h3 className="text-h3">{g}</h3>
          {fields
            .filter((f) => f.group === g)
            .map((f) => {
              const support = supportFor(f, stores);
              const disabled = support.total > 0 && support.supported === 0;
              const required = draft.required.includes(f.key);
              const msg = supportMessage(f, support, required);
              return (
                <div key={f.key} className="flex flex-col gap-2">
                  <FieldControl f={f} value={draft.criteria[f.key]} onValue={(v) => setValue(f.key, v)} disabled={disabled} error={errors[f.key]} />
                  {msg && (
                    <p className="flex items-start gap-1.5 text-caption text-text-secondary">
                      <Info aria-hidden size={14} className="mt-0.5 shrink-0" />
                      {msg}
                    </p>
                  )}
                  {f.canBeRequired && hasValue(draft.criteria[f.key]) && !disabled && (
                    <SegmentedControl<"req" | "pref">
                      label={`Importância de ${f.label}`}
                      value={required ? "req" : "pref"}
                      onChange={(v) => setRequired(f.key, v === "req")}
                      options={[
                        { value: "req", label: "Obrigatório" },
                        { value: "pref", label: "Preferência" },
                      ]}
                    />
                  )}
                </div>
              );
            })}
        </section>
      ))}
      <p className="text-caption text-text-secondary">Obrigatórios eliminam a oferta quando não são atendidos. Preferências só aumentam a nota. Campos em branco são ignorados.</p>
    </div>
  );
}

function FieldControl({ f, value, onValue, disabled, error }: { f: FieldDef; value: unknown; onValue: (v: unknown) => void; disabled: boolean; error?: string }) {
  const label = f.unit && !["R$", "%"].includes(f.unit) ? `${f.label} (${f.unit})` : f.label;
  switch (f.kind) {
    case "money":
      return (
        <CurrencyField
          label={f.label}
          valueInCents={typeof value === "number" ? Math.round(value * 100) : null}
          onChange={(c) => onValue(c === null ? undefined : c / 100)}
          helperText={f.help}
          error={error}
          disabled={disabled}
        />
      );
    case "percent":
      return (
        <Slider
          label={f.label}
          value={typeof value === "number" ? value : 0}
          onChange={(v) => onValue(v === 0 ? undefined : v)}
          min={0}
          max={Math.min(f.max ?? 100, 90)}
          step={5}
          formatValue={(v) => (v === 0 ? "Sem mínimo" : `${v}%`)}
          helperText={f.help ?? (f.key === "min_real_discount_pct" ? "Comparamos com o histórico, não apenas com o desconto anunciado pela loja." : undefined)}
        />
      );
    case "boolean":
      return <Checkbox label={f.label} description={f.help} checked={value === true} onCheckedChange={(c) => onValue(c ? true : undefined)} disabled={disabled} error={error} />;
    case "enum":
      return (
        <SelectField
          label={f.label}
          value={typeof value === "string" ? value : String(f.defaultValue ?? "")}
          onChange={(e) => onValue(e.target.value || undefined)}
          disabled={disabled}
          helperText={f.help}
          error={error}
          options={[...(f.defaultValue === undefined ? [{ value: "", label: "Tanto faz" }] : []), ...(f.options ?? []).map((o) => ({ value: o, label: ENUM_LABELS[f.key]?.[o] ?? o }))]}
        />
      );
    case "tags": {
      const airport = f.widget === "airport-list";
      return (
        <TagInput
          label={f.label}
          values={Array.isArray(value) ? (value as string[]) : []}
          onChange={(v) => onValue(v)}
          helperText={f.help}
          error={error}
          disabled={disabled}
          placeholder={airport ? "Ex.: GRU" : f.key.includes("brand") ? "Ex.: Tramontina" : undefined}
          transform={airport ? (s) => s.toUpperCase().slice(0, 3) : (s) => s}
          suggestions={airport ? AIRPORTS : f.key === "cuisines" ? CUISINES : []}
        />
      );
    }
    case "date":
      return <TextField label={label} type="date" value={typeof value === "string" ? value : ""} onChange={(e) => onValue(e.target.value || undefined)} disabled={disabled} helperText={f.help} error={error} />;
    case "number":
      if (f.widget === "stars")
        return (
          <SelectField
            label={f.label}
            value={value === undefined ? "" : String(value)}
            onChange={(e) => onValue(e.target.value ? Number(e.target.value) : undefined)}
            disabled={disabled}
            error={error}
            options={[{ value: "", label: "Sem mínimo" }, ...(f.max && f.max > 5 ? ["6", "7", "8", "9"] : RATINGS).map((r) => ({ value: r, label: r.replace(".", ",") }))]}
          />
        );
      return (
        <TextField
          label={label}
          type="number"
          inputMode={f.integer ? "numeric" : "decimal"}
          min={f.min}
          max={f.max}
          step={f.integer ? 1 : "any"}
          value={typeof value === "number" ? value : value === undefined && typeof f.defaultValue === "number" ? f.defaultValue : ""}
          onChange={(e) => onValue(e.target.value === "" ? undefined : Number(e.target.value))}
          disabled={disabled}
          helperText={f.help}
          error={error}
        />
      );
    default:
      return <TextField label={label} value={typeof value === "string" ? value : typeof f.defaultValue === "string" ? f.defaultValue : ""} onChange={(e) => onValue(e.target.value || undefined)} disabled={disabled} helperText={f.help} error={error} />;
  }
}
