import { describe, expect, it } from "vitest";
import { comProtocolo, conferirAcao, diasSemCoberturaHumana, pediuPessoa } from "../src/index.js";
import type { SituacaoDoAtendimento } from "../src/index.js";

const base: SituacaoDoAtendimento = {
  pediuPessoa: false,
  confirmouCancelamento: false,
  ofertasDeRetencaoFeitas: 0,
  maximoDeOfertas: 1,
  jaSabemos: new Set(["cpf", "contrato"]),
  resolvido: false,
  transferido: false,
  clienteConfirmouFim: false,
};

describe("saída para pessoa", () => {
  it("reconhece o pedido em vários jeitos de escrever", () => {
    for (const m of [
      "quero falar com um ATENDENTE",
      "me passa pra uma pessoa",
      "falar com alguém",
      "Humano!",
    ])
      expect(pediuPessoa(m)).toBe(true);
    expect(pediuPessoa("minha internet caiu de novo")).toBe(false);
  });

  it("troca qualquer ação por transferir para pessoa", () => {
    const r = conferirAcao(
      { tipo: "responder", texto: "Vamos tentar reiniciar" },
      { ...base, pediuPessoa: true },
    );
    expect(r).toMatchObject({ permitido: false, trava: "saida_para_pessoa" });
    if (!r.permitido)
      expect(r.trocarPor).toEqual({ tipo: "transferir", para: { tipo: "humano", fila: null } });
  });

  it("deixa transferir para qualquer fila humana", () => {
    expect(
      conferirAcao(
        { tipo: "transferir", para: { tipo: "humano", fila: "retencao" } },
        { ...base, pediuPessoa: true },
      ),
    ).toEqual({ permitido: true });
  });
});

describe("cancelamento sem barreira", () => {
  it("permite uma oferta e depois registra", () => {
    expect(conferirAcao({ tipo: "oferecer_retencao", oferta: "desconto" }, base)).toEqual({
      permitido: true,
    });
    const segunda = conferirAcao(
      { tipo: "oferecer_retencao", oferta: "upgrade" },
      { ...base, ofertasDeRetencaoFeitas: 1 },
    );
    expect(segunda).toMatchObject({ permitido: false, trava: "cancelamento_sem_barreira" });
  });

  it("não oferece nada depois que o cliente confirmou", () => {
    const r = conferirAcao(
      { tipo: "oferecer_retencao", oferta: "desconto" },
      { ...base, confirmouCancelamento: true },
    );
    expect(r).toMatchObject({ permitido: false, trocarPor: { tipo: "registrar_cancelamento" } });
  });
});

describe("cliente não repete", () => {
  it("barra pergunta do que já foi informado", () => {
    expect(conferirAcao({ tipo: "perguntar", campo: "cpf", texto: "Qual seu CPF?" }, base)).toMatchObject({
      permitido: false,
      trava: "sem_repetir",
    });
    expect(conferirAcao({ tipo: "perguntar", campo: "cep", texto: "Qual seu CEP?" }, base)).toEqual({
      permitido: true,
    });
  });
});

describe("nada encerra sozinho", () => {
  it("só encerra resolvido com confirmação ou transferido", () => {
    expect(conferirAcao({ tipo: "encerrar" }, base)).toMatchObject({
      permitido: false,
      trava: "sem_encerrar_sozinho",
    });
    expect(conferirAcao({ tipo: "encerrar" }, { ...base, resolvido: true })).toMatchObject({
      permitido: false,
    });
    expect(
      conferirAcao({ tipo: "encerrar" }, { ...base, resolvido: true, clienteConfirmouFim: true }),
    ).toEqual({
      permitido: true,
    });
    expect(conferirAcao({ tipo: "encerrar" }, { ...base, transferido: true })).toEqual({ permitido: true });
  });
});

describe("horário e protocolo", () => {
  it("aponta os dias sem pessoa das 8h às 20h", () => {
    const janelas = [1, 2, 3, 4, 5].flatMap((dia) => [
      { dia, inicio: "08:00", fim: "12:00" },
      { dia, inicio: "12:00", fim: dia === 5 ? "18:00" : "20:00" },
    ]);
    expect(diasSemCoberturaHumana(janelas)).toEqual([5]);
  });

  it("acrescenta o protocolo uma vez só", () => {
    const t = comProtocolo("Tudo certo!", "2026112000123");
    expect(t).toBe("Tudo certo!\n\nProtocolo: 2026112000123");
    expect(comProtocolo(t, "2026112000123")).toBe(t);
  });
});
