import type { z } from "zod";
import { configuracaoVersionada, salvarConfiguracao } from "./configuracao.js";
import { eventoOperacao } from "./eventos.js";
import {
  filtroAtendimentos,
  filtroEmpresas,
  paginaAtendimentos,
  paginaEmpresas,
  panoramaEmpresa,
  panoramaOperador,
} from "./operacao.js";

export type Metodo = "GET" | "PUT";

export interface RotaHttp {
  metodo: Metodo;
  caminho: string;
  consulta?: z.ZodTypeAny;
  corpo?: z.ZodTypeAny;
  resposta: z.ZodTypeAny;
  cabecalhos?: readonly string[];
  acesso: "operador" | "empresa";
}

export const rotas = {
  panoramaOperador: {
    metodo: "GET",
    caminho: "/v1/operacao/panorama",
    resposta: panoramaOperador,
    acesso: "operador",
  },
  listarEmpresas: {
    metodo: "GET",
    caminho: "/v1/operacao/empresas",
    consulta: filtroEmpresas,
    resposta: paginaEmpresas,
    acesso: "operador",
  },
  panoramaEmpresa: {
    metodo: "GET",
    caminho: "/v1/operacao/empresas/:empresaId",
    resposta: panoramaEmpresa,
    acesso: "empresa",
  },
  listarAtendimentos: {
    metodo: "GET",
    caminho: "/v1/operacao/atendimentos",
    consulta: filtroAtendimentos,
    resposta: paginaAtendimentos,
    acesso: "empresa",
  },
  obterConfiguracao: {
    metodo: "GET",
    caminho: "/v1/configuracao",
    resposta: configuracaoVersionada,
    acesso: "operador",
  },
  salvarConfiguracao: {
    metodo: "PUT",
    caminho: "/v1/configuracao",
    corpo: salvarConfiguracao,
    resposta: configuracaoVersionada,
    cabecalhos: ["Idempotency-Key"],
    acesso: "operador",
  },
} as const satisfies Record<string, RotaHttp>;

export const canalEventos = {
  caminho: "/v1/operacao/eventos",
  subprotocolo: "nexoia.v1",
  mensagem: eventoOperacao,
  codigosDeEncerramento: {
    naoAutenticado: 4401,
    semPermissao: 4403,
  },
} as const;

export type NomeRota = keyof typeof rotas;

export function montarCaminho(caminho: string, parametros: Record<string, string> = {}) {
  return caminho.replace(/:([a-zA-Z]+)/g, (_, nome: string) => {
    const valor = parametros[nome];
    if (valor === undefined) throw new Error(`Parâmetro ausente: ${nome}`);
    return encodeURIComponent(valor);
  });
}
