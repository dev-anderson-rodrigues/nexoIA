import type { CanalEventos } from "../tempo-real/canal";
import { criarEmissor } from "../tempo-real/canal";
import type { MotorSimulado } from "./motor-simulado";

export interface OpcoesCanalSimulado {
  intervaloMs?: number;
  chanceMensagem?: number;
  chanceDuplicar?: number;
  aleatorio?: () => number;
}

export function canalSimulado(motor: MotorSimulado, opcoes: OpcoesCanalSimulado = {}): CanalEventos {
  const { intervaloMs = 450, chanceMensagem = 0.9, chanceDuplicar = 0.03, aleatorio = Math.random } = opcoes;
  const emissor = criarEmissor();
  let relogio: ReturnType<typeof setInterval> | null = null;
  let desligar: (() => void) | null = null;

  return {
    iniciar() {
      if (relogio) return;
      emissor.mudarEstado("conectando");
      desligar = motor.aoEmitir((evento) => {
        emissor.emitir(evento);
        if (aleatorio() < chanceDuplicar) emissor.emitir(evento);
      });
      relogio = setInterval(() => {
        if (aleatorio() < chanceMensagem) motor.receberMensagem();
        motor.avancar(intervaloMs);
      }, intervaloMs);
      emissor.mudarEstado("conectado");
    },
    encerrar() {
      if (relogio) clearInterval(relogio);
      relogio = null;
      desligar?.();
      desligar = null;
      emissor.mudarEstado("desconectado");
    },
    assinar: emissor.assinar,
    aoMudarEstado: emissor.aoMudarEstado,
    estado: emissor.estado,
  };
}
