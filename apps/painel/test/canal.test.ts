import { describe, expect, it } from "vitest";
import type { EventoOperacao } from "@nexoia/contratos";
import type { SocketMinimo } from "../src/tempo-real/canal";
import { canalWebSocket, esperaDaTentativa } from "../src/tempo-real/canal";

class SocketFalso implements SocketMinimo {
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((m: { data: unknown }) => void) | null = null;
  fechado = false;
  close() {
    this.fechado = true;
    this.onclose?.();
  }
  receber(dados: unknown) {
    this.onmessage?.({ data: typeof dados === "string" ? dados : JSON.stringify(dados) });
  }
}

const evento = {
  id: "ev-1",
  empresaId: "vale-fibra",
  ocorridoEm: "2026-12-18T13:00:00.000Z",
  sequencia: 1,
  tipo: "webhook.repetido",
  mensagemId: "wamid.abc",
};

function montar() {
  const sockets: SocketFalso[] = [];
  const agendados: { fn: () => void; ms: number }[] = [];
  const canal = canalWebSocket("ws://teste", {
    criarSocket: () => {
      const s = new SocketFalso();
      sockets.push(s);
      return s;
    },
    agendar: (fn, ms) => {
      agendados.push({ fn, ms });
      return agendados.length;
    },
    cancelar: () => undefined,
  });
  return { canal, sockets, agendados };
}

describe("canal de eventos", () => {
  it("entrega cada evento uma vez só", () => {
    const { canal, sockets } = montar();
    const recebidos: EventoOperacao[] = [];
    canal.assinar((e) => recebidos.push(e));
    canal.iniciar();
    sockets[0]!.onopen?.();
    sockets[0]!.receber(evento);
    sockets[0]!.receber(evento);
    expect(recebidos).toHaveLength(1);
  });

  it("ignora mensagem inválida ou fora do contrato", () => {
    const { canal, sockets } = montar();
    const recebidos: EventoOperacao[] = [];
    canal.assinar((e) => recebidos.push(e));
    canal.iniciar();
    sockets[0]!.receber("{quebrado");
    sockets[0]!.receber({ ...evento, id: "ev-2", tipo: "desconhecido" });
    expect(recebidos).toHaveLength(0);
  });

  it("reconecta com espera crescente e volta a conectado", () => {
    const { canal, sockets, agendados } = montar();
    const estados: string[] = [];
    canal.aoMudarEstado((e) => estados.push(e));
    canal.iniciar();
    sockets[0]!.onopen?.();
    sockets[0]!.close();
    expect(agendados[0]!.ms).toBe(500);
    agendados[0]!.fn();
    sockets[1]!.close();
    expect(agendados[1]!.ms).toBe(1000);
    agendados[1]!.fn();
    sockets[2]!.onopen?.();
    expect(estados).toEqual(["conectando", "conectado", "reconectando", "conectado"]);
  });

  it("não reconecta depois de encerrado", () => {
    const { canal, sockets, agendados } = montar();
    canal.iniciar();
    canal.encerrar();
    expect(sockets[0]!.fechado).toBe(true);
    expect(agendados).toHaveLength(0);
    expect(canal.estado()).toBe("desconectado");
  });

  it("limita a espera máxima", () => {
    expect(esperaDaTentativa(10, 500, 15000)).toBe(15000);
  });
});
