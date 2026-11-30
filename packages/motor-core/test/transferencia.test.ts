import { describe, expect, it } from "vitest";
import { devolverParaIa, novoAtendimento, transferir } from "../src/index.js";
import type { Destino, EstadoDoAtendimento } from "../src/index.js";
import { provedor } from "./apoio.js";

const m = provedor();
const suporte: Destino = { tipo: "etapa", etapa: "suporte" };
const financeiro: Destino = { tipo: "etapa", etapa: "financeiro" };

describe("transferências", () => {
  it("monta o cartão de passagem e aponta o que falta", () => {
    const r = transferir(m, { ...novoAtendimento(), etapa: "triagem" }, suporte, {
      cliente: "Maria",
      contrato: "123",
      assunto: "sem_internet",
      motivo: "caiu desde ontem",
      ja_feito: ["reiniciou"],
      humor: "calmo",
      extra_que_nao_vai: "x",
    });
    expect(r.cartao.campos).not.toHaveProperty("extra_que_nao_vai");
    expect(r.cartao.faltam).toEqual(["falta", "motivo_cancelamento", "temperatura_do_lead"]);
    expect(r.estado).toMatchObject({ etapa: "suporte", setorAnterior: "triagem", transferencias: 1 });
  });

  it("depois do limite entre setores vai para pessoa", () => {
    let estado: EstadoDoAtendimento = { ...novoAtendimento(), etapa: "triagem" };
    for (const destino of [suporte, financeiro, suporte]) estado = transferir(m, estado, destino, {}).estado;
    const quarta = transferir(m, estado, financeiro, {});
    expect(quarta.passouDoLimite).toBe(true);
    expect(quarta.cartao.para).toEqual({ tipo: "humano", fila: null });
    expect(quarta.estado.etapa).toBeNull();
  });

  it("ir para pessoa nunca é barrado pelo limite", () => {
    const estado = { ...novoAtendimento(), etapa: "suporte", transferencias: 10 };
    const r = transferir(m, estado, { tipo: "humano", fila: "retencao" }, {});
    expect(r.passouDoLimite).toBe(false);
    expect(r.cartao.para).toEqual({ tipo: "humano", fila: "retencao" });
  });

  it("devolver para a IA lembra de onde veio", () => {
    const estado = devolverParaIa(
      { ...novoAtendimento(), etapa: null, setorAnterior: "suporte" },
      "financeiro",
    );
    expect(estado).toMatchObject({ etapa: "financeiro", setorAnterior: "suporte" });
  });
});
