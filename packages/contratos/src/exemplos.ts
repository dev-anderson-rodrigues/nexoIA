import type { ConfiguracaoVersionada } from "./configuracao.js";
import type { EmpresaResumo } from "./operacao.js";

export interface SetorExemplo {
  id: string;
  nome: string;
  assuntos: readonly string[];
  sensivel?: boolean;
}

export interface EmpresaExemplo extends EmpresaResumo {
  peso: number;
  setores: readonly SetorExemplo[];
}

export const empresasExemplo: readonly EmpresaExemplo[] = [
  {
    id: "vale-fibra",
    nome: "Vale Fibra",
    ramo: "Provedor",
    iaLigada: true,
    ativos: 0,
    peso: 5,
    setores: [
      {
        id: "comercial",
        nome: "Comercial",
        assuntos: ["Quer contratar plano de 600 mega", "Upgrade para 1 giga", "Mudança de endereço"],
      },
      {
        id: "suporte",
        nome: "Suporte técnico",
        assuntos: ["Internet caindo à noite", "Roteador com luz vermelha", "Sem conexão desde ontem"],
      },
      {
        id: "financeiro",
        nome: "Financeiro",
        assuntos: ["Segunda via de fatura", "Pagou e continua bloqueado", "Quer trocar vencimento"],
      },
      {
        id: "retencao",
        nome: "Retenção",
        assuntos: ["Quer cancelar, já ligou 3 vezes", "Achou proposta mais barata"],
        sensivel: true,
      },
    ],
  },
  {
    id: "conecta-braganca",
    nome: "Conecta Bragança Internet",
    ramo: "Provedor",
    iaLigada: true,
    ativos: 0,
    peso: 4,
    setores: [
      {
        id: "comercial",
        nome: "Comercial",
        assuntos: ["Plano empresarial com IP fixo", "Combo internet e TV"],
      },
      { id: "suporte", nome: "Suporte técnico", assuntos: ["Lentidão em jogos", "Fibra rompida na rua"] },
      { id: "financeiro", nome: "Financeiro", assuntos: ["Fatura em duplicidade", "Negociar débito"] },
    ],
  },
  {
    id: "odonto-sorriso-pleno",
    nome: "Clínica Odonto Sorriso Pleno",
    ramo: "Odontologia",
    iaLigada: true,
    ativos: 0,
    peso: 3,
    setores: [
      {
        id: "agendamento",
        nome: "Agendamento",
        assuntos: ["Marcar limpeza sábado", "Remarcar consulta de canal"],
      },
      {
        id: "orcamentos",
        nome: "Orçamentos",
        assuntos: ["Valor de implante unitário", "Aceita convênio Odontoprev?"],
        sensivel: true,
      },
      { id: "pos-consulta", nome: "Pós-consulta", assuntos: ["Dor depois da extração"] },
    ],
  },
  {
    id: "academia-pulso",
    nome: "Academia Pulso",
    ramo: "Academia",
    iaLigada: true,
    ativos: 0,
    peso: 3,
    setores: [
      { id: "matriculas", nome: "Matrículas", assuntos: ["Plano trimestral com desconto", "Plano família"] },
      { id: "cobranca", nome: "Cobrança", assuntos: ["Cartão recusado na recorrência"] },
      { id: "avaliacao", nome: "Avaliação física", assuntos: ["Agendar bioimpedância"] },
    ],
  },
  {
    id: "navalha-de-ouro",
    nome: "Barbearia Navalha de Ouro",
    ramo: "Barbearia",
    iaLigada: false,
    ativos: 0,
    peso: 2,
    setores: [
      { id: "agendamento", nome: "Agendamento", assuntos: ["Corte e barba hoje às 18h"] },
      { id: "assinaturas", nome: "Assinaturas", assuntos: ["Como funciona o clube mensal"] },
    ],
  },
];

export const clientesExemplo: readonly string[] = [
  "Mariana Okamoto",
  "José Aparecido Lima",
  "Thaís Ribeiro",
  "Edson Carvalho",
  "Luana dos Santos Ferreira",
  "Rodrigo Takeda",
  "Cleide Moura",
  "Wellington Souza",
  "Rosângela Pimentel de Andrade Castro",
  "Kauã Oliveira",
];

export const atendentesExemplo: readonly string[] = [
  "Lara",
  "Bia",
  "Nina",
  "Duda",
  "Iara",
  "Sofia",
  "Malu",
  "Clara",
  "Lívia",
  "Yasmin",
];

