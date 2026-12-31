import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ createTransferCode: vi.fn(), hasSession: vi.fn() }));
const env = vi.hoisted(() => ({ source: "supabase", standalone: false }));
vi.mock("@/lib/auth", () => auth);
vi.mock("@/lib/supabase/client", () => ({ dataSource: () => env.source }));
vi.mock("@/lib/platform", () => ({ isStandalone: () => env.standalone }));

import { TransferCodeCard } from "@/components/domain/transfer-code-card";

describe("código para o app instalado", () => {
  beforeEach(() => {
    env.source = "supabase";
    env.standalone = false;
    auth.hasSession.mockResolvedValue(true);
    auth.createTransferCode.mockReset().mockResolvedValueOnce("ABCD-EFGH").mockResolvedValueOnce("JKMN-PQRS");
  });
  afterEach(() => vi.useRealTimers());

  it("no navegador logado, gera sob demanda e permite gerar outro", async () => {
    render(<TransferCodeCard />);
    fireEvent.click(await screen.findByRole("button", { name: /Mostrar código/ }));
    expect(await screen.findByText("ABCD-EFGH")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Gerar outro código/ }));
    expect(await screen.findByText("JKMN-PQRS")).toBeTruthy();
    expect(auth.createTransferCode).toHaveBeenCalledTimes(2);
  });

  it("autoStart mostra o código e avisa quando expira", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<TransferCodeCard autoStart />);
    expect(await screen.findByText("ABCD-EFGH")).toBeTruthy();
    // cada segundo num act próprio: o efeito do contador reagenda o próximo tique
    for (let i = 0; i < 601; i++) await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.queryByText("ABCD-EFGH")).toBeNull();
    expect(screen.getByText(/O código expirou/)).toBeTruthy();
  });

  it("some no app instalado, sem sessão e na demonstração", async () => {
    env.standalone = true;
    const a = render(<TransferCodeCard />);
    await act(async () => undefined);
    expect(a.container.innerHTML).toBe("");
    a.unmount();
    env.standalone = false;
    auth.hasSession.mockResolvedValue(false);
    const b = render(<TransferCodeCard />);
    await act(async () => undefined);
    expect(b.container.innerHTML).toBe("");
    b.unmount();
    env.source = "mock";
    const c = render(<TransferCodeCard />);
    await act(async () => undefined);
    expect(c.container.innerHTML).toBe("");
  });
});
