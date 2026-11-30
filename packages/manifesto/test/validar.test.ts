import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { validarObjeto, validarYaml } from "../src/index.js";

const caminho = fileURLToPath(new URL("../../../pacotes/provedor/manifesto.yaml", import.meta.url));
const texto = readFileSync(caminho, "utf8");
const provedor = () => parse(texto) as Record<string, any>;

function problemas(dados: unknown) {
  const r = validarObjeto(dados);
  if (r.ok) throw new Error("esperava falha");
  return r.problemas;
}

describe("manifesto do Provedor", () => {
  it("é válido", () => {
    const r = validarYaml(texto);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.manifesto.versao).toBe(4);
      expect(Object.keys(r.manifesto.etapas)).toEqual([
        "triagem",
        "suporte",
        "financeiro",
        "comercial",
        "vendas",
      ]);
    }
  });
});

describe("recusas", () => {
  it("não deixa desligar as travas legais", () => {
    const m = provedor();
    m.politicas.travas_legais = "desligadas";
    expect(problemas(m)).toContainEqual({
      caminho: "politicas.travas_legais",
      mensagem: "as travas legais são sempre do motor e não podem ser desligadas",
    });
  });

  it("aponta roteamento para etapa que não existe", () => {
    const m = provedor();
    m.roteamento[5].para = "ouvidoria";
    expect(problemas(m)).toContainEqual({
      caminho: "roteamento[5].para",
      mensagem: 'a etapa "ouvidoria" não existe',
    });
  });

  it("aponta condição com nome fora do contexto", () => {
    const m = provedor();
    m.etapas.suporte.reincidencia.se = "cliente_vip";
    expect(problemas(m)).toContainEqual({
      caminho: "etapas.suporte.reincidencia.se",
      mensagem: '"cliente_vip" não está no contexto nem é um sinal do motor',
    });
  });

  it("aponta ponto de escolha que não existe", () => {
    const m = provedor();
    m.roteamento[3].se = "risco_de_cancelamento and escolha.retencao_vip == humano";
    expect(problemas(m)).toContainEqual({
      caminho: "roteamento[3].se",
      mensagem: '"escolha.retencao_vip" não é um ponto de escolha do pacote',
    });
  });

  it("aponta erro de sintaxe na condição", () => {
    const m = provedor();
    m.roteamento[0].se = "pediu_humano or";
    const [p] = problemas(m);
    expect(p?.caminho).toBe("roteamento[0].se");
    expect(p?.mensagem).toMatch(/^condição inválida/);
  });

  it("exige que o padrão esteja entre as opções", () => {
    const m = provedor();
    m.pontos_de_escolha.retomada_de_lead.padrao = "talvez";
    expect(problemas(m)).toContainEqual({
      caminho: "pontos_de_escolha.retomada_de_lead.padrao",
      mensagem: 'o padrão "talvez" não está entre as opções',
    });
  });

  it("recusa chave desconhecida na capacidade", () => {
    const m = provedor();
    m.capacidades.gerar_pix.maximo_por_dia = 2;
    expect(problemas(m)[0]?.caminho).toBe("capacidades.gerar_pix");
  });

  it("limita o tamanho da resposta", () => {
    const m = provedor();
    m.politicas.limite_de_caracteres = 20;
    expect(problemas(m)[0]?.caminho).toBe("politicas.limite_de_caracteres");
  });

  it("evento ligado a escolha que não existe", () => {
    const m = provedor();
    m.eventos.lead_sem_resposta.ligado_por = "escolha.retomar";
    expect(problemas(m)).toContainEqual({
      caminho: "eventos.lead_sem_resposta.ligado_por",
      mensagem: 'o ponto de escolha "retomar" não existe',
    });
  });

  it("devolve a linha quando o YAML está quebrado", () => {
    const r = validarYaml("pacote: x\n  versao: [1");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problemas[0]?.caminho).toMatch(/^linha \d+$/);
  });
});
