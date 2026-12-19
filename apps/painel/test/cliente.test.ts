import { describe, expect, it } from "vitest";
import { criarCliente, ErroDaApi } from "../src/api/cliente";
import type { Transporte } from "../src/api/transporte";
import { montarConsulta } from "../src/api/transporte";
import { criarMotor } from "./apoio";
import { transporteSimulado } from "../src/simulacao/transporte-simulado";

function transporteFixo(status: number, corpo: unknown): Transporte {
  return { enviar: async () => ({ status, corpo }) };
}

describe("cliente da API", () => {
  it("devolve dados que seguem o contrato", async () => {
    const motor = criarMotor();
    motor.aquecer(20);
    const api = criarCliente(transporteSimulado(motor));
    const panorama = await api.panoramaOperador();
    expect(panorama.empresas.length).toBeGreaterThan(0);
  });

  it("recusa resposta fora do contrato", async () => {
    const api = criarCliente(transporteFixo(200, { empresas: "errado" }));
    await expect(api.panoramaOperador()).rejects.toMatchObject({ codigo: "resposta_invalida", status: 502 });
  });

  it("converte o erro padrão da API", async () => {
    const api = criarCliente(transporteFixo(409, { codigo: "versao_desatualizada", mensagem: "Mudou." }));
    const erro = await api.obterConfiguracao().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroDaApi);
    expect(erro).toMatchObject({ status: 409, codigo: "versao_desatualizada", message: "Mudou." });
  });

  it("trata falha de rede como sem conexão", async () => {
    const api = criarCliente({
      enviar: () => Promise.reject(new TypeError("Failed to fetch")),
    });
    await expect(api.panoramaOperador()).rejects.toMatchObject({ codigo: "sem_conexao", status: 0 });
  });

  it("não envia corpo fora do contrato", async () => {
    let chamou = false;
    const api = criarCliente({
      enviar: async () => {
        chamou = true;
        return { status: 200, corpo: null };
      },
    });
    await expect(
      api.salvarConfiguracao({ versaoBase: 0, configuracao: {} } as never, "chave"),
    ).rejects.toMatchObject({ codigo: "corpo_invalido" });
    expect(chamou).toBe(false);
  });

  it("monta a consulta sem valores vazios", () => {
    expect(montarConsulta({ estado: "fila", busca: "", cursor: undefined, limite: 20 })).toBe(
      "?estado=fila&limite=20",
    );
    expect(montarConsulta({})).toBe("");
  });
});

describe("cliente da API, casos de transporte", () => {
  it("resposta de erro que não é JSON vira erro desconhecido, não sem conexão", async () => {
    const api = criarCliente(transporteFixo(502, null));
    await expect(api.panoramaOperador()).rejects.toMatchObject({ status: 502, codigo: "erro_desconhecido" });
  });

  it("tempo esgotado tem código próprio", async () => {
    const api = criarCliente({
      enviar: () => Promise.reject(new DOMException("tempo", "TimeoutError")),
    });
    await expect(api.panoramaOperador()).rejects.toMatchObject({ codigo: "tempo_esgotado" });
  });

  it("cancelamento pela tela não vira erro de API", async () => {
    const api = criarCliente({
      enviar: () => Promise.reject(new DOMException("cancelado", "AbortError")),
    });
    await expect(api.panoramaOperador()).rejects.toMatchObject({ name: "AbortError" });
  });

  it("envia o corpo já normalizado pelo contrato", async () => {
    let enviado: unknown;
    const api = criarCliente({
      enviar: async (r) => {
        enviado = r.corpo;
        return { status: 500, corpo: null };
      },
    });
    const { configuracaoExemplo } = await import("@nexoia/contratos/exemplos");
    const configuracao = structuredClone(configuracaoExemplo.configuracao);
    configuracao.gatilhosSensiveis = ["  Pedido de cancelamento  "];
    await api.salvarConfiguracao({ versaoBase: 14, configuracao }, "k").catch(() => undefined);
    expect((enviado as typeof configuracaoExemplo).configuracao.gatilhosSensiveis).toEqual([
      "Pedido de cancelamento",
    ]);
  });

  it("lê JSON quebrado como corpo vazio", async () => {
    const { lerJson } = await import("../src/api/transporte");
    expect(lerJson("<html>")).toBeNull();
    expect(lerJson("")).toBeNull();
    expect(lerJson('{"a":1}')).toEqual({ a: 1 });
  });
});
