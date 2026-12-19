import { Esqueleto } from "../../ui/esqueleto";

export interface Numero {
  rotulo: string;
  valor: string;
  apoio: string;
}

export function FaixaNumeros({ numeros }: { numeros: readonly Numero[] | null }) {
  const itens = numeros ?? Array.from({ length: 6 }, (_, i) => ({ rotulo: String(i), valor: "", apoio: "" }));
  return (
    <section
      aria-label="Números da operação"
      aria-busy={!numeros}
      className="grid grid-cols-2 gap-px border-b border-linha bg-linha sm:grid-cols-3 xl:grid-cols-6"
    >
      {itens.map((n) => (
        <div key={n.rotulo} className="h-[84px] bg-fundo px-4 py-3">
          {numeros ? (
            <>
              <small className="block truncate text-xs text-suave">{n.rotulo}</small>
              <strong className="numeros mt-0.5 block truncate text-[22px] leading-tight font-medium">
                {n.valor}
              </strong>
              <em className="block truncate text-xs text-sutil not-italic">{n.apoio}</em>
            </>
          ) : (
            <>
              <Esqueleto className="h-3 w-20" />
              <Esqueleto className="mt-2 h-6 w-14" />
              <Esqueleto className="mt-2 h-3 w-24" />
            </>
          )}
        </div>
      ))}
    </section>
  );
}
