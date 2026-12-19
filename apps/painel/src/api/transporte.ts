import type { NomeRota } from "@nexoia/contratos";
import { montarCaminho, rotas } from "@nexoia/contratos";

export type ValorConsulta = string | number | boolean | undefined;

export interface Requisicao {
  rota: NomeRota;
  parametros?: Record<string, string>;
  consulta?: Record<string, ValorConsulta>;
  corpo?: unknown;
  chaveIdempotencia?: string;
  sinal?: AbortSignal;
}

export interface Resposta {
  status: number;
  corpo: unknown;
}

export interface Transporte {
  enviar(requisicao: Requisicao): Promise<Resposta>;
}

export function montarConsulta(consulta: Record<string, ValorConsulta> = {}) {
  const busca = new URLSearchParams();
  Object.entries(consulta).forEach(([chave, valor]) => {
    if (valor !== undefined && valor !== "") busca.set(chave, String(valor));
  });
  const texto = busca.toString();
  return texto ? `?${texto}` : "";
}

export function lerJson(texto: string): unknown {
  if (!texto) return null;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return null;
  }
}

export interface OpcoesTransporteHttp {
  obterToken?: () => string | null;
  tempoLimiteMs?: number;
}

export function transporteHttp(urlBase: string, opcoes: OpcoesTransporteHttp = {}): Transporte {
  const { obterToken = () => null, tempoLimiteMs = 15000 } = opcoes;
  return {
    async enviar({ rota, parametros, consulta, corpo, chaveIdempotencia, sinal }) {
      const definicao = rotas[rota];
      const cabecalhos: Record<string, string> = { Accept: "application/json" };
      const token = obterToken();
      if (token) cabecalhos.Authorization = `Bearer ${token}`;
      if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
      if (chaveIdempotencia) cabecalhos["Idempotency-Key"] = chaveIdempotencia;
      const limite = AbortSignal.timeout(tempoLimiteMs);
      const url = `${urlBase}${montarCaminho(definicao.caminho, parametros)}${montarConsulta(consulta)}`;
      const resposta = await fetch(url, {
        method: definicao.metodo,
        headers: cabecalhos,
        signal: sinal ? AbortSignal.any([sinal, limite]) : limite,
        ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
      });
      return { status: resposta.status, corpo: lerJson(await resposta.text()) };
    },
  };
}
