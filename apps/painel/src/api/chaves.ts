import type { FiltroAtendimentos } from "@nexoia/contratos";

export const chaves = {
  tudoDaOperacao: ["operacao"] as const,
  panoramaOperador: () => ["operacao", "panorama"] as const,
  panoramaEmpresa: (empresaId: string) => ["operacao", "empresa", empresaId] as const,
  atendimentos: (filtro: FiltroAtendimentos) => ["operacao", "atendimentos", filtro] as const,
  configuracao: () => ["configuracao"] as const,
};
