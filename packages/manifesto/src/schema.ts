import { z } from "zod";

const nome = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, "use só letras minúsculas, números e _, começando por letra");
const listaDeNomes = z.array(nome);
const condicao = z.string().min(1);
const duracao = z.string().regex(/^\d+(m|h|d)$/, "use um número seguido de m, h ou d, como 2h");
const destino = z
  .string()
  .regex(/^(humano(:[a-z][a-z0-9_]*)?|setor_anterior|[a-z][a-z0-9_]*)$/, "destino inválido");

export const regraDeRoteamento = z.object({ se: condicao, para: destino }).strict();

const regraDeFala = z.object({ se: condicao, dizer: nome }).strict();
const regraDeValor = z.object({ se: condicao, valor: nome }).strict();

export const etapa = z
  .object({
    cenarios: listaDeNomes.optional(),
    cenarios_por_situacao: z.record(nome, nome).optional(),
    abertura: z.array(regraDeFala).optional(),
    antes_de_transferir: z.array(regraDeFala).optional(),
    prioridade: z.array(regraDeValor).optional(),
    acao_de_entrada: nome.optional(),
    fora_do_horario: nome.optional(),
    encerramento: nome.optional(),
    antes: listaDeNomes.optional(),
  })
  .catchall(z.unknown())
  .refine((e) => e.cenarios !== undefined || e.cenarios_por_situacao !== undefined, {
    message: "a etapa precisa de cenarios ou cenarios_por_situacao",
  });

export const capacidade = z
  .object({
    antes: listaDeNomes.optional(),
    exige: nome.optional(),
    bloqueia_se: nome.optional(),
    bloqueia_se_contexto: nome.optional(),
    se_visita: nome.optional(),
    maximo_por_atendimento: z.number().int().positive().optional(),
    maximo_por_item: z.number().int().positive().optional(),
    tentativas: z.number().int().positive().optional(),
    depois: destino.optional(),
  })
  .strict();

const opcaoDeMenu = z
  .object({ opcao: z.string().min(1), blocos: z.array(z.string().min(1)).min(1) })
  .strict();

export const modeloDeFluxo = z.object({ menu_principal: z.array(opcaoDeMenu).min(1) }).strict();

export const evento = z
  .object({
    exige: nome.optional(),
    ligado_por: z
      .string()
      .regex(/^escolha\.[a-z][a-z0-9_]*$/, "use escolha.<ponto_de_escolha>")
      .optional(),
    depois_de: duracao.optional(),
    acao: nome.optional(),
    se_voltou_a_cair: nome.optional(),
    sem_resposta: nome.optional(),
  })
  .strict();

export const pontoDeEscolha = z
  .object({
    opcoes: z.record(nome, z.record(z.string(), z.unknown())),
    padrao: nome,
  })
  .strict()
  .superRefine((p, ctx) => {
    const chaves = Object.keys(p.opcoes);
    if (chaves.length < 2)
      ctx.addIssue({
        code: "custom",
        path: ["opcoes"],
        message: "um ponto de escolha precisa de duas opções",
      });
    if (!chaves.includes(p.padrao))
      ctx.addIssue({
        code: "custom",
        path: ["padrao"],
        message: `o padrão "${p.padrao}" não está entre as opções`,
      });
  });

export const politicas = z
  .object({
    limite_de_caracteres: z.number().int().min(80).max(1000),
    uma_pergunta_por_mensagem: z.boolean(),
    palavras_proibidas: z.array(z.string().min(1)).default([]),
    travas_legais: z.literal("do_motor", {
      errorMap: () => ({ message: "as travas legais são sempre do motor e não podem ser desligadas" }),
    }),
    proibicoes: listaDeNomes.default([]),
    proibicoes_que_a_escolha_libera: z.record(nome, listaDeNomes).default({}),
    falha_de_ferramenta: nome,
    aguarde: nome,
    encerramento: z
      .object({
        pergunta_final: z.boolean(),
        despedida_por_horario: z.boolean(),
        protocolo: nome,
      })
      .strict(),
  })
  .strict();

export const transferencias = z
  .object({
    limite_por_atendimento: z.number().int().min(1).max(10),
    depois_do_limite: destino,
    mensagem_de_passagem: nome,
    cartao_de_passagem: listaDeNomes.min(1),
  })
  .strict();

export const manifesto = z
  .object({
    pacote: z.string().regex(/^[a-z][a-z0-9-]*$/, "use letras minúsculas, números e hífen"),
    versao: z.number().int().positive(),
    modulos: z.record(nome, z.enum(["obrigatorio", "opcional"])).default({}),
    entrada: z.object({ de: nome, traz: nome, se_falta: listaDeNomes, entao: nome }).strict(),
    contexto: listaDeNomes.min(1),
    roteamento: z.array(regraDeRoteamento).min(1),
    etapas: z.record(nome, etapa),
    capacidades: z.record(nome, capacidade).default({}),
    ferramentas_da_ia: z.record(nome, listaDeNomes).default({}),
    modelos_de_fluxo: z.record(nome, modeloDeFluxo).default({}),
    eventos: z.record(nome, evento).default({}),
    pontos_de_escolha: z.record(nome, pontoDeEscolha).default({}),
    politicas,
    transferencias,
  })
  .strict();

export type Manifesto = z.infer<typeof manifesto>;
export type Etapa = z.infer<typeof etapa>;
export type Capacidade = z.infer<typeof capacidade>;
export type PontoDeEscolha = z.infer<typeof pontoDeEscolha>;
export type RegraDeRoteamento = z.infer<typeof regraDeRoteamento>;
