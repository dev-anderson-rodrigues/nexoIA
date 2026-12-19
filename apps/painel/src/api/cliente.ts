import type { z } from "zod";
import type { FiltroAtendimentos, FiltroEmpresas, NomeRota, SalvarConfiguracao } from "@nexoia/contratos";
import { erroApi, rotas } from "@nexoia/contratos";
import type { Requisicao, Transporte } from "./transporte";

export class ErroDaApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    readonly detalhes?: Record<string, unknown>,
  ) {
    super(mensagem);
    this.name = "ErroDaApi";
  }
}

type RespostaDe<N extends NomeRota> = z.infer<(typeof rotas)[N]["resposta"]>;

export interface OpcoesChamada {
  sinal?: AbortSignal;
}

function nomeDoErro(erro: unknown) {
  return typeof erro === "object" && erro !== null && "name" in erro ? String(erro.name) : "";
}

export function criarCliente(transporte: Transporte) {
  async function chamar<N extends NomeRota>(
    rota: N,
    opcoes: Omit<Requisicao, "rota"> = {},
  ): Promise<RespostaDe<N>> {
    const definicao = rotas[rota];
    let corpoEnviado = opcoes.corpo;
    if ("corpo" in definicao && opcoes.corpo !== undefined) {
      const corpo = definicao.corpo.safeParse(opcoes.corpo);
      if (!corpo.success) {
        throw new ErroDaApi(400, "corpo_invalido", "Os dados enviados não seguem o contrato.", {
          problemas: corpo.error.issues,
        });
      }
      corpoEnviado = corpo.data;
    }
    let resposta;
    try {
      resposta = await transporte.enviar({
        rota,
        ...opcoes,
        ...(corpoEnviado !== undefined ? { corpo: corpoEnviado } : {}),
      });
    } catch (erro) {
      const nome = nomeDoErro(erro);
      if (nome === "AbortError") throw erro;
      if (nome === "TimeoutError") {
        throw new ErroDaApi(0, "tempo_esgotado", "O servidor demorou demais para responder.");
      }
      throw new ErroDaApi(0, "sem_conexao", "Não foi possível falar com o servidor.");
    }
    if (resposta.status >= 400) {
      const erro = erroApi.safeParse(resposta.corpo);
      if (erro.success) {
        throw new ErroDaApi(resposta.status, erro.data.codigo, erro.data.mensagem, erro.data.detalhes);
      }
      throw new ErroDaApi(resposta.status, "erro_desconhecido", "O servidor respondeu com erro.");
    }
    const dados = definicao.resposta.safeParse(resposta.corpo);
    if (!dados.success) {
      throw new ErroDaApi(502, "resposta_invalida", "A resposta do servidor não segue o contrato.", {
        problemas: dados.error.issues,
      });
    }
    return dados.data as RespostaDe<N>;
  }

  const sinal = (o: OpcoesChamada) => (o.sinal ? { sinal: o.sinal } : {});

  return {
    panoramaOperador: (o: OpcoesChamada = {}) => chamar("panoramaOperador", sinal(o)),
    listarEmpresas: (filtro: FiltroEmpresas = {}, o: OpcoesChamada = {}) =>
      chamar("listarEmpresas", { consulta: { ...filtro }, ...sinal(o) }),
    panoramaEmpresa: (empresaId: string, o: OpcoesChamada = {}) =>
      chamar("panoramaEmpresa", { parametros: { empresaId }, ...sinal(o) }),
    listarAtendimentos: (filtro: FiltroAtendimentos = {}, o: OpcoesChamada = {}) =>
      chamar("listarAtendimentos", { consulta: { ...filtro }, ...sinal(o) }),
    obterConfiguracao: (o: OpcoesChamada = {}) => chamar("obterConfiguracao", sinal(o)),
    salvarConfiguracao: (dados: SalvarConfiguracao, chaveIdempotencia: string) =>
      chamar("salvarConfiguracao", { corpo: dados, chaveIdempotencia }),
  };
}

export type ClienteApi = ReturnType<typeof criarCliente>;
