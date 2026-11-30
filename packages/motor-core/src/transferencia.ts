import type { Manifesto } from "@nexoia/manifesto";
import { lerDestino } from "./roteamento.js";
import type { Destino } from "./roteamento.js";

export interface EstadoDoAtendimento {
  etapa: string | null;
  setorAnterior: string | null;
  transferencias: number;
  cartoes: Cartao[];
}

export interface Cartao {
  de: string | null;
  para: Destino;
  campos: Record<string, unknown>;
  faltam: string[];
}

export function novoAtendimento(): EstadoDoAtendimento {
  return { etapa: null, setorAnterior: null, transferencias: 0, cartoes: [] };
}

export interface ResultadoDaTransferencia {
  estado: EstadoDoAtendimento;
  cartao: Cartao;
  passouDoLimite: boolean;
}

export function montarCartao(
  manifesto: Manifesto,
  de: string | null,
  para: Destino,
  informado: Readonly<Record<string, unknown>>,
): Cartao {
  const campos: Record<string, unknown> = {};
  const faltam: string[] = [];
  for (const campo of manifesto.transferencias.cartao_de_passagem) {
    const valor = informado[campo];
    if (valor === undefined || valor === null || valor === "") faltam.push(campo);
    else campos[campo] = valor;
  }
  return { de, para, campos, faltam };
}

export function transferir(
  manifesto: Manifesto,
  estado: EstadoDoAtendimento,
  destino: Destino,
  informado: Readonly<Record<string, unknown>>,
): ResultadoDaTransferencia {
  const { limite_por_atendimento, depois_do_limite } = manifesto.transferencias;
  const passouDoLimite = destino.tipo === "etapa" && estado.transferencias >= limite_por_atendimento;
  const para = passouDoLimite
    ? (lerDestino(depois_do_limite, estado.setorAnterior) ?? { tipo: "humano", fila: null })
    : destino;
  const cartao = montarCartao(manifesto, estado.etapa, para, informado);
  return {
    passouDoLimite,
    cartao,
    estado: {
      etapa: para.tipo === "etapa" ? para.etapa : null,
      setorAnterior: estado.etapa ?? estado.setorAnterior,
      transferencias: estado.transferencias + 1,
      cartoes: [...estado.cartoes, cartao],
    },
  };
}

export function devolverParaIa(estado: EstadoDoAtendimento, etapa: string): EstadoDoAtendimento {
  return { ...estado, etapa, setorAnterior: estado.etapa ?? estado.setorAnterior };
}
