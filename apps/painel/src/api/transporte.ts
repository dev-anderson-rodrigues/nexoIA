import type { NomeRota } from "@nexoia/contratos";
import { montarCaminho, rotas } from "@nexoia/contratos";

export type ValorConsulta = string | number | boolean | undefined;

export interface Requisicao {
  rota: NomeRota;
  parametros?: Record<string, string>;
  consulta?: Record<string, ValorConsulta>;
  corpo?: unknown;
  chaveIdempotencia?: string;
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

export function transporteHttp(urlBase: string, obterToken: () => string | null = () => null): Transporte {
  return {
    async enviar({ rota, parametros, consulta, corpo, chaveIdempotencia }) {
      const definicao = rotas[rota];
      const cabecalhos: Record<string, string> = { Accept: "application/json" };
      const token = obterToken();
      if (token) cabecalhos.Authorization = `Bearer ${token}`;
      if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
      if (chaveIdempotencia) cabecalhos["Idempotency-Key"] = chaveIdempotencia;
      const url = `${urlBase}${montarCaminho(definicao.caminho, parametros)}${montarConsulta(consulta)}`;
      const resposta = await fetch(url, {
        method: definicao.metodo,
        headers: cabecalhos,
        ...(corpo !== undefined ? { body: JSON.stringify(corpo) } : {}),
      });
      const texto = await resposta.text();
      return { status: resposta.status, corpo: texto ? (JSON.parse(texto) as unknown) : null };
    },
  };
}
