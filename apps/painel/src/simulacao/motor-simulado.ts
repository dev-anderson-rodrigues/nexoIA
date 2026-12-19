import type {
  Atendente,
  Atendimento,
  ConfiguracaoVersionada,
  ContagemPorEstado,
  EventoOperacao,
  FiltroAtendimentos,
  PaginaAtendimentos,
  PanoramaEmpresa,
  PanoramaOperador,
  SalvarConfiguracao,
} from "@nexoia/contratos";
import { estadosAtendimento, filtroAtendimentos } from "@nexoia/contratos";
import type { EmpresaExemplo } from "@nexoia/contratos/exemplos";
import {
  atendentesExemplo,
  clientesExemplo,
  configuracaoExemplo,
  empresasExemplo,
} from "@nexoia/contratos/exemplos";
import type { Aleatorio } from "./aleatorio";
import { sortear } from "./aleatorio";

interface AtendimentoInterno extends Atendimento {
  alvoSetorId: string;
  progresso: number;
  sensivel: boolean;
}

interface AtendenteInterno extends Atendente {
  empresaId: string;
  setorId: string;
}

export class ErroSimulado extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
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
}

export class MotorSimulado {
  private readonly aleatorio: Aleatorio;
  private readonly agora: () => number;
  private readonly empresas: readonly EmpresaExemplo[];
  private readonly capacidade: number;
  private readonly maximoAtendentes: number;
  private readonly maximoResolvidos: number;
  private readonly atendimentos = new Map<string, AtendimentoInterno>();
  private readonly atendentes = new Map<string, AtendenteInterno[]>();
  private readonly mensagensVistas = new Set<string>();
  private readonly sequencias = new Map<string, number>();
  private readonly ouvintes = new Set<(evento: EventoOperacao) => void>();
  private readonly respostasIdempotentes = new Map<string, ConfiguracaoVersionada>();
  private configuracao: ConfiguracaoVersionada = structuredClone(configuracaoExemplo);
  private numero = 4810;
  private numeroEvento = 0;
  private resolvidosHoje = 412;
  private resolvidosSemHumano = 0;
  private resolvidosTotal = 0;
  private custoCentavos = 0;
  private tokens = 0;
  private webhooksRepetidos = 0;
  private ultimaMensagem: { id: string; empresaId: string } | null = null;

  constructor(opcoes: OpcoesMotor) {
    this.aleatorio = opcoes.aleatorio;
    this.agora = opcoes.agora ?? (() => Date.now());
    this.empresas = opcoes.empresas ?? empresasExemplo;
    this.capacidade = opcoes.capacidade ?? 3;
    this.maximoAtendentes = opcoes.maximoAtendentes ?? 14;
    this.maximoResolvidos = opcoes.maximoResolvidos ?? 300;
  }

