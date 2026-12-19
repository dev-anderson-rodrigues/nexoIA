export function codificarCursor(a: string, b: string) {
  return btoa(encodeURIComponent(JSON.stringify([a, b]))).replace(/=+$/, "");
}

export function decodificarCursor(cursor: string): { a: string; b: string } | null {
  try {
    const lido: unknown = JSON.parse(decodeURIComponent(atob(cursor)));
    if (
      Array.isArray(lido) &&
      lido.length === 2 &&
      typeof lido[0] === "string" &&
      typeof lido[1] === "string"
    ) {
      return { a: lido[0], b: lido[1] };
    }
    return null;
  } catch {
    return null;
  }
}

export function textoEstavel(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(textoEstavel).join(",")}]`;
  if (valor !== null && typeof valor === "object") {
    const entradas = Object.entries(valor as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([x], [y]) => x.localeCompare(y));
    return `{${entradas.map(([k, v]) => `${JSON.stringify(k)}:${textoEstavel(v)}`).join(",")}}`;
  }
  return JSON.stringify(valor) ?? "null";
}
