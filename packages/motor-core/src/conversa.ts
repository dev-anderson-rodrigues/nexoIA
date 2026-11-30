import type { Manifesto } from "@nexoia/manifesto";
import { normalizar } from "./travas.js";

export interface Limites {
  maxCaracteres: number;
  maxPerguntas: number;
  permiteListas: boolean;
  maxEmojis: number;
  maxMensagens: number;
  palavrasProibidas: readonly string[];
}

export interface EstiloDaEmpresa {
  max_caracteres?: number;
  max_perguntas?: number;
  permite_listas?: boolean;
  emoji?: "nenhum" | "moderado";
  max_mensagens?: number;
}

export function limitesDe(manifesto: Manifesto, estilo: EstiloDaEmpresa = {}): Limites {
  const p = manifesto.politicas;
  return {
    maxCaracteres: estilo.max_caracteres ?? p.limite_de_caracteres,
    maxPerguntas: estilo.max_perguntas ?? (p.uma_pergunta_por_mensagem ? 1 : 3),
    permiteListas: estilo.permite_listas ?? false,
    maxEmojis: estilo.emoji === "moderado" ? 1 : 0,
    maxMensagens: estilo.max_mensagens ?? 2,
    palavrasProibidas: p.palavras_proibidas,
  };
}

export type ProblemaDeResposta =
  | { tipo: "tamanho"; tem: number; limite: number }
  | { tipo: "perguntas"; tem: number; limite: number }
  | { tipo: "lista"; linha: string }
  | { tipo: "emoji"; tem: number; limite: number }
  | { tipo: "palavra_proibida"; palavra: string };

const ITEM_DE_LISTA = /^\s*(?:[-*•–]|\d+[.)])\s+/;
const EMOJI = /\p{Extended_Pictographic}/gu;

export function conferirResposta(texto: string, limites: Limites): ProblemaDeResposta[] {
  const problemas: ProblemaDeResposta[] = [];
  const tamanho = [...texto].length;
  if (tamanho > limites.maxCaracteres)
    problemas.push({ tipo: "tamanho", tem: tamanho, limite: limites.maxCaracteres });

  const perguntas = (texto.match(/\?/g) ?? []).length;
  if (perguntas > limites.maxPerguntas)
    problemas.push({ tipo: "perguntas", tem: perguntas, limite: limites.maxPerguntas });

  if (!limites.permiteListas) {
    const linha = texto.split("\n").find((l) => ITEM_DE_LISTA.test(l));
    if (linha !== undefined) problemas.push({ tipo: "lista", linha: linha.trim() });
  }

  const emojis = (texto.match(EMOJI) ?? []).length;
  if (emojis > limites.maxEmojis) problemas.push({ tipo: "emoji", tem: emojis, limite: limites.maxEmojis });

  const normal = normalizar(texto);
  for (const palavra of limites.palavrasProibidas)
    if (new RegExp(`\\b${normalizar(palavra)}\\b`).test(normal))
      problemas.push({ tipo: "palavra_proibida", palavra });

  return problemas;
}

function frases(texto: string): string[] {
  return (
    texto
      .replace(/\s+/g, " ")
      .trim()
      .match(/[^.!?]+(?:[.!?]+|$)/g)
      ?.map((f) => f.trim())
      .filter(Boolean) ?? []
  );
}

export function dividir(texto: string, limites: Limites): string[] | null {
  const partes: string[] = [];
  let atual = "";
  for (const frase of frases(texto)) {
    if ([...frase].length > limites.maxCaracteres) return null;
    const junto = atual ? `${atual} ${frase}` : frase;
    if ([...junto].length <= limites.maxCaracteres) atual = junto;
    else {
      partes.push(atual);
      atual = frase;
    }
  }
  if (atual) partes.push(atual);
  if (partes.length === 0 || partes.length > limites.maxMensagens) return null;
  const perguntas = partes.reduce((n, p) => n + (p.match(/\?/g) ?? []).length, 0);
  if (perguntas > limites.maxPerguntas) return null;
  return partes;
}

export type Envio =
  | { acao: "enviar"; partes: string[]; reescrita: boolean }
  | { acao: "reescrever"; problemas: ProblemaDeResposta[] }
  | { acao: "falhou"; problemas: ProblemaDeResposta[] };

export function prepararEnvio(texto: string, limites: Limites, jaReescrita = false): Envio {
  const problemas = conferirResposta(texto, limites);
  if (problemas.length === 0) return { acao: "enviar", partes: [texto], reescrita: jaReescrita };
  if (!jaReescrita) return { acao: "reescrever", problemas };

  const soTamanho = problemas.every((p) => p.tipo === "tamanho");
  const partes = soTamanho ? dividir(texto, limites) : null;
  return partes ? { acao: "enviar", partes, reescrita: true } : { acao: "falhou", problemas };
}
