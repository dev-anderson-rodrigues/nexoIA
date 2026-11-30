import { parse, YAMLParseError } from "yaml";
import { ErroDeExpressao, lerExpressao, nomesUsados } from "./expressao.js";
import { manifesto as schema } from "./schema.js";
import type { Manifesto } from "./schema.js";

export const SINAIS_DO_MOTOR = [
  "mensagem_de_robo",
  "pediu_humano",
  "assunto",
  "contrato",
  "motivo",
  "chamados_recentes",
] as const;

export interface Problema {
  caminho: string;
  mensagem: string;
}

export type Resultado = { ok: true; manifesto: Manifesto } | { ok: false; problemas: Problema[] };

function juntar(caminho: readonly (string | number)[]): string {
  return caminho.reduce<string>((acc, parte) => {
    if (typeof parte === "number") return `${acc}[${parte}]`;
    return acc ? `${acc}.${parte}` : parte;
  }, "");
}

function* condicoesDaEtapa(
  valor: unknown,
  caminho: (string | number)[],
): Generator<{ texto: string; caminho: (string | number)[] }> {
  if (Array.isArray(valor)) {
    for (const [i, item] of valor.entries()) yield* condicoesDaEtapa(item, [...caminho, i]);
    return;
  }
  if (valor === null || typeof valor !== "object") return;
  for (const [chave, filho] of Object.entries(valor)) {
    if (chave === "se" && typeof filho === "string") yield { texto: filho, caminho: [...caminho, chave] };
    else yield* condicoesDaEtapa(filho, [...caminho, chave]);
  }
}

function referencias(m: Manifesto): Problema[] {
  const problemas: Problema[] = [];
  const etapas = new Set(Object.keys(m.etapas));
  const pontos = new Set(Object.keys(m.pontos_de_escolha));
  const conhecidos = new Set<string>([...m.contexto, ...SINAIS_DO_MOTOR]);
  const problema = (caminho: (string | number)[], mensagem: string) =>
    problemas.push({ caminho: juntar(caminho), mensagem });

  const conferirCondicao = (texto: string, caminho: (string | number)[]) => {
    try {
      for (const nome of nomesUsados(lerExpressao(texto))) {
        const [raiz, filho] = nome;
        if (raiz === "escolha") {
          if (!filho || !pontos.has(filho))
            problema(caminho, `"${nome.join(".")}" não é um ponto de escolha do pacote`);
        } else if (raiz && !conhecidos.has(raiz)) {
          problema(caminho, `"${raiz}" não está no contexto nem é um sinal do motor`);
        }
      }
    } catch (erro) {
      if (erro instanceof ErroDeExpressao)
        problema(caminho, `condição inválida na posição ${erro.posicao}: ${erro.message}`);
      else throw erro;
    }
  };

  const conferirDestino = (para: string, caminho: (string | number)[]) => {
    if (para.startsWith("humano") || para === "setor_anterior") return;
    if (!etapas.has(para)) problema(caminho, `a etapa "${para}" não existe`);
  };

  m.roteamento.forEach((regra, i) => {
    conferirCondicao(regra.se, ["roteamento", i, "se"]);
    conferirDestino(regra.para, ["roteamento", i, "para"]);
  });

  for (const [nome, etapa] of Object.entries(m.etapas))
    for (const { texto, caminho } of condicoesDaEtapa(etapa, ["etapas", nome]))
      conferirCondicao(texto, caminho);

  for (const etapa of Object.keys(m.ferramentas_da_ia))
    if (!etapas.has(etapa)) problema(["ferramentas_da_ia", etapa], `a etapa "${etapa}" não existe`);

  for (const [nome, evento] of Object.entries(m.eventos)) {
    const ponto = evento.ligado_por?.slice("escolha.".length);
    if (ponto && !pontos.has(ponto))
      problema(["eventos", nome, "ligado_por"], `o ponto de escolha "${ponto}" não existe`);
  }

  for (const [proibicao, lista] of Object.entries(m.politicas.proibicoes_que_a_escolha_libera))
    lista.forEach((ponto, i) => {
      if (!pontos.has(ponto))
        problema(
          ["politicas", "proibicoes_que_a_escolha_libera", proibicao, i],
          `o ponto de escolha "${ponto}" não existe`,
        );
    });

  for (const [nome, capacidade] of Object.entries(m.capacidades))
    if (capacidade.depois) conferirDestino(capacidade.depois, ["capacidades", nome, "depois"]);

  conferirDestino(m.transferencias.depois_do_limite, ["transferencias", "depois_do_limite"]);

  const duplicados = m.contexto.filter((c, i) => m.contexto.indexOf(c) !== i);
  for (const c of new Set(duplicados)) problema(["contexto"], `"${c}" aparece mais de uma vez`);

  return problemas;
}

export function validarObjeto(dados: unknown): Resultado {
  const lido = schema.safeParse(dados);
  if (!lido.success)
    return {
      ok: false,
      problemas: lido.error.issues.map((i) => ({ caminho: juntar(i.path), mensagem: i.message })),
    };
  const problemas = referencias(lido.data);
  return problemas.length ? { ok: false, problemas } : { ok: true, manifesto: lido.data };
}

export function validarYaml(texto: string): Resultado {
  let dados: unknown;
  try {
    dados = parse(texto);
  } catch (erro) {
    if (erro instanceof YAMLParseError) {
      const linha = erro.linePos?.[0]?.line;
      return { ok: false, problemas: [{ caminho: linha ? `linha ${linha}` : "", mensagem: erro.message }] };
    }
    throw erro;
  }
  return validarObjeto(dados);
}
