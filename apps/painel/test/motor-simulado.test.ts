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

describe("motor simulado, idempotência e consultas", () => {
  it("mesma chave com outro corpo é recusada", async () => {
    const api = criarCliente(transporteSimulado(criarMotor()));
    const dados = { versaoBase: configuracaoExemplo.versao, configuracao: configuracaoExemplo.configuracao };
    await api.salvarConfiguracao(dados, "k");
    const outro = structuredClone(dados);
    outro.configuracao.limites.workers = 32;
    await expect(api.salvarConfiguracao(outro, "k")).rejects.toMatchObject({
      status: 422,
      codigo: "chave_reutilizada",
    });
  });

  it("chave já usada devolve a resposta guardada antes de validar", async () => {
    const motor = criarMotor();
    const dados = { versaoBase: configuracaoExemplo.versao, configuracao: configuracaoExemplo.configuracao };
    const primeira = motor.salvarConfiguracao(dados, "k", "Teste");
    expect(motor.salvarConfiguracao(structuredClone(dados), "k", "Teste")).toEqual(primeira);
  });

  it("consulta inválida devolve 400", async () => {
    const api = criarCliente(transporteSimulado(criarMotor()));
    await expect(api.listarAtendimentos({ limite: 500 })).rejects.toMatchObject({
      status: 400,
      codigo: "consulta_invalida",
    });
    await expect(api.listarAtendimentos({ cursor: "lixo" })).rejects.toMatchObject({ status: 400 });
  });

  it("paginação não repete itens quando chegam atendimentos novos", async () => {
    const motor = criarMotor();
    motor.aquecer(120);
    const api = criarCliente(transporteSimulado(motor));
    const primeira = await api.listarAtendimentos({ limite: 10 });
    for (let i = 0; i < 5; i += 1) motor.receberMensagem();
    const segunda = await api.listarAtendimentos({ limite: 10, cursor: primeira.proximoCursor ?? "" });
    const ids = [...primeira.itens, ...segunda.itens].map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("versão do atendimento só cresce", () => {
    const motor = criarMotor();
    const versoes = new Map<string, number>();
    let voltou = false;
    motor.aoEmitir((e) => {
      if (e.tipo !== "atendimento.atualizado" && e.tipo !== "atendimento.criado") return;
      const anterior = versoes.get(e.atendimento.id) ?? 0;
      if (e.atendimento.versao <= anterior) voltou = true;
      versoes.set(e.atendimento.id, e.atendimento.versao);
    });
    motor.aquecer(200);
    expect(voltou).toBe(false);
  });

  it("panorama do operador soma os números das empresas", async () => {
    const motor = criarMotor();
    motor.aquecer(150);
    const api = criarCliente(transporteSimulado(motor));
    const operador = await api.panoramaOperador();
    const porEmpresa = await Promise.all(operador.empresas.map((e) => api.panoramaEmpresa(e.id)));
    expect(porEmpresa.reduce((s, p) => s + p.resolvidosHoje, 0)).toBe(operador.resolvidosHoje);
    expect(operador.totalEmpresas).toBe(operador.empresas.length);
  });

  it("lista empresas por página", async () => {
    const api = criarCliente(transporteSimulado(criarMotor()));
    const p1 = await api.listarEmpresas({ limite: 2 });
    const p2 = await api.listarEmpresas({ limite: 2, cursor: p1.proximoCursor ?? "" });
    expect(p1.total).toBe(5);
    expect(new Set([...p1.itens, ...p2.itens].map((e) => e.id)).size).toBe(4);
  });
});
