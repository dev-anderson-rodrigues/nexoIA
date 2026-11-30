import { describe, expect, it } from "vitest";
import { conferirResposta, dividir, limitesDe, prepararEnvio } from "../src/index.js";
import { provedor } from "./apoio.js";

const m = provedor();
const limites = limitesDe(m, { max_caracteres: 300, max_mensagens: 2 });

const longa =
  "Olá! Entendo perfeitamente a sua situação e sinto muito pelo transtorno. Para tentar resolver, você pode:\n1. Reiniciar o roteador\n2. Verificar se os cabos estão bem conectados\n3. Aguardar alguns minutos\nSe nada disso funcionar, posso abrir um chamado técnico. Você já tentou reiniciar? Quer que eu abra o chamado agora?";

describe("conferência da resposta", () => {
  it("usa o estilo da empresa por cima do pacote", () => {
    expect(limitesDe(m).maxCaracteres).toBe(150);
    expect(limites.maxCaracteres).toBe(300);
  });

  it("aponta tamanho, lista e perguntas a mais", () => {
    const tipos = conferirResposta(longa, limites).map((p) => p.tipo);
    expect(tipos).toEqual(["tamanho", "perguntas", "lista"]);
  });

  it("passa a resposta curta", () => {
    expect(
      conferirResposta(
        "Vamos ver isso. Tira o roteador da tomada por 30 segundos e liga de novo. Voltou?",
        limites,
      ),
    ).toEqual([]);
  });

  it("acha palavra proibida sem ligar para acento e maiúscula", () => {
    expect(conferirResposta("Seu acesso está BLOQUEADO.", limites)).toEqual([
      { tipo: "palavra_proibida", palavra: "bloqueado" },
    ]);
  });

  it("conta emoji conforme o estilo", () => {
    expect(conferirResposta("Pronto 👍", limites)).toMatchObject([{ tipo: "emoji" }]);
    expect(conferirResposta("Pronto 👍", limitesDe(m, { emoji: "moderado" }))).toEqual([]);
  });
});

describe("envio", () => {
  it("pede reescrita na primeira falha", () => {
    expect(prepararEnvio(longa, limites).acao).toBe("reescrever");
  });

  it("depois da reescrita, divide nos pontos finais se o problema for só tamanho", () => {
    const curta = limitesDe(m, { max_caracteres: 80, max_mensagens: 2 });
    const texto =
      "Já vi aqui que tem uma manutenção na sua região. A previsão é voltar até as 18h. Te aviso quando normalizar.";
    const r = prepararEnvio(texto, curta, true);
    expect(r).toEqual({
      acao: "enviar",
      reescrita: true,
      partes: [
        "Já vi aqui que tem uma manutenção na sua região. A previsão é voltar até as 18h.",
        "Te aviso quando normalizar.",
      ],
    });
  });

  it("não divide quando sobraria mensagem demais", () => {
    const curta = limitesDe(m, { max_caracteres: 80, max_mensagens: 2 });
    const tres = ["a", "b", "c"].map((l) => l.repeat(70) + ".").join(" ");
    expect(dividir(tres, curta)).toBeNull();
    expect(dividir(tres, { ...curta, maxMensagens: 3 })).toHaveLength(3);
  });

  it("falha quando a reescrita ainda tem lista", () => {
    expect(prepararEnvio("Escolha:\n- A\n- B", limites, true).acao).toBe("falhou");
  });
});
