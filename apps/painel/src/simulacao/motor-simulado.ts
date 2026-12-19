import type {
  Atendente,
  Atendimento,
  ConfiguracaoVersionada,
  ContagemPorEstado,
  EmpresaResumo,
  EventoOperacao,
  FiltroAtendimentos,
  FiltroEmpresas,
  PaginaAtendimentos,
  PaginaEmpresas,
  PanoramaEmpresa,
  PanoramaOperador,
  UsoDaConfiguracao,
} from "@nexoia/contratos";
import {
  criarDeduplicador,
  estadosAtendimento,
  filtroAtendimentos,
  filtroEmpresas,
  limiteEmpresasNoPanorama,
  salvarConfiguracao,
} from "@nexoia/contratos";
import type { EmpresaExemplo } from "@nexoia/contratos/exemplos";
import {
  atendentesExemplo,
  clientesExemplo,
  configuracaoExemplo,
  empresasExemplo,
} from "@nexoia/contratos/exemplos";
import type { Aleatorio } from "./aleatorio";
import { sortear } from "./aleatorio";
import { codificarCursor, decodificarCursor, textoEstavel } from "./cursor";

interface AtendimentoInterno extends Atendimento {
  alvoSetorId: string;
  progresso: number;
  sensivel: boolean;
}

interface AtendenteInterno extends Atendente {
  empresaId: string;
  setorId: string;
}

interface NumerosEmpresa {
  resolvidosHoje: number;
  resolvidosSemHumano: number;
  transferidos: number;
  custoCentavos: number;
  tokens: number;
}

interface RespostaGuardada {
  assinatura: string;
  resposta: ConfiguracaoVersionada;
}

export class ErroSimulado extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    readonly detalhes?: Record<string, unknown>,
  ) {
    super(mensagem);
  }
}

export interface OpcoesMotor {
  aleatorio: Aleatorio;
  agora?: () => number;
  empresas?: readonly EmpresaExemplo[];
  capacidade?: number;
  maximoAtendentes?: number;
  maximoResolvidos?: number;
  maximoChavesGuardadas?: number;
}

export class MotorSimulado {
  private readonly aleatorio: Aleatorio;
  private readonly agora: () => number;
  private readonly empresas: readonly EmpresaExemplo[];
  private readonly capacidade: number;
  private readonly maximoAtendentes: number;
  private readonly maximoResolvidos: number;
  private readonly maximoChavesGuardadas: number;
  private readonly atendimentos = new Map<string, AtendimentoInterno>();
  private readonly atendentes = new Map<string, AtendenteInterno[]>();
  private readonly mensagemNova = criarDeduplicador(20000);
  private readonly sequencias = new Map<string, number>();
  private readonly numeros = new Map<string, NumerosEmpresa>();
  private readonly ouvintes = new Set<(evento: EventoOperacao) => void>();
  private readonly respostasGuardadas = new Map<string, RespostaGuardada>();
  private configuracao: Omit<ConfiguracaoVersionada, "uso"> = structuredClone(configuracaoExemplo);
  private numero = 4810;
  private numeroEvento = 0;
  private webhooksRepetidos = 0;
  private ultimaMensagem: { id: string; empresaId: string } | null = null;

  constructor(opcoes: OpcoesMotor) {
    this.aleatorio = opcoes.aleatorio;
    this.agora = opcoes.agora ?? (() => Date.now());
    this.empresas = opcoes.empresas ?? empresasExemplo;
    this.capacidade = opcoes.capacidade ?? 3;
    this.maximoAtendentes = opcoes.maximoAtendentes ?? 14;
    this.maximoResolvidos = opcoes.maximoResolvidos ?? 300;
    this.maximoChavesGuardadas = opcoes.maximoChavesGuardadas ?? 500;
    this.empresas.forEach((e) =>
      this.numeros.set(e.id, {
        resolvidosHoje: 40 + Math.floor(this.aleatorio() * 80),
        resolvidosSemHumano: 0,
        transferidos: 0,
        custoCentavos: 0,
        tokens: 0,
      }),
    );
  }

  aoEmitir(ouvinte: (evento: EventoOperacao) => void) {
    this.ouvintes.add(ouvinte);
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  }

