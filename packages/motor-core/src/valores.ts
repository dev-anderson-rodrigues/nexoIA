import { avaliar, lerExpressao } from "@nexoia/manifesto";
import type { Expressao, Manifesto, Valores } from "@nexoia/manifesto";

export type Escolhas = Readonly<Record<string, string>>;

const SIM_NAO: Record<string, boolean> = { sim: true, nao: false };

export function escolhasDaEmpresa(
  manifesto: Manifesto,
  escolhidas: Escolhas = {},
): Record<string, string | boolean> {
  const resultado: Record<string, string | boolean> = {};
  for (const [ponto, definicao] of Object.entries(manifesto.pontos_de_escolha)) {
    const opcao = escolhidas[ponto] ?? definicao.padrao;
    if (!(opcao in definicao.opcoes)) throw new Error(`"${opcao}" não é uma opção de ${ponto}`);
    resultado[ponto] = SIM_NAO[opcao] ?? opcao;
  }
  return resultado;
}

export function montarValores(
  manifesto: Manifesto,
  contexto: Readonly<Record<string, unknown>>,
  escolhidas: Escolhas = {},
): Valores {
  return { ...contexto, escolha: escolhasDaEmpresa(manifesto, escolhidas) };
}

const lidas = new Map<string, Expressao>();

export function condicao(texto: string, valores: Valores): boolean {
  let expressao = lidas.get(texto);
  if (!expressao) {
    expressao = lerExpressao(texto);
    lidas.set(texto, expressao);
  }
  return avaliar(expressao, valores);
}
