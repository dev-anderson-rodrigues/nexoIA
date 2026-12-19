import type { FiltroAtendimentos, FiltroEmpresas } from "@nexoia/contratos";
import type { Requisicao, Resposta, Transporte } from "../api/transporte";
import type { MotorSimulado } from "./motor-simulado";
import { ErroSimulado } from "./motor-simulado";

export interface OpcoesTransporteSimulado {
  latenciaMs?: number;
  autor?: string;
  papel?: "operador" | "empresa";
  empresaDoToken?: string;
}

export function transporteSimulado(motor: MotorSimulado, opcoes: OpcoesTransporteSimulado = {}): Transporte {
  const { latenciaMs = 0, autor = "Operador", papel = "operador", empresaDoToken = "" } = opcoes;
  const operador = papel === "operador";
  const soOperador = () => erro(403, "sem_permissao", "Disponível só para o operador.");

  function responder(requisicao: Requisicao): Resposta {
    switch (requisicao.rota) {
      case "panoramaOperador":
        return operador ? { status: 200, corpo: motor.panoramaOperador() } : soOperador();
      case "listarEmpresas":
        return operador
          ? { status: 200, corpo: motor.listarEmpresas((requisicao.consulta ?? {}) as FiltroEmpresas) }
          : soOperador();
      case "panoramaEmpresa": {
        const empresaId = requisicao.parametros?.empresaId ?? "";
        if (!operador && empresaId !== empresaDoToken) {
          return erro(404, "empresa_nao_encontrada", "Empresa não encontrada.");
        }
        return { status: 200, corpo: motor.panoramaEmpresa(empresaId, operador) };
      }
      case "listarAtendimentos": {
        const filtro = { ...(requisicao.consulta ?? {}) } as FiltroAtendimentos;
        if (!operador) filtro.empresaId = empresaDoToken;
        return { status: 200, corpo: motor.listarAtendimentos(filtro, operador) };
      }
      case "obterConfiguracao":
        return operador ? { status: 200, corpo: motor.obterConfiguracao() } : soOperador();
      case "salvarConfiguracao":
        if (!operador) return soOperador();
        if (!requisicao.chaveIdempotencia)
          return erro(400, "chave_ausente", "Envie o cabeçalho Idempotency-Key.");
        return {
          status: 200,
          corpo: motor.salvarConfiguracao(requisicao.corpo, requisicao.chaveIdempotencia, autor),
        };
    }
  }

  return {
    async enviar(requisicao) {
      if (latenciaMs > 0) await new Promise((r) => setTimeout(r, latenciaMs));
      try {
        return responder(requisicao);
      } catch (e) {
        if (e instanceof ErroSimulado) return erro(e.status, e.codigo, e.message, e.detalhes);
        throw e;
      }
    },
  };
}

function erro(
  status: number,
  codigo: string,
  mensagem: string,
  detalhes?: Record<string, unknown>,
): Resposta {
  return { status, corpo: { codigo, mensagem, ...(detalhes ? { detalhes } : {}) } };
}
