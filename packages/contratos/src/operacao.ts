import { z } from "zod";
import { consultaPaginada, identificador, instante, inteiroNaoNegativo, pagina } from "./comum.js";

export const estadosAtendimento = ["fila", "triagem", "atendimento", "humano", "resolvido"] as const;

export const estadoAtendimento = z.enum(estadosAtendimento);

export const contagemPorEstado = z.object({
  fila: inteiroNaoNegativo,
  triagem: inteiroNaoNegativo,
  atendimento: inteiroNaoNegativo,
  humano: inteiroNaoNegativo,
  resolvido: inteiroNaoNegativo,
});

export const empresaResumo = z.object({
  id: identificador,
  nome: z.string().min(1).max(120),
  ramo: z.string().min(1).max(60),
  iaLigada: z.boolean(),
  ativos: inteiroNaoNegativo,
});

export const atendente = z.object({
  id: identificador,
  nome: z.string().min(1).max(60),
  carga: inteiroNaoNegativo,
  capacidade: z.number().int().min(1),
});

export const setorOperacao = z.object({
  id: identificador,
  nome: z.string().min(1).max(80),
  iaLigada: z.boolean(),
  ativos: inteiroNaoNegativo,
  atendentes: z.array(atendente),
});

export const custoDoDia = z.object({
  centavos: inteiroNaoNegativo,
  tokens: inteiroNaoNegativo,
});

export const limiteEmpresasNoPanorama = 50;

export const panoramaOperador = z.object({
  geradoEm: instante,
  empresas: z.array(empresaResumo).max(limiteEmpresasNoPanorama),
  totalEmpresas: inteiroNaoNegativo,
  contagens: contagemPorEstado,
  resolvidosHoje: inteiroNaoNegativo,
  custo: custoDoDia,
  webhooksRepetidos: inteiroNaoNegativo,
});

export const panoramaEmpresa = z.object({
  geradoEm: instante,
  empresa: empresaResumo,
  setores: z.array(setorOperacao),
  contagens: contagemPorEstado,
  resolvidosHoje: inteiroNaoNegativo,
  resolvidosSemHumanoPct: z.number().min(0).max(100),
  custo: custoDoDia.nullable(),
});

export const atendimento = z.object({
  id: identificador,
  empresaId: identificador,
  setorId: identificador.nullable(),
  cliente: z.object({ nome: z.string().min(1).max(120) }),
  assunto: z.string().min(1).max(280),
  estado: estadoAtendimento,
  atendente: z.object({ id: identificador, nome: z.string().min(1).max(60) }).nullable(),
  modelo: z.string().min(1).max(80).nullable(),
  versao: z.number().int().min(1),
  criadoEm: instante,
  atualizadoEm: instante,
});

export const filtroAtendimentos = consultaPaginada.extend({
  empresaId: identificador.optional(),
  setorId: identificador.optional(),
  estado: estadoAtendimento.optional(),
  busca: z.string().trim().min(1).max(80).optional(),
});

export const paginaAtendimentos = pagina(atendimento);

export const filtroEmpresas = consultaPaginada.extend({
  busca: z.string().trim().min(1).max(80).optional(),
});

export const paginaEmpresas = pagina(empresaResumo);

export type EstadoAtendimento = z.infer<typeof estadoAtendimento>;
export type ContagemPorEstado = z.infer<typeof contagemPorEstado>;
export type EmpresaResumo = z.infer<typeof empresaResumo>;
export type Atendente = z.infer<typeof atendente>;
export type SetorOperacao = z.infer<typeof setorOperacao>;
export type PanoramaOperador = z.infer<typeof panoramaOperador>;
export type PanoramaEmpresa = z.infer<typeof panoramaEmpresa>;
export type Atendimento = z.infer<typeof atendimento>;
export type FiltroAtendimentos = z.input<typeof filtroAtendimentos>;
export type PaginaAtendimentos = z.infer<typeof paginaAtendimentos>;
export type FiltroEmpresas = z.input<typeof filtroEmpresas>;
export type PaginaEmpresas = z.infer<typeof paginaEmpresas>;
