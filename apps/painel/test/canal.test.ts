import { describe, expect, it } from "vitest";
import type { EventoOperacao } from "@nexoia/contratos";
import type { SocketMinimo } from "../src/tempo-real/canal";
import { canalWebSocket, esperaDaTentativa } from "../src/tempo-real/canal";

class SocketFalso implements SocketMinimo {
  onopen: (() => void) | null = null;
  onclose: ((f: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((m: { data: unknown }) => void) | null = null;
  fechado = false;
  constructor(readonly protocolos: string[]) {}
  close(code = 1000) {
    this.fechado = true;
    this.onclose?.({ code });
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

function montar(token: string | null = "tok") {
  const sockets: SocketFalso[] = [];
  const agendados: { fn: () => void; ms: number; cancelado: boolean }[] = [];
  const canal = canalWebSocket("ws://teste", {
    obterToken: () => token,
    aleatorio: () => 0.5,
    criarSocket: (_url, protocolos) => {
      const s = new SocketFalso(protocolos);
      sockets.push(s);
      return s;
    },
    agendar: (fn, ms) => {
      agendados.push({ fn, ms, cancelado: false });
      return agendados.length - 1;
    },
    cancelar: (id) => {
      const a = agendados[id as number];
      if (a) a.cancelado = true;
    },
  });
  const ultimoAgendado = () => agendados.filter((a) => !a.cancelado).at(-1)!;
  return { canal, sockets, agendados, ultimoAgendado };
}

describe("canal de eventos", () => {
  it("manda o token pelo subprotocolo", () => {
    const { canal, sockets } = montar("abc");
    canal.iniciar();
    expect(sockets[0]!.protocolos).toEqual(["nexoia.v1", "abc"]);
  });

  it("sem token manda só o subprotocolo", () => {
    const { canal, sockets } = montar(null);
    canal.iniciar();
    expect(sockets[0]!.protocolos).toEqual(["nexoia.v1"]);
  });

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
    const { canal, sockets, ultimoAgendado } = montar();
    const estados: string[] = [];
    canal.aoMudarEstado((e) => estados.push(e));
    canal.iniciar();
    sockets[0]!.onopen?.();
    sockets[0]!.close(1006);
    expect(ultimoAgendado().ms).toBe(500);
    ultimoAgendado().fn();
    sockets[1]!.close(1006);
    expect(ultimoAgendado().ms).toBe(1000);
    ultimoAgendado().fn();
    sockets[2]!.onopen?.();
    expect(estados).toEqual(["conectando", "conectado", "reconectando", "conectado"]);
  });

  it("servidor que abre e fecha logo não zera a espera", () => {
    const { canal, sockets, ultimoAgendado } = montar();
    canal.iniciar();
    const esperas: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      sockets[i]!.onopen?.();
      sockets[i]!.close(1006);
      esperas.push(ultimoAgendado().ms);
      ultimoAgendado().fn();
    }
    expect(esperas).toEqual([500, 1000, 2000, 4000]);
  });

  it("conexão estável zera a espera", () => {
    const { canal, sockets, ultimoAgendado } = montar();
    canal.iniciar();
    sockets[0]!.onopen?.();
    sockets[0]!.close(1006);
    ultimoAgendado().fn();
    sockets[1]!.onopen?.();
    ultimoAgendado().fn();
    sockets[1]!.close(1006);
    expect(ultimoAgendado().ms).toBe(500);
  });

  it("não reconecta quando o servidor recusa o token", () => {
    const { canal, sockets, agendados } = montar();
    canal.iniciar();
    sockets[0]!.close(4401);
    expect(canal.estado()).toBe("desconectado");
    expect(agendados.filter((a) => !a.cancelado)).toHaveLength(0);
  });

  it("não reconecta depois de encerrado", () => {
    const { canal, sockets, agendados } = montar();
    canal.iniciar();
    sockets[0]!.onopen?.();
    canal.encerrar();
    expect(sockets[0]!.fechado).toBe(true);
    expect(agendados.filter((a) => !a.cancelado)).toHaveLength(0);
    expect(canal.estado()).toBe("desconectado");
  });

  it("espera tem variação e limite", () => {
    expect(esperaDaTentativa(10, 500, 15000)).toBe(15000);
    expect(esperaDaTentativa(0, 500, 15000, 0)).toBe(375);
    expect(esperaDaTentativa(0, 500, 15000, 1)).toBe(625);
  });
});
