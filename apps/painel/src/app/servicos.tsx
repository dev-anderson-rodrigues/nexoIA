import type { ReactNode } from "react";
import { createContext, useContext } from "react";
import type { ClienteApi } from "../api/cliente";
import type { CanalEventos } from "../tempo-real/canal";

export interface Servicos {
  api: ClienteApi;
  canal: CanalEventos;
  simulacao: boolean;
}

const ContextoServicos = createContext<Servicos | null>(null);

export function ProvedorServicos({ servicos, children }: { servicos: Servicos; children: ReactNode }) {
  return <ContextoServicos.Provider value={servicos}>{children}</ContextoServicos.Provider>;
}

export function useServicos() {
  const servicos = useContext(ContextoServicos);
  if (!servicos) throw new Error("useServicos fora do ProvedorServicos");
  return servicos;
}