  aquecer(passos: number) {
    for (let i = 0; i < passos; i += 1) {
      if (this.aleatorio() < 0.7) this.receberMensagem();
      this.avancar(400);
    }
  }

  receberMensagem() {
    if (this.ultimaMensagem && this.aleatorio() < 0.07) {
      this.registrarWebhook(this.ultimaMensagem.id, this.ultimaMensagem.empresaId);
      return;
    }
    const empresa = this.sortearEmpresa();
    const setor = sortear(empresa.setores, this.aleatorio);
    const mensagemId = `wamid.${Math.floor(this.aleatorio() * 1e12).toString(36)}`;
    this.ultimaMensagem = { id: mensagemId, empresaId: empresa.id };
    if (!this.registrarWebhook(mensagemId, empresa.id)) return;
    const instante = this.instante();
    const novo: AtendimentoInterno = {
      id: `AT-${(this.numero += 1)}`,
      empresaId: empresa.id,
      setorId: null,
      cliente: { nome: sortear(clientesExemplo, this.aleatorio) },
      assunto: sortear(setor.assuntos, this.aleatorio),
      estado: "fila",
      atendente: null,
      modelo: null,
      versao: 1,
      criadoEm: instante,
      atualizadoEm: instante,
      alvoSetorId: setor.id,
      progresso: 0,
      sensivel: setor.sensivel === true,
    };
    this.atendimentos.set(novo.id, novo);
    this.emitir({ tipo: "atendimento.criado", empresaId: empresa.id, atendimento: this.publico(novo) });
  }

  avancar(dtMs: number) {
    const politica = this.configuracao.configuracao.politica;
    for (const a of [...this.atendimentos.values()]) {
      if (a.estado === "fila") {
        if (this.aleatorio() < dtMs * 0.0009) {
          this.mudar(a, { estado: "triagem", modelo: politica.triagem });
          this.cobrar(a.empresaId, 4, 900);
        }
      } else if (a.estado === "triagem") {
        a.progresso += dtMs * 0.0007;
        if (a.progresso >= 1) {
          const atendente = this.alocar(a.empresaId, a.alvoSetorId);
          if (!atendente) continue;
          a.progresso = 0;
          this.mudar(a, {
            estado: "atendimento",
            setorId: a.alvoSetorId,
            atendente: { id: atendente.id, nome: atendente.nome },
            modelo: a.sensivel ? politica.sensivel : politica.padrao,
          });
          this.cobrar(a.empresaId, a.sensivel ? 60 : 4, a.sensivel ? 2400 : 1500);
        }
      } else if (a.estado === "atendimento") {
        a.progresso += dtMs * (a.sensivel ? 0.00004 : 0.00006) * (0.6 + this.aleatorio() * 0.8);
        if (a.progresso >= 1) {
          this.liberar(a);
          a.progresso = 0;
          if (this.aleatorio() < (a.sensivel ? 0.35 : 0.1)) {
            this.numerosDe(a.empresaId).transferidos += 1;
            this.mudar(a, { estado: "humano", atendente: null });
          } else {
            this.resolver(a, true);
          }
        }
      } else if (a.estado === "humano") {
        a.progresso += dtMs * 0.00003;
        if (a.progresso >= 1) this.resolver(a, false);
      }
    }
    this.limparResolvidos();
  }

  panoramaOperador(): PanoramaOperador {
    const todas = this.resumos().sort((x, y) => y.ativos - x.ativos || x.id.localeCompare(y.id));
    const numeros = [...this.numeros.values()];
    return {
      geradoEm: this.instante(),
      empresas: todas.slice(0, limiteEmpresasNoPanorama),
      totalEmpresas: todas.length,
      contagens: this.contar(),
      resolvidosHoje: numeros.reduce((s, n) => s + n.resolvidosHoje, 0),
      custo: {
        centavos: Math.round(numeros.reduce((s, n) => s + n.custoCentavos, 0)),
        tokens: numeros.reduce((s, n) => s + n.tokens, 0),
      },
      webhooksRepetidos: this.webhooksRepetidos,
    };
  }

