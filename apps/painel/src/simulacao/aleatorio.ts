export type Aleatorio = () => number;

export function aleatorioComSemente(semente: number): Aleatorio {
  let estado = semente >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sortear<T>(lista: readonly T[], aleatorio: Aleatorio): T {
  const item = lista[Math.floor(aleatorio() * lista.length)];
  if (item === undefined) throw new Error("Lista vazia");
  return item;
}
