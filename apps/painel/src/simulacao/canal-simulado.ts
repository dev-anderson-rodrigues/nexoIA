import type { EventoOperacao } from "@nexoia/contratos";
import type { CanalEventos } from "../tempo-real/canal";
import { criarEmissor } from "../tempo-real/canal";
import type { MotorSimulado } from "./motor-simulado";

export interface OpcoesCanalSimulado {
  intervaloMs?: number;
  chanceMensagem?: number;
  chanceDuplicar?: number;
  aleatorio?: () => number;
  papel?: "operador" | "empresa";
  empresaDoToken?: string;
}

export function visivelPara(
  evento: EventoOperacao,
  papel: "operador" | "empresa",
  empresaDoToken: string,
): EventoOperacao | null {
  if (papel === "operador") return evento;
  if (evento.empresaId !== empresaDoToken) return null;
  if (evento.tipo === "atendimento.criado" || evento.tipo === "atendimento.atualizado") {
    return { ...evento, atendimento: { ...evento.atendimento, modelo: null } };
  }
  return evento;
}

export function canalSimulado(motor: MotorSimulado, opcoes: OpcoesCanalSimulado = {}): CanalEventos {
  const {
    intervaloMs = 450,
    chanceMensagem = 0.9,
    chanceDuplicar = 0.03,
    aleatorio = Math.random,
    papel = "operador",
    empresaDoToken = "",
  } = opcoes;
  const emissor = criarEmissor();
  let relogio: ReturnType<typeof setInterval> | null = null;
  let desligar: (() => void) | null = null;

  return {
    iniciar() {
      if (relogio) return;
      emissor.mudarEstado("conectando");
      desligar = motor.aoEmitir((bruto) => {
        const evento = visivelPara(bruto, papel, empresaDoToken);
        if (!evento) return;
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
