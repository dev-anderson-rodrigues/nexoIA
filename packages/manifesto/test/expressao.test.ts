import { describe, expect, it } from "vitest";
import { avaliar, ErroDeExpressao, lerExpressao, nomesUsados } from "../src/index.js";

const v = (texto: string, valores: Record<string, unknown>) => avaliar(lerExpressao(texto), valores);

describe("condições", () => {
  it("respeita a precedência de not, and e or", () => {
    expect(v("a or b and c", { a: false, b: true, c: false })).toBe(false);
    expect(v("a or b and c", { a: true, b: false, c: false })).toBe(true);
    expect(v("not a and b", { a: false, b: true })).toBe(true);
    expect(v("not (a or b)", { a: false, b: true })).toBe(false);
  });

  it("compara valores e listas", () => {
    expect(v("humor == irritado", { humor: "irritado" })).toBe(true);
    expect(v("humor != irritado", { humor: "calmo" })).toBe(true);
    expect(v("contrato.status in [inativo, cancelado]", { contrato: { status: "cancelado" } })).toBe(true);
    expect(v("contrato.status in [inativo, cancelado]", { contrato: { status: "ativo" } })).toBe(false);
    expect(v("contrato.status in [inativo]", {})).toBe(false);
  });

  it("trata lista vazia e zero como falso", () => {
    expect(v("chamados_abertos", { chamados_abertos: [] })).toBe(false);
    expect(v("chamados_abertos", { chamados_abertos: [1] })).toBe(true);
    expect(v("faturas_em_aberto", { faturas_em_aberto: 0 })).toBe(false);
  });

  it("lista os nomes usados", () => {
    expect(nomesUsados(lerExpressao("a and escolha.x == sim or c.d in [e]"))).toEqual([
      ["a"],
      ["escolha", "x"],
      ["c", "d"],
    ]);
  });

  it("recusa condição mal formada", () => {
    for (const texto of ["", "a and", "(a or b", "a in b", "a == ", "a b", "A"])
      expect(() => lerExpressao(texto)).toThrow(ErroDeExpressao);
  });
});