  aoEmitir(ouvinte: (evento: EventoOperacao) => void) {
    this.ouvintes.add(ouvinte);
    return () => this.ouvintes.delete(ouvinte);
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
          this.cobrar(4, 900);
        }
      } else if (a.estado === "triagem") {
        a.progresso += dtMs * 0.0007;
        if (a.progresso >= 1) {
          const atendente = this.alocar(a.empresaId, a.alvoSetorId);
          if (!atendente) continue;
          a.progresso = 0;
          const modelo = a.sensivel ? politica.sensivel : politica.padrao;
          this.mudar(a, {
            estado: "atendimento",
            setorId: a.alvoSetorId,
            atendente: { id: atendente.id, nome: atendente.nome },
            modelo,
          });
          this.cobrar(a.sensivel ? 60 : 4, a.sensivel ? 2400 : 1500);
        }
      } else if (a.estado === "atendimento") {
        a.progresso += dtMs * (a.sensivel ? 0.00004 : 0.00006) * (0.6 + this.aleatorio() * 0.8);
        if (a.progresso >= 1) {
          this.liberar(a);
          a.progresso = 0;
          const chanceHumano = a.sensivel ? 0.35 : 0.1;
          if (this.aleatorio() < chanceHumano) {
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
    return {
      geradoEm: this.instante(),
      empresas: this.empresas.map((e) => ({
        id: e.id,
        nome: e.nome,
        ramo: e.ramo,
        iaLigada: e.iaLigada,
        ativos: this.ativos(e.id),
      })),
      contagens: this.contar(),
      resolvidosHoje: this.resolvidosHoje,
      custo: { centavos: Math.round(this.custoCentavos), tokens: this.tokens },
      webhooksRepetidos: this.webhooksRepetidos,
    };
  }

  panoramaEmpresa(empresaId: string, comCusto: boolean): PanoramaEmpresa {
    const empresa = this.empresas.find((e) => e.id === empresaId);
    if (!empresa) throw new ErroSimulado(404, "empresa_nao_encontrada", "Empresa não encontrada.");
    const humanos = [...this.atendimentos.values()].filter(
      (a) => a.empresaId === empresaId && a.estado === "humano",
    ).length;
    const base = Math.max(1, this.resolvidosTotal + humanos);
    return {
      geradoEm: this.instante(),
      empresa: {
        id: empresa.id,
        nome: empresa.nome,
        ramo: empresa.ramo,
        iaLigada: empresa.iaLigada,
        ativos: this.ativos(empresa.id),
      },
      setores: empresa.setores.map((s) => ({
        id: s.id,
        nome: s.nome,
        iaLigada: empresa.iaLigada,
        ativos: this.ativos(empresa.id, s.id),
        atendentes: (this.atendentes.get(`${empresa.id}:${s.id}`) ?? []).map(
          ({ id, nome, carga, capacidade }) => ({ id, nome, carga, capacidade }),
        ),
      })),
      contagens: this.contar(empresaId),
      resolvidosHoje: Math.round(this.resolvidosHoje / this.empresas.length),
      resolvidosSemHumanoPct: Math.round((100 * this.resolvidosSemHumano) / base),
      custo: comCusto
        ? { centavos: Math.round(this.custoCentavos / 3), tokens: Math.round(this.tokens / 3) }
        : null,
    };
  }

  listarAtendimentos(entrada: FiltroAtendimentos, comModelo: boolean): PaginaAtendimentos {
    const filtro = filtroAtendimentos.parse(entrada);
    const busca = filtro.busca?.toLowerCase();
    const todos = [...this.atendimentos.values()]
      .filter((a) => !filtro.empresaId || a.empresaId === filtro.empresaId)
      .filter((a) => !filtro.setorId || a.setorId === filtro.setorId)
      .filter((a) => !filtro.estado || a.estado === filtro.estado)
      .filter((a) => !busca || `${a.cliente.nome} ${a.assunto} ${a.id}`.toLowerCase().includes(busca))
      .sort((x, y) => y.criadoEm.localeCompare(x.criadoEm) || y.id.localeCompare(x.id));
    const inicio = filtro.cursor ? Number(filtro.cursor) : 0;
    const fatia = todos.slice(inicio, inicio + filtro.limite);
    const proximo = inicio + filtro.limite < todos.length ? String(inicio + filtro.limite) : null;
    return {
      itens: fatia.map((a) => ({ ...this.publico(a), modelo: comModelo ? a.modelo : null })),
      proximoCursor: proximo,
      total: todos.length,
    };
  }

  obterConfiguracao(): ConfiguracaoVersionada {
    return structuredClone(this.configuracao);
  }

  salvarConfiguracao(dados: SalvarConfiguracao, chave: string, autor: string): ConfiguracaoVersionada {
    const repetida = this.respostasIdempotentes.get(chave);
    if (repetida) return structuredClone(repetida);
    if (dados.versaoBase !== this.configuracao.versao) {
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
      configuracao: structuredClone(dados.configuracao),
    };
    this.respostasIdempotentes.set(chave, structuredClone(this.configuracao));
    return structuredClone(this.configuracao);
  }

  private registrarWebhook(mensagemId: string, empresaId: string) {
    if (this.mensagensVistas.has(mensagemId)) {
      this.webhooksRepetidos += 1;
      this.emitir({ tipo: "webhook.repetido", empresaId, mensagemId });
      return false;
    }
    this.mensagensVistas.add(mensagemId);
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
      const nome = sortear(disponiveis.length ? disponiveis : atendentesExemplo, this.aleatorio);
      livre = {
        id: `${chave}:${lista.length + 1}`,
        nome,
        carga: 0,
        capacidade: this.capacidade,
        empresaId,
        setorId,
      };
      lista.push(livre);
      this.emitir({
        tipo: "atendente.criado",
        empresaId,
        setorId,
        atendente: { id: livre.id, nome: livre.nome, carga: 0, capacidade: livre.capacidade },
      });
    }
    if (!livre) return null;
    livre.carga += 1;
    return livre;
  }

  private liberar(a: AtendimentoInterno) {
    if (!a.atendente || !a.setorId) return;
    const atendenteId = a.atendente.id;
    const lista = this.atendentes.get(`${a.empresaId}:${a.setorId}`) ?? [];
    const atendente = lista.find((x) => x.id === atendenteId);
    if (atendente) atendente.carga = Math.max(0, atendente.carga - 1);
  }

  private resolver(a: AtendimentoInterno, semHumano: boolean) {
    this.resolvidosHoje += 1;
    this.resolvidosTotal += 1;
    if (semHumano) this.resolvidosSemHumano += 1;
    this.mudar(a, { estado: "resolvido", atendente: null });
  }

  private mudar(a: AtendimentoInterno, mudancas: Partial<Atendimento>) {
    Object.assign(a, mudancas, { atualizadoEm: this.instante() });
    this.emitir({ tipo: "atendimento.atualizado", empresaId: a.empresaId, atendimento: this.publico(a) });
  }

  private cobrar(centavos: number, tokens: number) {
    this.custoCentavos += centavos;
    this.tokens += tokens;
  }

  private limparResolvidos() {
    const resolvidos = [...this.atendimentos.values()].filter((a) => a.estado === "resolvido");
    resolvidos
      .sort((x, y) => x.atualizadoEm.localeCompare(y.atualizadoEm))
      .slice(0, Math.max(0, resolvidos.length - this.maximoResolvidos))
      .forEach((a) => this.atendimentos.delete(a.id));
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
      criadoEm: a.criadoEm,
      atualizadoEm: a.atualizadoEm,
    };
  }

  private instante() {
    return new Date(this.agora()).toISOString();
  }

  private emitir(dados: DistributiveOmit<EventoOperacao, "id" | "ocorridoEm" | "sequencia">) {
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

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
