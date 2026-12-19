import { z } from "zod";

export const identificador = z.string().min(1).max(64);

export const instante = z.string().datetime({ offset: true });

export const inteiroNaoNegativo = z.number().int().nonnegative();

export const erroApi = z.object({
  codigo: z.string().min(1),
  mensagem: z.string().min(1),
  detalhes: z.record(z.unknown()).optional(),
});

export const consultaPaginada = z.object({
  cursor: z.string().min(1).optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
});

export function pagina<T extends z.ZodTypeAny>(item: T) {
  return z.object({
    itens: z.array(item),
    proximoCursor: z.string().nullable(),
    total: inteiroNaoNegativo,
  });
}

export const codigosDeErro = [
  "consulta_invalida",
  "chave_ausente",
  "nao_autenticado",
  "sem_permissao",
  "empresa_nao_encontrada",
  "versao_desatualizada",
  "requisicao_em_andamento",
  "configuracao_invalida",
  "chave_reutilizada",
] as const;

export type CodigoDeErro = (typeof codigosDeErro)[number];
export type ErroApi = z.infer<typeof erroApi>;
export type ConsultaPaginada = z.input<typeof consultaPaginada>;
