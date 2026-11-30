import { describe, expect, it } from "vitest";
import { aberturaDaEtapa, antesDeTransferir, montarValores, prioridade, rotear } from "../src/index.js";
import { provedor } from "./apoio.js";

const m = provedor();
const para = (contexto: Record<string, unknown>, escolhas = {}, anterior: string | null = null) =>
  rotear(m, montarValores(m, contexto, escolhas), anterior)?.destino;

describe("roteamento do Provedor", () => {
  it("manda lead para vendas", () => {
    expect(para({ classificacao: "lead" })).toEqual({ tipo: "etapa", etapa: "vendas" });
  });

  it("manda bloqueado para o financeiro mesmo falando de internet", () => {
    expect(para({ status_complementar: "bloqueado", assunto: "sem_internet" })).toEqual({
      tipo: "etapa",
      etapa: "financeiro",
    });
  });

  it("separa os assuntos por setor", () => {
    expect(para({ assunto: "lento" })).toEqual({ tipo: "etapa", etapa: "suporte" });
    expect(para({ assunto: "pix" })).toEqual({ tipo: "etapa", etapa: "financeiro" });
    expect(para({ assunto: "cancelamento" })).toEqual({ tipo: "etapa", etapa: "comercial" });
  });

  it("contrato cancelado vai para o comercial", () => {
    expect(para({ contrato: { status: "cancelado" }, assunto: "sem_internet" })).toEqual({
      tipo: "etapa",
      etapa: "comercial",
    });
  });

  it("pedido de pessoa e cliente irritado vencem qualquer outra regra", () => {
    expect(para({ pediu_humano: true, classificacao: "lead" })).toEqual({ tipo: "humano", fila: null });
    expect(para({ humor: "irritado", status_complementar: "bloqueado" })).toEqual({
      tipo: "humano",
      fila: null,
    });
  });

  it("robô vai para a fila de possível spam", () => {
    expect(para({ mensagem_de_robo: true })).toEqual({ tipo: "humano", fila: "possivel_spam" });
  });

  it("retenção depende da escolha da empresa", () => {
    const contexto = { risco_de_cancelamento: true, assunto: "cancelamento" };
    expect(para(contexto)).toEqual({ tipo: "etapa", etapa: "comercial" });
    expect(para(contexto, { retencao_prioritaria: "humano" })).toEqual({ tipo: "humano", fila: "retencao" });
  });

  it("fila corporativa só com a escolha ligada", () => {
    const contexto = { tipo_de_cliente: "empresarial", assunto: "lento" };
    expect(para(contexto)).toEqual({ tipo: "etapa", etapa: "suporte" });
    expect(para(contexto, { fila_corporativa: "sim" })).toEqual({ tipo: "humano", fila: "corporativo" });
  });

  it("atendimento recente volta para o setor anterior, sem triagem", () => {
    expect(para({ atendimento_recente: true, assunto: "pix" }, {}, "suporte")).toEqual({
      tipo: "etapa",
      etapa: "suporte",
    });
    expect(para({ atendimento_recente: true, assunto: "pix" })).toEqual({
      tipo: "etapa",
      etapa: "financeiro",
    });
  });

  it("devolve nada quando nenhuma regra serve", () => {
    expect(para({ assunto: "outro" })).toBeUndefined();
  });

  it("recusa opção que não existe no ponto de escolha", () => {
    expect(() => montarValores(m, {}, { fila_corporativa: "talvez" })).toThrow();
  });
});

describe("falas da triagem", () => {
  it("avisa da massiva e da visita antes de perguntar", () => {
    const v = montarValores(m, { massiva_na_regiao: true, visita_agendada: true });
    expect(aberturaDaEtapa(m, "triagem", v).map((f) => f.dizer)).toEqual([
      "aviso_de_massiva",
      "confirmar_se_e_sobre_a_visita",
    ]);
  });

  it("avisa que o setor está fechado antes de transferir", () => {
    expect(antesDeTransferir(m, "triagem", montarValores(m, { setor_aberto: false }))).toEqual([
      { dizer: "setor_fechado_e_o_que_da_pra_fazer_agora" },
    ]);
    expect(antesDeTransferir(m, "triagem", montarValores(m, { setor_aberto: true }))).toEqual([]);
  });

  it("dá prioridade alta a quem tem risco de cancelar", () => {
    expect(prioridade(m, "triagem", montarValores(m, { risco_de_cancelamento: true }))).toBe("alta");
    expect(prioridade(m, "triagem", montarValores(m, {}))).toBeNull();
  });
});
