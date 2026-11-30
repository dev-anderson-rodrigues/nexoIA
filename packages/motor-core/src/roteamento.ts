import type { Manifesto, Valores } from "@nexoia/manifesto";
import { condicao } from "./valores.js";

export type Destino = { tipo: "etapa"; etapa: string } | { tipo: "humano"; fila: string | null };

export interface Decisao {
  destino: Destino;
  regra: number | null;
}

export function lerDestino(texto: string, setorAnterior: string | null): Destino | null {
  if (texto === "setor_anterior") return setorAnterior ? { tipo: "etapa", etapa: setorAnterior } : null;
  if (texto === "humano") return { tipo: "humano", fila: null };
  if (texto.startsWith("humano:")) return { tipo: "humano", fila: texto.slice("humano:".length) };
  return { tipo: "etapa", etapa: texto };
}

export function rotear(
  manifesto: Manifesto,
  valores: Valores,
  setorAnterior: string | null = null,
): Decisao | null {
  for (const [i, regra] of manifesto.roteamento.entries()) {
    if (!condicao(regra.se, valores)) continue;
    const destino = lerDestino(regra.para, setorAnterior);
    if (destino) return { destino, regra: i };
  }
  return null;
}

export type Fala = { dizer: string };

export function falas(
  regras: readonly { se: string; dizer: string }[] | undefined,
  valores: Valores,
): Fala[] {
  return (regras ?? []).filter((r) => condicao(r.se, valores)).map((r) => ({ dizer: r.dizer }));
}

export function aberturaDaEtapa(manifesto: Manifesto, etapa: string, valores: Valores): Fala[] {
  return falas(manifesto.etapas[etapa]?.abertura, valores);
}

export function antesDeTransferir(manifesto: Manifesto, etapa: string, valores: Valores): Fala[] {
  return falas(manifesto.etapas[etapa]?.antes_de_transferir, valores);
}

export function prioridade(manifesto: Manifesto, etapa: string, valores: Valores): string | null {
  return manifesto.etapas[etapa]?.prioridade?.find((p) => condicao(p.se, valores))?.valor ?? null;
}
