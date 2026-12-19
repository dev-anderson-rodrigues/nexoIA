import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProvedorServicos } from "../src/app/servicos";
import { useTempoReal } from "../src/tempo-real/usar-tempo-real";
import { criarServicosDeTeste } from "./apoio";

afterEach(() => vi.useRealTimers());

const evento = (id: string) => ({
  id,
  empresaId: "vale-fibra",
  ocorridoEm: "2026-12-18T13:00:00.000Z",
  sequencia: 1,
  tipo: "webhook.repetido" as const,
  mensagemId: id,
});

function montar() {
  const servicos = criarServicosDeTeste();
  const consultas = new QueryClient();
  const invalidar = vi.spyOn(consultas, "invalidateQueries").mockResolvedValue();
  const iniciar = vi.spyOn(servicos.canal, "iniciar");
  const embrulho = ({ children }: { children: ReactNode }) => (
    <StrictMode>
      <ProvedorServicos servicos={servicos}>
        <QueryClientProvider client={consultas}>{children}</QueryClientProvider>
      </ProvedorServicos>
    </StrictMode>
  );
  const hook = renderHook(() => useTempoReal(1000), { wrapper: embrulho });
  return { servicos, invalidar, iniciar, hook };
}

describe("tempo real", () => {
  it("agrupa eventos e recarrega os panoramas no máximo uma vez por intervalo", () => {
    vi.useFakeTimers();
    const { servicos, invalidar } = montar();
    const emitir = servicos.emitirParaTeste;
    act(() => {
      emitir(evento("a"));
      emitir(evento("b"));
      emitir(evento("c"));
    });
    expect(invalidar).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1000));
    expect(invalidar).toHaveBeenCalledTimes(1);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["operacao", "panorama"] });
  });

  it("recarrega tudo da operação quando o socket volta", () => {
    const { servicos, invalidar } = montar();
    const mudar = servicos.mudarEstadoParaTeste;
    act(() => {
      mudar("reconectando");
      mudar("conectado");
    });
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["operacao"] });
  });

  it("em StrictMode termina com uma assinatura só e para o timer ao desmontar", () => {
    vi.useFakeTimers();
    const { servicos, invalidar, hook } = montar();
    const emitir = servicos.emitirParaTeste;
    act(() => emitir(evento("x")));
    hook.unmount();
    act(() => void vi.advanceTimersByTime(5000));
    expect(invalidar).not.toHaveBeenCalled();
    expect(servicos.canal.estado()).toBe("desconectado");
  });
});
