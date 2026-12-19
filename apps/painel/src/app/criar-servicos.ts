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
}

export function lerAmbiente(env: Record<string, string | undefined>): Ambiente {
  return {
    urlApi: env.VITE_API_URL ?? "http://localhost:3333",
    simulacao: (env.VITE_SIMULACAO ?? "true") !== "false",
  };
}

export function criarServicos(ambiente: Ambiente): Servicos {
  if (ambiente.simulacao) {
    const motor = new MotorSimulado({ aleatorio: aleatorioComSemente(Date.now()) });
    motor.aquecer(60);
    return {
      api: criarCliente(transporteSimulado(motor, { latenciaMs: 250, autor: "Anderson Rodrigues" })),
      canal: canalSimulado(motor),
      simulacao: true,
    };
  }
  const urlEventos = `${ambiente.urlApi.replace(/^http/, "ws")}/v1/operacao/eventos`;
  return {
    api: criarCliente(transporteHttp(ambiente.urlApi)),
    canal: canalWebSocket(urlEventos),
    simulacao: false,
  };
}
