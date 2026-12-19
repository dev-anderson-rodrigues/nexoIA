import type { EventoOperacao } from "@nexoia/contratos";
import { canalEventos, criarDeduplicador, eventoOperacao } from "@nexoia/contratos";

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
  onclose: ((fechamento: { code: number }) => void) | null;
  onerror: (() => void) | null;
  onmessage: ((mensagem: { data: unknown }) => void) | null;
  close(): void;
}

export interface OpcoesCanal {
  obterToken?: () => string | null;
  criarSocket?: (url: string, protocolos: string[]) => SocketMinimo;
  esperaInicialMs?: number;
  esperaMaximaMs?: number;
  estavelAposMs?: number;
  aleatorio?: () => number;
  agendar?: (fn: () => void, ms: number) => unknown;
  cancelar?: (id: unknown) => void;
  capacidadeDeduplicador?: number;
}

const codigosSemVolta = new Set<number>(Object.values(canalEventos.codigosDeEncerramento));

export function esperaDaTentativa(tentativa: number, inicialMs: number, maximaMs: number, sorteio = 0.5) {
  const base = Math.min(maximaMs, inicialMs * 2 ** tentativa);
  return Math.round(base * (0.75 + sorteio * 0.5));
}

export function criarEmissor(capacidade?: number) {
  const ouvintesEvento = new Set<(evento: EventoOperacao) => void>();
  const ouvintesEstado = new Set<(estado: EstadoConexao) => void>();
  const primeiraVez = criarDeduplicador(capacidade);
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
      return () => {
        ouvintesEvento.delete(ouvinte);
      };
    },
    aoMudarEstado(ouvinte: (estado: EstadoConexao) => void) {
      ouvintesEstado.add(ouvinte);
      return () => {
        ouvintesEstado.delete(ouvinte);
      };
    },
  };
}

export function canalWebSocket(url: string, opcoes: OpcoesCanal = {}): CanalEventos {
  const {
    obterToken = () => null,
    criarSocket = (u, p) => new WebSocket(u, p) as unknown as SocketMinimo,
    esperaInicialMs = 500,
    esperaMaximaMs = 15000,
    estavelAposMs = 5000,
    aleatorio = Math.random,
    agendar = (fn, ms) => setTimeout(fn, ms),
    cancelar = (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
    capacidadeDeduplicador,
  } = opcoes;
  const emissor = criarEmissor(capacidadeDeduplicador);
  let socket: SocketMinimo | null = null;
  let tentativa = 0;
  let reconexao: unknown = null;
  let estabilidade: unknown = null;
  let ativo = false;

  function limparTimers() {
    if (reconexao !== null) cancelar(reconexao);
    if (estabilidade !== null) cancelar(estabilidade);
    reconexao = null;
    estabilidade = null;
  }

  function conectar() {
    reconexao = null;
    emissor.mudarEstado(tentativa === 0 ? "conectando" : "reconectando");
    const token = obterToken();
    const s = criarSocket(url, token ? [canalEventos.subprotocolo, token] : [canalEventos.subprotocolo]);
    socket = s;
    s.onopen = () => {
      emissor.mudarEstado("conectado");
      estabilidade = agendar(() => {
        estabilidade = null;
        tentativa = 0;
      }, estavelAposMs);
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
    s.onclose = ({ code }) => {
      if (socket !== s) return;
      socket = null;
      if (estabilidade !== null) cancelar(estabilidade);
      estabilidade = null;
      if (!ativo || codigosSemVolta.has(code)) {
        ativo = false;
        emissor.mudarEstado("desconectado");
        return;
      }
      emissor.mudarEstado("reconectando");
      reconexao = agendar(
        conectar,
        esperaDaTentativa(tentativa, esperaInicialMs, esperaMaximaMs, aleatorio()),
      );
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
      limparTimers();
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
