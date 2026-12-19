import { useQuery } from "@tanstack/react-query";
import { chaves } from "../../api/chaves";
import { useServicos } from "../../app/servicos";
import { AvisoErro } from "../../ui/aviso-erro";
import { Esqueleto } from "../../ui/esqueleto";
import { formatarDataHora, plural } from "../../ui/formatos";
import { useTitulo } from "../../ui/usar-titulo";

export function TelaConfiguracao() {
  useTitulo("Configuração");
  const { api } = useServicos();
  const consulta = useQuery({
    queryKey: chaves.configuracao(),
    queryFn: ({ signal }) => api.obterConfiguracao({ sinal: signal }),
  });
  const dados = consulta.data;
  const secoes = dados
    ? [
        {
          nome: "Provedores de modelo",
          resumo: plural(dados.configuracao.provedores.length, "provedor", "provedores"),
        },
        {
          nome: "Modelos",
          resumo: `${plural(dados.configuracao.modelos.filter((m) => m.disponivel).length, "disponível", "disponíveis")} de ${dados.configuracao.modelos.length}`,
        },
        {
          nome: "Gatilhos de casos sensíveis",
          resumo: plural(dados.configuracao.gatilhosSensiveis.length, "gatilho", "gatilhos"),
        },
        {
          nome: "Ferramentas",
          resumo: `${plural(dados.configuracao.ferramentas.filter((f) => f.ativa).length, "ativa", "ativas")} de ${dados.configuracao.ferramentas.length}`,
        },
        { nome: "Pacotes por ramo", resumo: plural(dados.configuracao.pacotes.length, "pacote", "pacotes") },
        {
          nome: "Resumo geral",
          resumo: `${plural(dados.configuracao.memoria.janelaMeses, "mês", "meses")}, teto de ${dados.configuracao.memoria.tetoTokens} tokens`,
        },
      ]
    : null;
  return (
    <section className="mx-auto max-w-3xl px-4 py-6" aria-labelledby="titulo-configuracao">
      <h1 id="titulo-configuracao" className="text-[22px] font-semibold tracking-tight">
        Configuração do produto
      </h1>
      <p className="mt-1 max-w-prose text-suave">
        Vale para todas as empresas. O que é de cada empresa é configurado no Nexohub.
      </p>
      <div className="mt-5">
        {consulta.isError && !dados ? (
          <AvisoErro erro={consulta.error} aoTentar={() => void consulta.refetch()} />
        ) : (
          <>
            <p className="mb-3 text-xs text-sutil">
              {dados ? (
                `Versão ${dados.versao}, salva por ${dados.salvaPor} em ${formatarDataHora(dados.salvaEm)}`
              ) : (
                <Esqueleto className="h-3 w-64" />
              )}
            </p>
            <ul aria-busy={!dados} className="divide-y divide-linha rounded-lg border border-linha bg-painel">
              {(secoes ?? Array.from({ length: 6 }, (_, i) => ({ nome: String(i), resumo: "" }))).map((s) => (
                <li key={s.nome} className="flex items-center justify-between gap-4 px-4 py-3">
                  {secoes ? (
                    <>
                      <span className="font-medium">{s.nome}</span>
                      <span className="text-sm text-suave">{s.resumo}</span>
                    </>
                  ) : (
                    <Esqueleto className="h-4 w-full" />
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
