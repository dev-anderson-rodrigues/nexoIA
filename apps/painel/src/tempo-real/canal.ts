import type { EventoOperacao } from "@nexoia/contratos";
import { criarDeduplicador, eventoOperacao } from "@nexoia/contratos";

export type EstadoConexao = "conectando" | "conectado" | "reconectando" | "desconectado";

export interface CanalEventos {
  iniciar(): void;
  encerrar(): void;
  assinar(ouvinte: (evento: EventoOperacao) => void): () => void;
  aoMudarEstado(ouvinte: (estado: EstadoConexao) => void): () => void;
  estado(): EstadoConexao;
}

export interface SocketMinimo {
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  onmessage: ((mensagem: { data: unknown }) => void) | null;
  close(): void;
}

export interface OpcoesCanal {
  criarSocket?: (url: string) => SocketMinimo;
  esperaInicialMs?: number;
  esperaMaximaMs?: number;
  agendar?: (fn: () => void, ms: number) => unknown;
  cancelar?: (id: unknown) => void;
}

export function esperaDaTentativa(tentativa: number, inicialMs: number, maximaMs: number) {
  return Math.min(maximaMs, inicialMs * 2 ** tentativa);
}

export function criarEmissor() {
  const ouvintesEvento = new Set<(evento: EventoOperacao) => void>();
  const ouvintesEstado = new Set<(estado: EstadoConexao) => void>();
  const primeiraVez = criarDeduplicador();
  let atual: EstadoConexao = "desconectado";
  return {
    emitir(evento: EventoOperacao) {
      if (!primeiraVez(evento.id)) return;
      ouvintesEvento.forEach((o) => o(evento));
    },
    mudarEstado(estado: EstadoConexao) {
      if (estado === atual) return;
      atual = estado;
      ouvintesEstado.forEach((o) => o(estado));
    },
    estado: () => atual,
    assinar(ouvinte: (evento: EventoOperacao) => void) {
      ouvintesEvento.add(ouvinte);
      return () => ouvintesEvento.delete(ouvinte);
    },
    aoMudarEstado(ouvinte: (estado: EstadoConexao) => void) {
      ouvintesEstado.add(ouvinte);
      return () => ouvintesEstado.delete(ouvinte);
    },
  };
}

export function canalWebSocket(url: string, opcoes: OpcoesCanal = {}): CanalEventos {
  const {
    criarSocket = (u) => new WebSocket(u) as unknown as SocketMinimo,
    esperaInicialMs = 500,
    esperaMaximaMs = 15000,
    agendar = (fn, ms) => setTimeout(fn, ms),
    cancelar = (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
  } = opcoes;
  const emissor = criarEmissor();
  let socket: SocketMinimo | null = null;
  let tentativa = 0;
  let agendado: unknown = null;
  let ativo = false;

  function conectar() {
    emissor.mudarEstado(tentativa === 0 ? "conectando" : "reconectando");
    const s = criarSocket(url);
    socket = s;
    s.onopen = () => {
      tentativa = 0;
      emissor.mudarEstado("conectado");
    };
    s.onmessage = ({ data }) => {
      if (typeof data !== "string") return;
      let bruto: unknown;
      try {
        bruto = JSON.parse(data);
      } catch {
        return;
      }
      const evento = eventoOperacao.safeParse(bruto);
      if (evento.success) emissor.emitir(evento.data);
    };
    s.onerror = () => s.close();
    s.onclose = () => {
      if (socket !== s) return;
      socket = null;
      if (!ativo) {
        emissor.mudarEstado("desconectado");
        return;
      }
      emissor.mudarEstado("reconectando");
      agendado = agendar(conectar, esperaDaTentativa(tentativa, esperaInicialMs, esperaMaximaMs));
      tentativa += 1;
    };
  }

  return {
    iniciar() {
      if (ativo) return;
      ativo = true;
      tentativa = 0;
      conectar();
    },
    encerrar() {
      ativo = false;
      if (agendado !== null) cancelar(agendado);
      agendado = null;
      const s = socket;
      socket = null;
      s?.close();
      emissor.mudarEstado("desconectado");
    },
    assinar: emissor.assinar,
    aoMudarEstado: emissor.aoMudarEstado,
    estado: emissor.estado,
  };
}
