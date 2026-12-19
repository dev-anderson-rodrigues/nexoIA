import { z } from "zod";
import { identificador, instante, inteiroNaoNegativo } from "./comum.js";

export const statusProvedor = z.enum(["ativo", "sem_chave", "erro"]);

export const provedor = z.object({
  id: identificador,
  nome: z.string().min(1).max(80),
  tipo: z.string().min(1).max(40),
});

export const modelo = z.object({
  id: identificador,
  nome: z.string().min(1).max(80),
  provedorId: identificador,
  uso: z.string().max(120),
  precoEntradaCentavos: inteiroNaoNegativo.nullable(),
  precoSaidaCentavos: inteiroNaoNegativo.nullable(),
  disponivel: z.boolean(),
});

export const etapasPolitica = ["triagem", "padrao", "sensivel", "resumo"] as const;

export const politica = z.object({
  triagem: identificador,
  padrao: identificador,
  sensivel: identificador,
  resumo: identificador,
});

export const ferramenta = z.object({
  id: identificador,
  nome: z.string().min(1).max(80),
  descricao: z.string().max(200),
  tipo: z.enum(["leitura", "escrita"]),
  conector: z.string().min(1).max(40),
  ativa: z.boolean(),
});

export const pacote = z.object({
  id: identificador,
  nome: z.string().min(1).max(80),
  setores: z.array(z.object({ id: identificador, nome: z.string().min(1).max(80) })),
  ferramentas: z.array(identificador),
});

export const memoria = z.object({
  janelaMeses: z.number().int().min(1).max(24),
  periodoDetalheDias: z.number().int().min(7).max(90),
  tetoTokens: z.number().int().min(500).max(4000),
  reconstruirACada: z.number().int().min(5).max(100),
});

export const limites = z.object({
  conversasPorAtendente: z.number().int().min(1).max(10),
  atendentesPorSetor: z.number().int().min(1).max(50),
  workers: z.number().int().min(1).max(64),
  tempoLimiteSegundos: z.number().int().min(5).max(120),
  novasTentativas: z.number().int().min(0).max(6),
});

export const configuracaoProduto = z
  .object({
    provedores: z.array(provedor),
    modelos: z.array(modelo),
    politica,
    gatilhosSensiveis: z.array(z.string().trim().min(1).max(120)).max(50),
    ferramentas: z.array(ferramenta),
    pacotes: z.array(pacote),
    memoria,
    limites,
  })
  .superRefine((cfg, ctx) => {
    const listas = [
      ["provedores", cfg.provedores],
      ["modelos", cfg.modelos],
      ["ferramentas", cfg.ferramentas],
      ["pacotes", cfg.pacotes],
    ] as const;
    listas.forEach(([nome, lista]) => {
      const vistos = new Set<string>();
      lista.forEach((item, i) => {
        if (vistos.has(item.id)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [nome, i, "id"], message: "Id repetido" });
        }
        vistos.add(item.id);
      });
    });
    const ferramentas = new Set(cfg.ferramentas.map((f) => f.id));
    cfg.pacotes.forEach((p, i) => {
      p.ferramentas.forEach((f, j) => {
        if (!ferramentas.has(f)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["pacotes", i, "ferramentas", j],
            message: "Ferramenta não cadastrada",
          });
        }
      });
    });
    const provedores = new Set(cfg.provedores.map((p) => p.id));
    cfg.modelos.forEach((m, i) => {
      if (!provedores.has(m.provedorId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["modelos", i, "provedorId"],
          message: "Provedor não cadastrado",
        });
      }
    });
    const disponiveis = new Set(cfg.modelos.filter((m) => m.disponivel).map((m) => m.id));
    etapasPolitica.forEach((etapa) => {
      if (!disponiveis.has(cfg.politica[etapa])) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["politica", etapa],
          message: "A política usa um modelo indisponível",
        });
      }
    });
    if (cfg.memoria.periodoDetalheDias > cfg.memoria.janelaMeses * 30) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["memoria", "periodoDetalheDias"],
        message: "O período com detalhe não pode passar da janela",
      });
    }
  });

export const usoDaConfiguracao = z.object({
  provedores: z.record(identificador, z.object({ status: statusProvedor })),
  ferramentas: z.record(identificador, z.object({ agentes: inteiroNaoNegativo })),
  pacotes: z.record(identificador, z.object({ empresas: inteiroNaoNegativo })),
});

export const configuracaoVersionada = z.object({
  versao: z.number().int().min(1),
  salvaEm: instante,
  salvaPor: z.string().min(1).max(120),
  configuracao: configuracaoProduto,
  uso: usoDaConfiguracao,
});

export const salvarConfiguracao = z
  .object({
    versaoBase: z.number().int().min(1),
    configuracao: configuracaoProduto,
  })
  .strict();

export type Provedor = z.infer<typeof provedor>;
export type Modelo = z.infer<typeof modelo>;
export type EtapaPolitica = (typeof etapasPolitica)[number];
export type Ferramenta = z.infer<typeof ferramenta>;
export type Pacote = z.infer<typeof pacote>;
export type ConfiguracaoProduto = z.infer<typeof configuracaoProduto>;
export type UsoDaConfiguracao = z.infer<typeof usoDaConfiguracao>;
export type StatusProvedor = z.infer<typeof statusProvedor>;
export type ConfiguracaoVersionada = z.infer<typeof configuracaoVersionada>;
export type SalvarConfiguracao = z.infer<typeof salvarConfiguracao>;
