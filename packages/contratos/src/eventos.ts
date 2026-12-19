import { z } from "zod";
import { identificador, instante } from "./comum.js";
import { atendente, atendimento } from "./operacao.js";

const base = {
  id: identificador,
  empresaId: identificador,
  ocorridoEm: instante,
  sequencia: z.number().int().min(1),
};

export const eventoOperacao = z.discriminatedUnion("tipo", [
  z.object({ ...base, tipo: z.literal("atendimento.criado"), atendimento }),
  z.object({ ...base, tipo: z.literal("atendimento.atualizado"), atendimento }),
  z.object({ ...base, tipo: z.literal("atendente.criado"), setorId: identificador, atendente }),
  z.object({ ...base, tipo: z.literal("atendente.atualizado"), setorId: identificador, atendente }),
  z.object({ ...base, tipo: z.literal("webhook.repetido"), mensagemId: z.string().min(1).max(128) }),
  z.object({
    ...base,
    tipo: z.literal("ia.alterada"),
    setorId: identificador.nullable(),
    iaLigada: z.boolean(),
    alteradoPor: z.string().min(1).max(120),
  }),
]);

export type EventoOperacao = z.infer<typeof eventoOperacao>;
export type TipoEvento = EventoOperacao["tipo"];

export function criarDeduplicador(capacidade = 10000) {
  const vistos = new Set<string>();
  const ordem: string[] = [];
  return function primeiraVez(id: string): boolean {
    if (vistos.has(id)) return false;
    vistos.add(id);
    ordem.push(id);
    if (ordem.length > capacidade) {
      const antigo = ordem.shift();
      if (antigo !== undefined) vistos.delete(antigo);
    }
    return true;
  };
}

export function versaoMaisNova(atual: { versao: number } | undefined, novo: { versao: number }) {
  if (!atual) return true;
  return novo.versao > atual.versao;
}
