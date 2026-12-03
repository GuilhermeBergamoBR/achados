import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PersonaBadge } from "@/components/domain/badges";
import { Button } from "@/components/primitives/button";
import { Chip } from "@/components/primitives/chip";
import { CurrencyField } from "@/components/primitives/currency-field";
import { TextField } from "@/components/primitives/text-field";

describe("componentes", () => {
  it("Button em loading não dispara de novo e anuncia ocupado", () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingLabel="Enviando link..." onClick={onClick}>
        Receber link
      </Button>,
    );
    const b = screen.getByRole("button");
    fireEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
    expect(b).toHaveProperty("disabled", true);
    expect(b.getAttribute("aria-busy")).toBe("true");
  });

  it("TextField associa erro ao campo", () => {
    render(<TextField label="Seu e-mail" error="E-mail inválido." />);
    const input = screen.getByLabelText("Seu e-mail");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(input.getAttribute("aria-describedby")!)?.textContent).toBe("E-mail inválido.");
  });

  it("CurrencyField entrega centavos e vazio = null", () => {
    const onChange = vi.fn();
    render(<CurrencyField label="Preço máximo" valueInCents={null} onChange={onChange} />);
    const input = screen.getByLabelText("Preço máximo");
    fireEvent.change(input, { target: { value: "1.200,50" } });
    expect(onChange).toHaveBeenLastCalledWith(120050);
    fireEvent.change(input, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("Chip expõe aria-pressed", () => {
    render(<Chip label="Casa" selected onSelect={() => {}} />);
    expect(screen.getByRole("button", { name: "Casa" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("PersonaBadge tem texto, não só cor", () => {
    render(<PersonaBadge recipient="partner" partnerName="Giovanna" />);
    expect(screen.getByText("Giovanna")).toBeTruthy();
  });
});
