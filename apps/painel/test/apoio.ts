import { criarCliente } from "../src/api/cliente";
import type { Servicos } from "../src/app/servicos";
import { aleatorioComSemente } from "../src/simulacao/aleatorio";
import { MotorSimulado } from "../src/simulacao/motor-simulado";
import { transporteSimulado } from "../src/simulacao/transporte-simulado";
import { criarEmissor } from "../src/tempo-real/canal";

export function criarMotor(semente = 7) {
  let agora = Date.parse("2026-12-18T13:00:00.000Z");
  const motor = new MotorSimulado({ aleatorio: aleatorioComSemente(semente), agora: () => (agora += 1000) });
  return motor;
}

export type ServicosDeTeste = Servicos & {
  emitirParaTeste: ReturnType<typeof criarEmissor>["emitir"];
  mudarEstadoParaTeste: ReturnType<typeof criarEmissor>["mudarEstado"];
};

export function criarServicosDeTeste(motor = criarMotor()): ServicosDeTeste {
  const emissor = criarEmissor();
  return {
    emitirParaTeste: emissor.emitir,
    mudarEstadoParaTeste: emissor.mudarEstado,
    api: criarCliente(transporteSimulado(motor, { autor: "Teste" })),
    canal: {
      iniciar: () => emissor.mudarEstado("conectado"),
      encerrar: () => emissor.mudarEstado("desconectado"),
      assinar: emissor.assinar,
      aoMudarEstado: emissor.aoMudarEstado,
      estado: emissor.estado,
    },
    simulacao: true,
  };
}
