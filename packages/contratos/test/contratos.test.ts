import { describe, expect, it } from "vitest";
import {
  configuracaoProduto,
  configuracaoVersionada,
  criarDeduplicador,
  eventoOperacao,
  filtroAtendimentos,
  montarCaminho,
  rotas,
  salvarConfiguracao,
  versaoMaisNova,
} from "../src/index.js";
import { configuracaoExemplo, empresasExemplo } from "../src/exemplos.js";

const atendimento = {
  id: "AT-4811",
  empresaId: "vale-fibra",
  setorId: "suporte",
  cliente: { nome: "Mariana Okamoto" },
  assunto: "Internet caindo à noite",
  estado: "atendimento",
  atendente: { id: "lara", nome: "Lara" },
  modelo: "gemini-flash",
  versao: 3,
  criadoEm: "2026-12-18T13:00:00.000Z",
  atualizadoEm: "2026-12-18T13:02:00.000Z",
};

describe("configuração do produto", () => {
  it("aceita o exemplo", () => {
    expect(configuracaoVersionada.safeParse(configuracaoExemplo).success).toBe(true);
  });

  it("recusa política apontando para modelo indisponível", () => {
    const cfg = structuredClone(configuracaoExemplo.configuracao);
    cfg.politica.padrao = "gemini-pro";
    const r = configuracaoProduto.safeParse(cfg);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["politica", "padrao"]);
  });

  it("recusa modelo de provedor que não existe", () => {
    const cfg = structuredClone(configuracaoExemplo.configuracao);
    cfg.provedores = cfg.provedores.filter((p) => p.id !== "anthropic");
    const r = configuracaoProduto.safeParse(cfg);
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path.join(".") === "modelos.2.provedorId")).toBe(true);
  });

  it("o corpo de salvar recusa o uso calculado", () => {
    const r = salvarConfiguracao.safeParse({
      versaoBase: 14,
      configuracao: configuracaoExemplo.configuracao,
      uso: configuracaoExemplo.uso,
    });
    expect(r.success).toBe(false);
  });

  it("recusa ids repetidos", () => {
    const cfg = structuredClone(configuracaoExemplo.configuracao);
    const primeiro = cfg.modelos[0]!;
    cfg.modelos.push({ ...primeiro });
    const r = configuracaoProduto.safeParse(cfg);
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.message === "Id repetido")).toBe(true);
  });

  it("recusa pacote com ferramenta que não existe", () => {
    const cfg = structuredClone(configuracaoExemplo.configuracao);
    cfg.pacotes[0]!.ferramentas.push("nao_existe");
    expect(configuracaoProduto.safeParse(cfg).success).toBe(false);
  });

  it("recusa memória com detalhe maior que a janela", () => {
    const cfg = structuredClone(configuracaoExemplo.configuracao);
    cfg.memoria.janelaMeses = 1;
    cfg.memoria.periodoDetalheDias = 60;
    expect(configuracaoProduto.safeParse(cfg).success).toBe(false);
  });
});

describe("eventos da operação", () => {
  it("valida um evento de atendimento", () => {
    const r = eventoOperacao.safeParse({
      id: "ev-1",
      empresaId: "vale-fibra",
      ocorridoEm: "2026-12-18T13:02:00.000Z",
      sequencia: 1,
      tipo: "atendimento.atualizado",
      atendimento,
    });
    expect(r.success).toBe(true);
  });

  it("recusa tipo desconhecido", () => {
    const r = eventoOperacao.safeParse({
      id: "ev-2",
      empresaId: "vale-fibra",
      ocorridoEm: "2026-12-18T13:02:00.000Z",
      sequencia: 2,
      tipo: "atendimento.apagado",
    });
    expect(r.success).toBe(false);
  });

  it("o deduplicador aceita cada id uma vez só", () => {
    const primeiraVez = criarDeduplicador(2);
    expect(primeiraVez("a")).toBe(true);
    expect(primeiraVez("a")).toBe(false);
    expect(primeiraVez("b")).toBe(true);
    expect(primeiraVez("c")).toBe(true);
    expect(primeiraVez("a")).toBe(true);
  });

  it("só uma versão maior substitui a atual", () => {
    expect(versaoMaisNova(atendimento, { versao: 2 })).toBe(false);
    expect(versaoMaisNova(atendimento, { versao: 3 })).toBe(false);
    expect(versaoMaisNova(atendimento, { versao: 4 })).toBe(true);
    expect(versaoMaisNova(undefined, { versao: 1 })).toBe(true);
  });

  it("sequência começa em 1", () => {
    const r = eventoOperacao.safeParse({
      id: "ev-0",
      empresaId: "vale-fibra",
      ocorridoEm: "2026-12-18T13:02:00.000Z",
      sequencia: 0,
      tipo: "webhook.repetido",
      mensagemId: "wamid.x",
    });
    expect(r.success).toBe(false);
  });
});

describe("rotas", () => {
  it("monta caminho com parâmetro escapado", () => {
    expect(montarCaminho(rotas.panoramaEmpresa.caminho, { empresaId: "vale fibra" })).toBe(
      "/v1/operacao/empresas/vale%20fibra",
    );
  });

  it("falha sem parâmetro obrigatório", () => {
    expect(() => montarCaminho(rotas.panoramaEmpresa.caminho)).toThrow("empresaId");
  });

  it("limita a página de atendimentos", () => {
    expect(filtroAtendimentos.safeParse({ limite: "500" }).success).toBe(false);
    expect(filtroAtendimentos.parse({}).limite).toBe(50);
  });

  it("salvar configuração exige chave de idempotência", () => {
    expect(rotas.salvarConfiguracao.cabecalhos).toContain("Idempotency-Key");
  });
});

describe("exemplos", () => {
  it("ids de empresa são únicos", () => {
    const ids = empresasExemplo.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
