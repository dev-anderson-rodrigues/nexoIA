import { afterEach, describe, expect, it, vi } from "vitest";
import type { EventoOperacao } from "@nexoia/contratos";
import { canalSimulado } from "../src/simulacao/canal-simulado";
import { criarMotor } from "./apoio";

afterEach(() => vi.useRealTimers());

describe("canal simulado", () => {
  it("a empresa só recebe os próprios eventos e sem modelo", () => {
    vi.useFakeTimers();
    const canal = canalSimulado(criarMotor(), {
      papel: "empresa",
      empresaDoToken: "vale-fibra",
      aleatorio: () => 0.2,
    });
    const recebidos: EventoOperacao[] = [];
    canal.assinar((e) => recebidos.push(e));
    canal.iniciar();
    vi.advanceTimersByTime(60_000);
    canal.encerrar();
    expect(recebidos.length).toBeGreaterThan(0);
    expect(recebidos.every((e) => e.empresaId === "vale-fibra")).toBe(true);
    expect(recebidos.every((e) => !("atendimento" in e) || e.atendimento.modelo === null)).toBe(true);
  });

  it("encerrar e iniciar de novo não duplica a assinatura", () => {
    vi.useFakeTimers();
    const motor = criarMotor();
    const canal = canalSimulado(motor, { aleatorio: () => 0.5, chanceDuplicar: 0 });
    const ids: string[] = [];
    canal.assinar((e) => ids.push(e.id));
    canal.iniciar();
    canal.encerrar();
    canal.iniciar();
    vi.advanceTimersByTime(20_000);
    canal.encerrar();
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(0);
  });
});
