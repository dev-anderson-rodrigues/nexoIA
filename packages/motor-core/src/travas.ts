import type { Destino } from "./roteamento.js";

export type Acao =
  | { tipo: "responder"; texto: string }
  | { tipo: "perguntar"; campo: string; texto: string }
  | { tipo: "oferecer_retencao"; oferta: string }
  | { tipo: "transferir"; para: Destino }
  | { tipo: "registrar_cancelamento" }
  | { tipo: "encerrar" };

export interface SituacaoDoAtendimento {
  pediuPessoa: boolean;
  confirmouCancelamento: boolean;
  ofertasDeRetencaoFeitas: number;
  maximoDeOfertas: number;
  jaSabemos: ReadonlySet<string>;
  resolvido: boolean;
  transferido: boolean;
  clienteConfirmouFim: boolean;
}

export type Trava =
  "saida_para_pessoa" | "cancelamento_sem_barreira" | "sem_repetir" | "sem_encerrar_sozinho";

export type Conferencia =
  { permitido: true } | { permitido: false; trava: Trava; motivo: string; trocarPor: Acao };

const PARA_PESSOA: Acao = { tipo: "transferir", para: { tipo: "humano", fila: null } };

export function conferirAcao(acao: Acao, s: SituacaoDoAtendimento): Conferencia {
  if (s.pediuPessoa && !(acao.tipo === "transferir" && acao.para.tipo === "humano"))
    return {
      permitido: false,
      trava: "saida_para_pessoa",
      motivo: "o cliente pediu uma pessoa",
      trocarPor: PARA_PESSOA,
    };

  if (acao.tipo === "oferecer_retencao") {
    if (s.confirmouCancelamento)
      return {
        permitido: false,
        trava: "cancelamento_sem_barreira",
        motivo: "o cliente já confirmou o cancelamento",
        trocarPor: { tipo: "registrar_cancelamento" },
      };
    if (s.ofertasDeRetencaoFeitas >= s.maximoDeOfertas)
      return {
        permitido: false,
        trava: "cancelamento_sem_barreira",
        motivo: `já foram feitas ${s.ofertasDeRetencaoFeitas} oferta(s), o máximo é ${s.maximoDeOfertas}`,
        trocarPor: { tipo: "registrar_cancelamento" },
      };
  }

  if (acao.tipo === "perguntar" && s.jaSabemos.has(acao.campo))
    return {
      permitido: false,
      trava: "sem_repetir",
      motivo: `"${acao.campo}" já foi informado neste atendimento`,
      trocarPor: { tipo: "responder", texto: "" },
    };

  if (acao.tipo === "encerrar" && !s.transferido && !(s.resolvido && s.clienteConfirmouFim))
    return {
      permitido: false,
      trava: "sem_encerrar_sozinho",
      motivo: s.resolvido
        ? "falta o cliente confirmar que está tudo certo"
        : "o atendimento não foi resolvido nem transferido",
      trocarPor: { tipo: "perguntar", campo: "confirmacao_de_fim", texto: "" },
    };

  return { permitido: true };
}

const PEDIDOS_DE_PESSOA = [
  /\batendente\b/,
  /\bhumano\b/,
  /\bpessoa\b/,
  /\bfalar com (alguem|algum|uma)\b/,
  /\bquero (um|uma) (operador|operadora|funcionario|funcionaria)\b/,
];

export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function pediuPessoa(mensagem: string): boolean {
  const t = normalizar(mensagem);
  return PEDIDOS_DE_PESSOA.some((r) => r.test(t));
}

export interface Janela {
  dia: number;
  inicio: string;
  fim: string;
}

const minutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export function diasSemCoberturaHumana(
  janelas: readonly Janela[],
  dias: readonly number[] = [1, 2, 3, 4, 5],
  inicio = "08:00",
  fim = "20:00",
): number[] {
  const faltam: number[] = [];
  for (const dia of dias) {
    const doDia = janelas
      .filter((j) => j.dia === dia)
      .map((j) => [minutos(j.inicio), minutos(j.fim)] as const)
      .sort((a, b) => a[0] - b[0]);
    let coberto = minutos(inicio);
    for (const [de, ate] of doDia) if (de <= coberto) coberto = Math.max(coberto, ate);
    if (coberto < minutos(fim)) faltam.push(dia);
  }
  return faltam;
}

export function comProtocolo(texto: string, protocolo: string): string {
  return texto.includes(protocolo) ? texto : `${texto.trimEnd()}\n\nProtocolo: ${protocolo}`;
}