  listarEmpresas(entrada: FiltroEmpresas): PaginaEmpresas {
    const filtro = this.validarConsulta(filtroEmpresas, entrada);
    const busca = filtro.busca?.toLowerCase();
    const todas = this.resumos()
      .filter((e) => !busca || e.nome.toLowerCase().includes(busca))
      .sort((x, y) => x.nome.localeCompare(y.nome) || x.id.localeCompare(y.id));
    const depois = filtro.cursor ? this.lerCursor(filtro.cursor) : null;
    const restantes = depois
      ? todas.filter((e) => e.nome.localeCompare(depois.a) > 0 || (e.nome === depois.a && e.id > depois.b))
      : todas;
    const itens = restantes.slice(0, filtro.limite);
    const ultimo = itens.at(-1);
    return {
      itens,
      proximoCursor:
        ultimo && restantes.length > filtro.limite ? codificarCursor(ultimo.nome, ultimo.id) : null,
      total: todas.length,
    };
  }

  panoramaEmpresa(empresaId: string, comCusto: boolean): PanoramaEmpresa {
    const empresa = this.empresas.find((e) => e.id === empresaId);
    if (!empresa) throw new ErroSimulado(404, "empresa_nao_encontrada", "Empresa não encontrada.");
    const n = this.numerosDe(empresaId);
    const decididos = n.resolvidosSemHumano + n.transferidos;
    return {
      geradoEm: this.instante(),
      empresa: this.resumo(empresa),
      setores: empresa.setores.map((s) => ({
        id: s.id,
        nome: s.nome,
        iaLigada: empresa.iaLigada,
        ativos: this.ativos(empresa.id, s.id),
        atendentes: (this.atendentes.get(`${empresa.id}:${s.id}`) ?? []).map(this.atendentePublico),
      })),
      contagens: this.contar(empresaId),
      resolvidosHoje: n.resolvidosHoje,
      resolvidosSemHumanoPct: decididos ? Math.round((100 * n.resolvidosSemHumano) / decididos) : 100,
      custo: comCusto ? { centavos: Math.round(n.custoCentavos), tokens: n.tokens } : null,
    };
  }

  listarAtendimentos(entrada: FiltroAtendimentos, comModelo: boolean): PaginaAtendimentos {
    const filtro = this.validarConsulta(filtroAtendimentos, entrada);
    const busca = filtro.busca?.toLowerCase();
    const todos = [...this.atendimentos.values()]
      .filter((a) => !filtro.empresaId || a.empresaId === filtro.empresaId)
      .filter((a) => !filtro.setorId || a.setorId === filtro.setorId)
      .filter((a) => !filtro.estado || a.estado === filtro.estado)
      .filter((a) => !busca || `${a.cliente.nome} ${a.assunto} ${a.id}`.toLowerCase().includes(busca))
      .sort((x, y) => y.criadoEm.localeCompare(x.criadoEm) || y.id.localeCompare(x.id));
    const depois = filtro.cursor ? this.lerCursor(filtro.cursor) : null;
    const restantes = depois
      ? todos.filter((a) => a.criadoEm < depois.a || (a.criadoEm === depois.a && a.id < depois.b))
      : todos;
    const itens = restantes.slice(0, filtro.limite);
    const ultimo = itens.at(-1);
    return {
      itens: itens.map((a) => ({ ...this.publico(a), modelo: comModelo ? a.modelo : null })),
      proximoCursor:
        ultimo && restantes.length > filtro.limite ? codificarCursor(ultimo.criadoEm, ultimo.id) : null,
      total: todos.length,
    };
  }

  obterConfiguracao(): ConfiguracaoVersionada {
    return { ...structuredClone(this.configuracao), uso: this.uso() };
  }