export const configuracaoExemplo: ConfiguracaoVersionada = {
  versao: 14,
  salvaEm: "2026-12-18T12:42:00.000Z",
  salvaPor: "Anderson Rodrigues",
  configuracao: {
    provedores: [
      { id: "google", nome: "Google AI", tipo: "google" },
      { id: "anthropic", nome: "Anthropic", tipo: "anthropic" },
    ],
    modelos: [
      {
        id: "gemini-flash",
        nome: "Gemini Flash",
        provedorId: "google",
        uso: "Triagem, resumos e volume",
        precoEntradaCentavos: 170,
        precoSaidaCentavos: 1400,
        disponivel: true,
      },
      {
        id: "gemini-pro",
        nome: "Gemini Pro",
        provedorId: "google",
        uso: "Reserva para contexto longo",
        precoEntradaCentavos: 700,
        precoSaidaCentavos: 5600,
        disponivel: false,
      },
      {
        id: "claude-haiku",
        nome: "Claude Haiku",
        provedorId: "anthropic",
        uso: "Atendimento rápido com ferramentas",
        precoEntradaCentavos: 560,
        precoSaidaCentavos: 2800,
        disponivel: true,
      },
      {
        id: "claude-sonnet",
        nome: "Claude Sonnet",
        provedorId: "anthropic",
        uso: "Retenção, orçamento e casos sensíveis",
        precoEntradaCentavos: 1680,
        precoSaidaCentavos: 8400,
        disponivel: true,
      },
    ],
    politica: {
      triagem: "gemini-flash",
      padrao: "gemini-flash",
      sensivel: "claude-sonnet",
      resumo: "gemini-flash",
    },
    gatilhosSensiveis: [
      "Pedido de cancelamento",
      "3 ou mais contatos em 7 dias",
      "Orçamento acima de R$ 1.000",
      "Reclamação sobre atendimento anterior",
    ],
    ferramentas: [
      {
        id: "consultar_cliente",
        nome: "Consultar cliente",
        descricao: "Dados cadastrais e plano pelo CPF ou telefone",
        tipo: "leitura",
        conector: "ERP",
        ativa: true,
      },
      {
        id: "segunda_via",
        nome: "Enviar segunda via",
        descricao: "Gera o boleto ou Pix e envia na conversa",
        tipo: "escrita",
        conector: "ERP",
        ativa: true,
      },
      {
        id: "abrir_os",
        nome: "Abrir ordem de serviço",
        descricao: "Cria a OS técnica com o relato do cliente",
        tipo: "escrita",
        conector: "ERP",
        ativa: true,
      },
      {
        id: "agendar_horario",
        nome: "Agendar horário",
        descricao: "Reserva e confirma na conversa",
        tipo: "escrita",
        conector: "Agenda",
        ativa: true,
      },
    ],
    pacotes: [
      {
        id: "provedor",
        nome: "Provedor de internet",
        setores: [
          { id: "comercial", nome: "Comercial" },
          { id: "suporte", nome: "Suporte técnico" },
          { id: "financeiro", nome: "Financeiro" },
          { id: "retencao", nome: "Retenção" },
        ],
        ferramentas: ["consultar_cliente", "segunda_via", "abrir_os"],
      },
      {
        id: "odontologia",
        nome: "Odontologia",
        setores: [
          { id: "agendamento", nome: "Agendamento" },
          { id: "orcamentos", nome: "Orçamentos" },
          { id: "pos-consulta", nome: "Pós-consulta" },
        ],
        ferramentas: ["consultar_cliente", "agendar_horario"],
      },
    ],
    memoria: { janelaMeses: 6, periodoDetalheDias: 30, tetoTokens: 1500, reconstruirACada: 20 },
    limites: {
      conversasPorAtendente: 3,
      atendentesPorSetor: 14,
      workers: 8,
      tempoLimiteSegundos: 30,
      novasTentativas: 3,
    },
  },
  uso: {
    provedores: { google: { status: "ativo" }, anthropic: { status: "ativo" } },
    ferramentas: {
      consultar_cliente: { agentes: 41 },
      segunda_via: { agentes: 27 },
      abrir_os: { agentes: 15 },
      agendar_horario: { agentes: 9 },
    },
    pacotes: { provedor: { empresas: 2 }, odontologia: { empresas: 1 } },
  },
};
