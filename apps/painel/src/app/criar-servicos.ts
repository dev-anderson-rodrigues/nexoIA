import { canalEventos } from "@nexoia/contratos";
import { criarCliente } from "../api/cliente";
import { transporteHttp } from "../api/transporte";
import { aleatorioComSemente } from "../simulacao/aleatorio";
import { canalSimulado } from "../simulacao/canal-simulado";
import { MotorSimulado } from "../simulacao/motor-simulado";
import { transporteSimulado } from "../simulacao/transporte-simulado";
import { canalWebSocket } from "../tempo-real/canal";
import type { Servicos } from "./servicos";

export interface Ambiente {
  urlApi: string;
  simulacao: boolean;
  token: string | null;
}

export function lerAmbiente(env: Record<string, string | boolean | undefined>): Ambiente {
  const producao = env.PROD === true;
  const simulacao = env.VITE_SIMULACAO;
  return {
    urlApi: typeof env.VITE_API_URL === "string" ? env.VITE_API_URL : "http://localhost:3333",
    simulacao: typeof simulacao === "string" ? simulacao === "true" : !producao,
    token: !producao && typeof env.VITE_TOKEN === "string" && env.VITE_TOKEN ? env.VITE_TOKEN : null,
  };
}

export function criarServicos(
  ambiente: Ambiente,
  obterToken: () => string | null = () => ambiente.token,
): Servicos {
  if (ambiente.simulacao) {
    const motor = new MotorSimulado({ aleatorio: aleatorioComSemente(Date.now()) });
    motor.aquecer(60);
    return {
      api: criarCliente(transporteSimulado(motor, { latenciaMs: 250, autor: "Anderson Rodrigues" })),
      canal: canalSimulado(motor),
      simulacao: true,
    };
  }
  const urlEventos = `${ambiente.urlApi.replace(/^http/, "ws")}${canalEventos.caminho}`;
  return {
    api: criarCliente(transporteHttp(ambiente.urlApi, { obterToken })),
    canal: canalWebSocket(urlEventos, { obterToken }),
    simulacao: false,
  };
}