  salvarConfiguracao(corpoBruto: unknown, chave: string, autor: string): ConfiguracaoVersionada {
    const escopo = `${autor}:salvarConfiguracao:${chave}`;
    const assinatura = textoEstavel(corpoBruto);
    const guardada = this.respostasGuardadas.get(escopo);
    if (guardada) {
      if (guardada.assinatura !== assinatura) {
        throw new ErroSimulado(
          422,
          "chave_reutilizada",
          "Essa chave de idempotência já foi usada com outros dados.",
        );
      }
      return structuredClone(guardada.resposta);
    }
    const corpo = salvarConfiguracao.safeParse(corpoBruto);
    if (!corpo.success) {
      throw new ErroSimulado(422, "configuracao_invalida", "A configuração tem campos inválidos.", {
        problemas: corpo.error.issues,
      });
    }
    if (corpo.data.versaoBase !== this.configuracao.versao) {
      throw new ErroSimulado(
        409,
        "versao_desatualizada",
        `A configuração mudou desde que você abriu. Versão atual: ${this.configuracao.versao}.`,
      );
    }
    this.configuracao = {
      versao: this.configuracao.versao + 1,
      salvaEm: this.instante(),
      salvaPor: autor,
      configuracao: structuredClone(corpo.data.configuracao),
    };
    const resposta = this.obterConfiguracao();
    this.respostasGuardadas.set(escopo, { assinatura, resposta: structuredClone(resposta) });
    if (this.respostasGuardadas.size > this.maximoChavesGuardadas) {
      const maisAntiga = this.respostasGuardadas.keys().next().value;
      if (maisAntiga !== undefined) this.respostasGuardadas.delete(maisAntiga);
    }
    return resposta;
  }

  private uso(): UsoDaConfiguracao {
    const cfg = this.configuracao.configuracao;
    const base = configuracaoExemplo.uso;
    return {
      provedores: Object.fromEntries(
        cfg.provedores.map((p) => [p.id, base.provedores[p.id] ?? { status: "sem_chave" as const }]),
      ),
      ferramentas: Object.fromEntries(
        cfg.ferramentas.map((f) => [f.id, base.ferramentas[f.id] ?? { agentes: 0 }]),
      ),
      pacotes: Object.fromEntries(cfg.pacotes.map((p) => [p.id, base.pacotes[p.id] ?? { empresas: 0 }])),
    };
  }

