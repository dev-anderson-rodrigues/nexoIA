import { Link, Outlet } from "@tanstack/react-router";
import type { EstadoConexao } from "../tempo-real/canal";
import { useEstadoConexao, useTempoReal } from "../tempo-real/usar-tempo-real";
import { cn } from "../ui/cn";
import { useServicos } from "./servicos";

const areas = [
  { para: "/operacao", rotulo: "Operação" },
  { para: "/configuracao", rotulo: "Configuração" },
] as const;

const textoConexao: Record<EstadoConexao, string> = {
  conectando: "conectando",
  conectado: "ao vivo",
  reconectando: "reconectando",
  desconectado: "desconectado",
};

export function Casca() {
  useTempoReal();
  const conexao = useEstadoConexao();
  const { simulacao } = useServicos();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linha bg-gradient-to-b from-topo to-fundo px-4 py-3">
        <span className="text-lg font-semibold tracking-tight">
          nexo<span className="text-lima">IA</span>
        </span>
        <nav aria-label="Áreas" className="flex gap-0.5">
          {areas.map((a) => (
            <Link
              key={a.para}
              to={a.para}
              className="inline-flex min-h-10 items-center rounded-md px-3 text-sm text-suave hover:text-texto"
              activeProps={{ className: "bg-ativo text-texto", "aria-current": "page" }}
            >
              {a.rotulo}
            </Link>
          ))}
        </nav>
        <span
          role="status"
          className={cn(
            "ml-auto inline-flex items-center gap-1.5 text-xs",
            conexao === "conectado" ? "text-menta" : conexao === "desconectado" ? "text-coral" : "text-ambar",
          )}
        >
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {textoConexao[conexao]}
        </span>
        {simulacao && (
          <span className="rounded-sm border border-linha-forte px-2 py-0.5 text-xs text-suave">
            Dados simulados
          </span>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
