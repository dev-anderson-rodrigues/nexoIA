import type { FiltroAtendimentos, FiltroEmpresas } from "@nexoia/contratos";

export const chaves = {
  tudoDaOperacao: ["operacao"] as const,
  panoramas: ["operacao", "panorama"] as const,
  panoramaOperador: () => ["operacao", "panorama", "operador"] as const,
  panoramaEmpresa: (empresaId: string) => ["operacao", "panorama", "empresa", empresaId] as const,
  empresas: (filtro: FiltroEmpresas) => ["operacao", "empresas", filtro] as const,
  atendimentos: (filtro: FiltroAtendimentos) => ["operacao", "atendimentos", filtro] as const,
  configuracao: () => ["configuracao"] as const,
};