  private validarConsulta<T>(
    schema: {
      safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: unknown[] } };
    },
    entrada: unknown,
  ): T {
    const r = schema.safeParse(entrada);
    if (!r.success) {
      throw new ErroSimulado(400, "consulta_invalida", "Os filtros da consulta são inválidos.", {
        problemas: r.error.issues,
      });
    }
    return r.data;
  }

  private lerCursor(cursor: string) {
    const lido = decodificarCursor(cursor);
    if (!lido) throw new ErroSimulado(400, "consulta_invalida", "O cursor de página é inválido.");
    return lido;
  }

  private registrarWebhook(mensagemId: string, empresaId: string) {
    if (!this.mensagemNova(mensagemId)) {
      this.webhooksRepetidos += 1;
      this.emitir({ tipo: "webhook.repetido", empresaId, mensagemId });
      return false;
    }
    return true;
  }

  private sortearEmpresa() {
    const total = this.empresas.reduce((s, e) => s + e.peso, 0);
    let r = this.aleatorio() * total;
    for (const e of this.empresas) {
      r -= e.peso;
      if (r < 0) return e;
    }
    return sortear(this.empresas, this.aleatorio);
  }

  private alocar(empresaId: string, setorId: string) {
    const chave = `${empresaId}:${setorId}`;
    const lista = this.atendentes.get(chave) ?? [];
    this.atendentes.set(chave, lista);
    let livre = lista.find((x) => x.carga < x.capacidade);
    if (!livre && lista.length < this.maximoAtendentes) {
      const usados = new Set(lista.map((x) => x.nome));
      const disponiveis = atendentesExemplo.filter((n) => !usados.has(n));
      livre = {
        id: `${chave}:${lista.length + 1}`,
        nome: sortear(disponiveis.length ? disponiveis : atendentesExemplo, this.aleatorio),
        carga: 0,
        capacidade: this.capacidade,
        empresaId,
        setorId,
      };
      lista.push(livre);
      this.emitir({ tipo: "atendente.criado", empresaId, setorId, atendente: this.atendentePublico(livre) });
    }
    if (!livre) return null;
    livre.carga += 1;
    this.emitir({
      tipo: "atendente.atualizado",
      empresaId,
      setorId,
      atendente: this.atendentePublico(livre),
    });
    return livre;
  }

  private liberar(a: AtendimentoInterno) {
    if (!a.atendente || !a.setorId) return;
    const atendenteId = a.atendente.id;
    const setorId = a.setorId;
    const atendente = (this.atendentes.get(`${a.empresaId}:${setorId}`) ?? []).find(
      (x) => x.id === atendenteId,
    );
    if (!atendente) return;
    atendente.carga = Math.max(0, atendente.carga - 1);
    this.emitir({
      tipo: "atendente.atualizado",
      empresaId: a.empresaId,
      setorId,
      atendente: this.atendentePublico(atendente),
    });
  }

  private resolver(a: AtendimentoInterno, semHumano: boolean) {
    const n = this.numerosDe(a.empresaId);
    n.resolvidosHoje += 1;
    if (semHumano) n.resolvidosSemHumano += 1;
    this.mudar(a, { estado: "resolvido", atendente: null });
  }

  private mudar(a: AtendimentoInterno, mudancas: Partial<Atendimento>) {
    Object.assign(a, mudancas, { atualizadoEm: this.instante(), versao: a.versao + 1 });
    this.emitir({ tipo: "atendimento.atualizado", empresaId: a.empresaId, atendimento: this.publico(a) });
  }

  private cobrar(empresaId: string, centavos: number, tokens: number) {
    const n = this.numerosDe(empresaId);
    n.custoCentavos += centavos;
    n.tokens += tokens;
  }

  private numerosDe(empresaId: string) {
    const n = this.numeros.get(empresaId);
    if (!n) throw new ErroSimulado(404, "empresa_nao_encontrada", "Empresa não encontrada.");
    return n;
  }

  private limparResolvidos() {
    const resolvidos = [...this.atendimentos.values()].filter((a) => a.estado === "resolvido");
    resolvidos
      .sort((x, y) => x.atualizadoEm.localeCompare(y.atualizadoEm))
      .slice(0, Math.max(0, resolvidos.length - this.maximoResolvidos))
      .forEach((a) => this.atendimentos.delete(a.id));
  }

  private resumos(): EmpresaResumo[] {
    return this.empresas.map((e) => this.resumo(e));
  }

  private resumo(e: EmpresaExemplo): EmpresaResumo {
    return { id: e.id, nome: e.nome, ramo: e.ramo, iaLigada: e.iaLigada, ativos: this.ativos(e.id) };
  }

  private ativos(empresaId: string, setorId?: string) {
    let total = 0;
    for (const a of this.atendimentos.values()) {
      if (a.empresaId === empresaId && a.estado !== "resolvido" && (!setorId || a.setorId === setorId)) {
        total += 1;
      }
    }
    return total;
  }

  private contar(empresaId?: string): ContagemPorEstado {
    const contagem = Object.fromEntries(estadosAtendimento.map((e) => [e, 0])) as ContagemPorEstado;
    for (const a of this.atendimentos.values()) {
      if (!empresaId || a.empresaId === empresaId) contagem[a.estado] += 1;
    }
    return contagem;
  }

  private readonly atendentePublico = ({ id, nome, carga, capacidade }: AtendenteInterno): Atendente => ({
    id,
    nome,
    carga,
    capacidade,
  });

  private publico(a: AtendimentoInterno): Atendimento {
    return {
      id: a.id,
      empresaId: a.empresaId,
      setorId: a.setorId,
      cliente: { ...a.cliente },
      assunto: a.assunto,
      estado: a.estado,
      atendente: a.atendente ? { ...a.atendente } : null,
      modelo: a.modelo,
      versao: a.versao,
      criadoEm: a.criadoEm,
      atualizadoEm: a.atualizadoEm,
    };
  }

  private instante() {
    return new Date(this.agora()).toISOString();
  }

  private emitir(dados: OmitirDistribuido<EventoOperacao, "id" | "ocorridoEm" | "sequencia">) {
    const sequencia = (this.sequencias.get(dados.empresaId) ?? 0) + 1;
    this.sequencias.set(dados.empresaId, sequencia);
    const evento = {
      ...dados,
      id: `ev-${(this.numeroEvento += 1)}`,
      ocorridoEm: this.instante(),
      sequencia,
    } as EventoOperacao;
    this.ouvintes.forEach((o) => o(evento));
  }
}

type OmitirDistribuido<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
