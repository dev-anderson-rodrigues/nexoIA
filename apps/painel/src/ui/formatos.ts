const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = new Intl.NumberFormat("pt-BR");
const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

export function formatarMoeda(centavos: number) {
  return moeda.format(centavos / 100);
}

export function formatarInteiro(valor: number) {
  return inteiro.format(valor);
}

export function formatarMilhares(valor: number) {
  return valor >= 1000
    ? `${(valor / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
    : inteiro.format(valor);
}

export function formatarDataHora(iso: string) {
  return dataHora.format(new Date(iso));
}

export function plural(quantidade: number, singular: string, varios: string) {
  return `${formatarInteiro(quantidade)} ${quantidade === 1 ? singular : varios}`;
}
