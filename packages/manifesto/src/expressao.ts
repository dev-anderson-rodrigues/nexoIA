export type Expressao =
  | { tipo: "nome"; caminho: string[] }
  | { tipo: "nao"; valor: Expressao }
  | { tipo: "e" | "ou"; esquerda: Expressao; direita: Expressao }
  | { tipo: "igual" | "diferente"; nome: string[]; valor: string }
  | { tipo: "em"; nome: string[]; valores: string[] };

export class ErroDeExpressao extends Error {
  constructor(
    mensagem: string,
    readonly posicao: number,
  ) {
    super(mensagem);
  }
}

type Token =
  | { tipo: "palavra"; valor: string; pos: number }
  | { tipo: "simbolo"; valor: "==" | "!=" | "(" | ")" | "[" | "]" | ","; pos: number };

const PALAVRA = /[a-z_][a-z0-9_]*(\.[a-z_][a-z0-9_]*)*/y;

function tokenizar(texto: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < texto.length) {
    const c = texto[i] as string;
    if (c === " ") {
      i++;
      continue;
    }
    const dois = texto.slice(i, i + 2);
    if (dois === "==" || dois === "!=") {
      tokens.push({ tipo: "simbolo", valor: dois, pos: i });
      i += 2;
      continue;
    }
    if (c === "(" || c === ")" || c === "[" || c === "]" || c === ",") {
      tokens.push({ tipo: "simbolo", valor: c, pos: i });
      i++;
      continue;
    }
    PALAVRA.lastIndex = i;
    const m = PALAVRA.exec(texto);
    if (!m) throw new ErroDeExpressao(`caractere inesperado "${c}"`, i);
    tokens.push({ tipo: "palavra", valor: m[0], pos: i });
    i += m[0].length;
  }
  return tokens;
}

const RESERVADAS = new Set(["and", "or", "not", "in"]);

export function lerExpressao(texto: string): Expressao {
  const tokens = tokenizar(texto);
  let i = 0;

  const atual = () => tokens[i];
  const fim = () => i >= tokens.length;
  const posicao = () => atual()?.pos ?? texto.length;

  const palavraReservada = (p: string) => {
    const t = atual();
    if (t?.tipo === "palavra" && t.valor === p) {
      i++;
      return true;
    }
    return false;
  };
  const simbolo = (s: string) => {
    const t = atual();
    if (t?.tipo === "simbolo" && t.valor === s) {
      i++;
      return true;
    }
    return false;
  };
  const nome = (): string => {
    const t = atual();
    if (t?.tipo !== "palavra" || RESERVADAS.has(t.valor))
      throw new ErroDeExpressao("esperava um nome", posicao());
    i++;
    return t.valor;
  };

  const ou = (): Expressao => {
    let esquerda = e();
    while (palavraReservada("or")) esquerda = { tipo: "ou", esquerda, direita: e() };
    return esquerda;
  };
  const e = (): Expressao => {
    let esquerda = negacao();
    while (palavraReservada("and")) esquerda = { tipo: "e", esquerda, direita: negacao() };
    return esquerda;
  };
  const negacao = (): Expressao => (palavraReservada("not") ? { tipo: "nao", valor: negacao() } : termo());
  const termo = (): Expressao => {
    if (simbolo("(")) {
      const dentro = ou();
      if (!simbolo(")")) throw new ErroDeExpressao("faltou fechar o parêntese", posicao());
      return dentro;
    }
    const caminho = nome().split(".");
    if (simbolo("==")) return { tipo: "igual", nome: caminho, valor: nome() };
    if (simbolo("!=")) return { tipo: "diferente", nome: caminho, valor: nome() };
    if (palavraReservada("in")) {
      if (!simbolo("[")) throw new ErroDeExpressao("esperava [ depois de in", posicao());
      const valores = [nome()];
      while (simbolo(",")) valores.push(nome());
      if (!simbolo("]")) throw new ErroDeExpressao("faltou fechar a lista", posicao());
      return { tipo: "em", nome: caminho, valores };
    }
    return { tipo: "nome", caminho };
  };

  if (fim()) throw new ErroDeExpressao("condição vazia", 0);
  const resultado = ou();
  if (!fim()) throw new ErroDeExpressao("sobrou texto depois da condição", posicao());
  return resultado;
}

export function nomesUsados(expressao: Expressao): string[][] {
  switch (expressao.tipo) {
    case "nome":
      return [expressao.caminho];
    case "nao":
      return nomesUsados(expressao.valor);
    case "e":
    case "ou":
      return [...nomesUsados(expressao.esquerda), ...nomesUsados(expressao.direita)];
    default:
      return [expressao.nome];
  }
}

export type Valores = Readonly<Record<string, unknown>>;

function buscar(valores: Valores, caminho: string[]): unknown {
  let atual: unknown = valores;
  for (const parte of caminho) {
    if (atual === null || typeof atual !== "object") return undefined;
    atual = (atual as Record<string, unknown>)[parte];
  }
  return atual;
}

function verdadeiro(valor: unknown): boolean {
  if (Array.isArray(valor)) return valor.length > 0;
  if (typeof valor === "number") return valor !== 0;
  return Boolean(valor);
}

export function avaliar(expressao: Expressao, valores: Valores): boolean {
  switch (expressao.tipo) {
    case "nome":
      return verdadeiro(buscar(valores, expressao.caminho));
    case "nao":
      return !avaliar(expressao.valor, valores);
    case "e":
      return avaliar(expressao.esquerda, valores) && avaliar(expressao.direita, valores);
    case "ou":
      return avaliar(expressao.esquerda, valores) || avaliar(expressao.direita, valores);
    case "igual":
      return buscar(valores, expressao.nome) === expressao.valor;
    case "diferente":
      return buscar(valores, expressao.nome) !== expressao.valor;
    case "em": {
      const valor = buscar(valores, expressao.nome);
      return typeof valor === "string" && expressao.valores.includes(valor);
    }
  }
}
