import { describe, expect, it } from "vitest";
import { lerAmbiente } from "../src/app/criar-servicos";

describe("ambiente", () => {
  it("em produção a simulação fica desligada sem configuração explícita", () => {
    expect(lerAmbiente({ PROD: true }).simulacao).toBe(false);
    expect(lerAmbiente({ PROD: true, VITE_SIMULACAO: "true" }).simulacao).toBe(true);
  });

  it("em desenvolvimento a simulação fica ligada por padrão", () => {
    expect(lerAmbiente({ PROD: false }).simulacao).toBe(true);
    expect(lerAmbiente({ PROD: false, VITE_SIMULACAO: "false" }).simulacao).toBe(false);
  });

  it("token vazio vira nulo", () => {
    expect(lerAmbiente({ VITE_TOKEN: "" }).token).toBeNull();
    expect(lerAmbiente({ VITE_TOKEN: "abc" }).token).toBe("abc");
  });

  it("token de desenvolvimento nunca vale no build de produção", () => {
    expect(lerAmbiente({ PROD: true, VITE_TOKEN: "abc" }).token).toBeNull();
  });
});
