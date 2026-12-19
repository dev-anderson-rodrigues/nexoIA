import { describe, expect, it } from "vitest";
import { configuracaoExemplo } from "@nexoia/contratos/exemplos";
import { criarCliente } from "../src/api/cliente";
import { transporteSimulado } from "../src/simulacao/transporte-simulado";
import { criarMotor } from "./apoio";

describe("motor simulado", () => {
  it("salvar com a mesma chave não cria outra versão", async () => {
    const api = criarCliente(transporteSimulado(criarMotor()));
    const dados = { versaoBase: configuracaoExemplo.versao, configuracao: configuracaoExemplo.configuracao };
    const primeira = await api.salvarConfiguracao(dados, "chave-1");
    const repetida = await api.salvarConfiguracao(dados, "chave-1");
    expect(primeira.versao).toBe(configuracaoExemplo.versao + 1);
    expect(repetida.versao).toBe(primeira.versao);
    expect((await api.obterConfiguracao()).versao).toBe(primeira.versao);
  });

  it("recusa salvar sobre versão desatualizada", async () => {
    const api = criarCliente(transporteSimulado(criarMotor()));
    const dados = { versaoBase: configuracaoExemplo.versao, configuracao: configuracaoExemplo.configuracao };
    await api.salvarConfiguracao(dados, "chave-1");
    await expect(api.salvarConfiguracao(dados, "chave-2")).rejects.toMatchObject({
      status: 409,
      codigo: "versao_desatualizada",
    });
  });

  it("a empresa não vê custo nem modelo", async () => {
    const motor = criarMotor();
    motor.aquecer(80);
    const api = criarCliente(transporteSimulado(motor, { papel: "empresa", empresaDoToken: "vale-fibra" }));
    const panorama = await api.panoramaEmpresa("vale-fibra");
    const pagina = await api.listarAtendimentos({ empresaId: "academia-pulso" });
    expect(panorama.custo).toBeNull();
    expect(pagina.itens.length).toBeGreaterThan(0);
    expect(pagina.itens.every((a) => a.empresaId === "vale-fibra" && a.modelo === null)).toBe(true);
    await expect(api.panoramaEmpresa("academia-pulso")).rejects.toMatchObject({ status: 404 });
    await expect(api.panoramaOperador()).rejects.toMatchObject({ status: 403 });
  });

  it("pagina os atendimentos com cursor", async () => {
    const motor = criarMotor();
    motor.aquecer(120);
    const api = criarCliente(transporteSimulado(motor));
    const primeira = await api.listarAtendimentos({ limite: 5 });
    expect(primeira.itens).toHaveLength(5);
    expect(primeira.proximoCursor).not.toBeNull();
    const segunda = await api.listarAtendimentos({ limite: 5, cursor: primeira.proximoCursor ?? "" });
    const ids = new Set([...primeira.itens, ...segunda.itens].map((a) => a.id));
    expect(ids.size).toBe(10);
  });

  it("conta webhook repetido sem criar atendimento", () => {
    const motor = criarMotor(3);
    const eventos: string[] = [];
    motor.aoEmitir((e) => eventos.push(e.tipo));
    motor.aquecer(400);
    const panorama = motor.panoramaOperador();
    expect(panorama.webhooksRepetidos).toBeGreaterThan(0);
    expect(eventos.filter((t) => t === "webhook.repetido")).toHaveLength(panorama.webhooksRepetidos);
  });

  it("empresa inexistente devolve 404", async () => {
    const api = criarCliente(transporteSimulado(criarMotor()));
    await expect(api.panoramaEmpresa("nao-existe")).rejects.toMatchObject({ status: 404 });
  });
});
