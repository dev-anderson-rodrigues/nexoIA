import type { FiltroAtendimentos } from "@nexoia/contratos";
import { salvarConfiguracao } from "@nexoia/contratos";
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

  function responder(requisicao: Requisicao): Resposta {
    switch (requisicao.rota) {
      case "panoramaOperador":
        if (!operador) return erro(403, "sem_permissao", "Disponível só para o operador.");
        return { status: 200, corpo: motor.panoramaOperador() };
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
        if (!operador) return erro(403, "sem_permissao", "Disponível só para o operador.");
        return { status: 200, corpo: motor.obterConfiguracao() };
      case "salvarConfiguracao":
        if (!operador) return erro(403, "sem_permissao", "Disponível só para o operador.");
        if (!requisicao.chaveIdempotencia) {
          return erro(400, "chave_ausente", "Envie o cabeçalho Idempotency-Key.");
        }
        {
          const corpo = salvarConfiguracao.safeParse(requisicao.corpo);
          if (!corpo.success) {
            return {
              status: 422,
              corpo: {
                codigo: "configuracao_invalida",
                mensagem: "A configuração tem campos inválidos.",
                detalhes: { problemas: corpo.error.issues },
              },
            };
          }
          return {
            status: 200,
            corpo: motor.salvarConfiguracao(corpo.data, requisicao.chaveIdempotencia, autor),
          };
        }
    }
  }

  return {
    async enviar(requisicao) {
      if (latenciaMs > 0) await new Promise((r) => setTimeout(r, latenciaMs));
      try {
        return responder(requisicao);
      } catch (e) {
        if (e instanceof ErroSimulado) return erro(e.status, e.codigo, e.message);
        throw e;
      }
    },
  };
}

function erro(status: number, codigo: string, mensagem: string): Resposta {
  return { status, corpo: { codigo, mensagem } };
}
