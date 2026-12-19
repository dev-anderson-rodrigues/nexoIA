import type { PanoramaOperador } from "@nexoia/contratos";
import { AvisoErro } from "../../ui/aviso-erro";
import { Esqueleto } from "../../ui/esqueleto";
import { formatarInteiro, formatarMilhares, formatarMoeda } from "../../ui/formatos";
import { useTitulo } from "../../ui/usar-titulo";
import { usePanoramaOperador } from "./consultas";
import type { Numero } from "./faixa-numeros";
import { FaixaNumeros } from "./faixa-numeros";

export function numerosDoPanorama(p: PanoramaOperador): Numero[] {
  return [
    {
      rotulo: "Em atendimento",
      valor: formatarInteiro(p.contagens.atendimento),
      apoio: `${formatarInteiro(p.contagens.triagem)} na triagem`,
    },
    { rotulo: "Na fila", valor: formatarInteiro(p.contagens.fila), apoio: "aguardando triagem" },
    { rotulo: "Com humano", valor: formatarInteiro(p.contagens.humano), apoio: "transferidos" },
    { rotulo: "Resolvidos hoje", valor: formatarInteiro(p.resolvidosHoje), apoio: "desde 00:00" },
    {
      rotulo: "Custo de IA hoje",
      valor: formatarMoeda(p.custo.centavos),
      apoio: `${formatarMilhares(p.custo.tokens)} tokens`,
    },
    {
      rotulo: "Webhooks repetidos",
      valor: formatarInteiro(p.webhooksRepetidos),
      apoio: "ignorados por idempotência",
    },
  ];
}

export function TelaOperacao() {
  useTitulo("Operação");
  const panorama = usePanoramaOperador();
  const empresas = panorama.data ? [...panorama.data.empresas].sort((a, b) => b.ativos - a.ativos) : null;
  return (
    <>
      {!(panorama.isError && !panorama.data) && (
        <FaixaNumeros numeros={panorama.data ? numerosDoPanorama(panorama.data) : null} />
      )}
      <section className="mx-auto max-w-5xl px-4 py-6" aria-labelledby="titulo-empresas">
        <h1 id="titulo-empresas" className="mb-3 text-base font-semibold">
          Empresas
        </h1>
        {panorama.isError && !panorama.data ? (
          <AvisoErro erro={panorama.error} aoTentar={() => void panorama.refetch()} />
        ) : (
          <div aria-busy={!empresas} className="overflow-x-auto rounded-lg border border-linha bg-painel">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="text-left text-xs text-sutil">
                  <th className="px-4 py-2.5 font-medium">Empresa</th>
                  <th className="hidden w-36 px-4 py-2.5 font-medium sm:table-cell">Ramo</th>
                  <th className="w-24 px-4 py-2.5 font-medium">IA</th>
                  <th className="w-20 px-4 py-2.5 text-right font-medium">Ativos</th>
                </tr>
              </thead>
              <tbody>
                {empresas
                  ? empresas.map((e) => (
                      <tr key={e.id} className="border-t border-linha">
                        <td className="truncate px-4 py-3 font-medium" title={e.nome}>
                          {e.nome}
                        </td>
                        <td className="hidden truncate px-4 py-3 text-suave sm:table-cell">{e.ramo}</td>
                        <td className={e.iaLigada ? "px-4 py-3 text-menta" : "px-4 py-3 text-sutil"}>
                          {e.iaLigada ? "Ligada" : "Desligada"}
                        </td>
                        <td className="numeros px-4 py-3 text-right">{formatarInteiro(e.ativos)}</td>
                      </tr>
                    ))
                  : Array.from({ length: 4 }, (_, i) => (
                      <tr key={i} className="border-t border-linha">
                        <td className="px-4 py-3.5" colSpan={4}>
                          <Esqueleto className="h-4 w-full" />
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
            {panorama.data && panorama.data.totalEmpresas > panorama.data.empresas.length && (
              <p className="border-t border-linha px-4 py-2.5 text-xs text-sutil">
                Mostrando as {formatarInteiro(panorama.data.empresas.length)} empresas com mais atendimentos
                ativos, de {formatarInteiro(panorama.data.totalEmpresas)}.
              </p>
            )}
          </div>
        )}
      </section>
    </>
  );
}
