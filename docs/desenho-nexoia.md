# nexoIA: arquitetura

Atualizado em 18/12/2026. Contratos da API em `docs/contratos.md`, painel em `docs/frontend.md`.

## Visão geral

O nexoIA é o produto de atendimento por IA: uma triagem recebe cada conversa e a entrega ao setor certo, onde atendentes virtuais trabalham em paralelo e transferem para humano quando preciso. Ele roda ao lado do nexochat e é gerenciado pelo Nexohub.

| Sistema | Papel | O que não faz |
| --- | --- | --- |
| nexochat | Canal com o cliente final e tela onde a empresa liga ou desliga a IA e edita a base de conhecimento | Não envia comandos direto ao nexoIA |
| Nexohub | Central de implantação: dono de toda configuração por empresa no nexoIA (vínculo, setores, atendentes, base de conhecimento, liga/desliga, limites) e das credenciais | Não tem lógica de IA |
| nexoIA | Triagem, setores, agentes, contexto, memória e painel de operação | Não altera configuração de empresa por conta própria; só a do produto |

Repositório: github.com/dev-anderson-rodrigues/nexoIA. Nada de IA entra no repositório do Nexohub.

## Fluxo de mensagens e comandos

As conversas correm direto entre nexochat e nexoIA, para não somar latência; tudo que a empresa configura passa pelo Nexohub, que confere se o produto está contratado antes de repassar.

```mermaid
flowchart LR
    cliente[Cliente final] -- WhatsApp --> nexochat
    nexochat -- mensagens --> nexoia
    nexoia -- respostas --> nexochat
    nexochat -- "IA ligada, base de conhecimento" --> nexohub[Nexohub]
    nexohub -- repassa se contratado --> nexoia
    subgraph nexoia [nexoIA]
        triagem[Triagem]
        setores[Setores e atendentes]
        memoria[Contexto e memória]
    end
```

**Comandos que passam pelo hub**

- Ligar ou desligar a IA (por empresa ou por setor).
- Editar a base de conhecimento.

**Como cada comando é tratado**

- **Estado desejado, nunca alternância**: o comando diz “IA ligada = sim/não”. Repetido, o resultado não muda.
- **Versão**: cada comando leva um número crescente. O nexoIA ignora um comando mais antigo que o último aplicado, então liga e desliga rápido não termina no estado errado.
- **Hub fora do ar**: o nexoIA mantém o último estado recebido. O nexochat avisa o cliente que o comando não chegou, em vez de mostrar como aplicado.
- **Auditoria**: cada mudança guarda quem fez e quando, e aparece no painel de Operação.

**Métricas para o Nexohub**

Quando o Nexohub precisa de métricas (atendimentos, resolvidos sem humano, custo de IA), ele consulta o nexoIA sob demanda. O nexoIA é a fonte da verdade; o Nexohub não guarda cópia sincronizada.

- Consulta somente leitura, agregada por empresa e período, nunca conversa por conversa.
- O Nexohub só consulta empresas vinculadas ao nexoIA, com credencial própria por empresa.
- Consultas repetidas podem ser respondidas de cache curto no nexoIA, sem recalcular.

## Motor: triagem, setores e agentes

A triagem classifica o assunto de cada conversa e a encaminha ao setor da empresa; o setor aloca uma atendente livre ou cria uma nova até o limite configurado.

- **Triagem**: classifica com um modelo barato e devolve o setor de destino. Se a empresa preferir, a triagem pode ser por fluxo do chatbot do nexochat, sem IA.
- **Setores**: vêm de cadastro por empresa (Comercial, Suporte, Financeiro, Retenção, Agendamento etc.). Nenhum setor fica fixo no código; um provedor pode ter 3 e outro 8.
- **Atendentes**: cada setor tem uma capacidade por atendente (conversas simultâneas) e um máximo de atendentes. Cada atendimento recebe um nome aleatório de atendente.
- **Roteamento de modelo**: política por setor e por assunto. Gemini Flash na triagem e no volume; Claude em retenção, orçamento e cliente com histórico de insatisfação. A política é configuração, não código.
- **Fila**: Redis com BullMQ. Cada atendimento é um job; os workers escalam horizontalmente.
- **Custo**: todo uso de modelo é registrado por empresa (tokens e valor), com teto mensal configurável. O custo entra no plano da empresa.

## Estados do atendimento e idempotência

Todo atendimento passa por uma máquina de estados, e cada transição só acontece uma vez, mesmo que o mesmo evento chegue repetido.

| Estado | Entra quando | Sai para |
| --- | --- | --- |
| Na fila | O webhook da mensagem é aceito | Triagem |
| Triagem | Um worker pega o job | Em atendimento |
| Em atendimento | Uma atendente do setor assume | Resolvido ou Com humano |
| Com humano | A IA transfere ou o cliente pede | Resolvido |
| Resolvido | A conversa é encerrada | Gera o resumo individual |

- **Webhook repetido**: o ID da mensagem do canal é a chave de idempotência. Uma mensagem já vista é ignorada e registrada no log.
- **Transição**: gravada com o estado esperado como condição (atualiza só se o estado atual for o anterior). Dois workers nunca avançam o mesmo atendimento.
- **Encerramento**: o evento “atendimento encerrado” tem chave própria; resumo e mesclagem rodam uma vez por atendimento.
- **Retry**: toda chamada a modelo ou ERP pode ser repetida sem efeito duplicado, porque o resultado é gravado pela chave do passo.

## Contexto em camadas

A cada mensagem, um montador de contexto junta só o necessário para o agente, em vez de enviar todo o histórico ao modelo.

1. **Conversa atual**: as últimas mensagens na íntegra e um resumo rolante do que veio antes.
2. **Resumo geral do cliente**: enviado inteiro (seção seguinte).
3. **Memória do atendimento**: o que já foi feito nesta conversa (já pediu CPF, já testou a conexão). Vai junto quando a conversa muda de setor ou passa para humano.
4. **Dados do ERP**: vêm pelas ferramentas, compactados antes de chegar ao modelo.
5. **Base de conhecimento** da empresa e do setor.

O prompt do agente não é relido inteiro a cada mensagem: a parte fixa fica em cache e só as camadas que mudaram são enviadas.

## Memória e resumo geral do cliente

Cada cliente tem um único resumo geral, cobrindo os últimos 6 meses, que todo atendimento novo lê inteiro.

**Como ele é mantido**

1. A conversa termina e gera um resumo individual.
2. Em segundo plano, esse resumo é mesclado ao resumo geral do cliente, numa única chamada (resumo geral atual + resumo novo).
3. O atendimento seguinte lê o resumo geral já pronto, sem nenhuma chamada extra.

**O que o resumo geral guarda**

- **Últimos 30 dias**: motivo, o que foi feito, o que foi decidido e o que ficou pendente.
- **Do 2º ao 6º mês**: uma linha por atendimento, com motivo e decisão.
- **Mais de 6 meses**: sai na próxima mesclagem.
- **Pendências e promessas** (“técnico agendado dia 15”): ficam até serem cumpridas ou vencerem.
- **Padrões**: repetições viram contagem dentro da janela (“4 quedas à noite nos últimos 6 meses”).
- **Teto de tamanho**: cerca de 1.500 tokens, configurável. Passou do teto, as linhas mais antigas são compactadas primeiro.

**Proteções**

- O resumo geral registra quais atendimentos já foram mesclados. Um encerramento repetido é ignorado.
- Os resumos individuais ficam guardados para reconstruir o resumo geral do zero quando ele ficar impreciso. O agente não os lê no dia a dia.
- Memória nunca cruza empresas; o filtro fica no banco.
- Dado sensível (CPF, cartão) entra mascarado. O cliente final pode pedir para apagar o próprio histórico.

**Aprendizado do setor**

Padrões que aparecem nos atendimentos viram sugestões para a base de conhecimento. Uma sugestão só entra depois de aprovada por uma pessoa.

## Painel de operação e gerenciamento

O nexoIA tem duas áreas: Operação, para acompanhar os agentes ao vivo, e Gerenciamento, para configurá-los. Protótipo navegável em [`docs/prototipo/operacao.html`](prototipo/operacao.html), com dados simulados.

**Operação**

- Visão do operador, só dentro do nexoIA e só para o dono do produto: todas as empresas em volta da triagem, com custo de IA, modelos usados e webhooks repetidos ignorados.
- Visão da empresa: um componente embutido, exibido no nexochat e no Nexohub. Mostra só os setores e atendentes daquela empresa, sem custo nem modelo, com o percentual resolvido sem humano. O acesso usa um token curto assinado, preso a uma empresa e somente leitura; o nexoIA só aceita ser embutido nos domínios do nexochat e do Nexohub.
- Tocar num atendimento abre o resumo geral do cliente ao lado da conversa.
- Cada empresa e setor mostra se a IA está ligada, quem mudou e quando.
- Escala: acima de 7 empresas, as menores se agrupam em “Outras”; um setor mostra até 6 atendentes e depois “+N”; a lista mostra os 60 mais recentes, com busca e filtros.
- Eventos chegam por WebSocket, filtrados por empresa no servidor.

**Gerenciamento**

A configuração se divide pelo dono: tudo que é da empresa é controlado pelo Nexohub; o nexoIA só guarda o que é do produto.

| Configuração | Dono | Exemplos |
| --- | --- | --- |
| Da empresa | Nexohub | Vínculo do produto, setores e atendentes, regras de transferência, base de conhecimento, liga/desliga da IA, teto de custo |
| Do produto | nexoIA | Provedores de modelo (Google, Anthropic, OpenRouter ou outro, cada um um adaptador atrás da mesma interface), modelos disponíveis e política padrão, catálogo de ferramentas que um agente pode usar (consulta ao ERP, segunda via, agendamento), pacotes por ramo como modelo inicial opcional, janela e teto do resumo geral, limites técnicos dos workers |

- O Nexohub pode criar um agente novo para qualquer empresa, de qualquer ramo. O pacote do ramo é só um ponto de partida opcional. Um agente é definido por dados, nunca por código: nome, objetivo, instruções, setor, ferramentas permitidas, base de conhecimento, regra de transferência e política de modelo.
- O Nexohub é o único que escreve configuração de empresa no nexoIA. Qualquer outra origem é recusada.
- Cada configuração chega como estado desejado com versão, como os comandos: repetida, não muda nada; mais antiga, é ignorada.
- O nexoIA guarda a última configuração recebida e continua rodando com ela se o Nexohub cair.
- Tocar num setor na Operação abre a configuração dele no Nexohub.

## Regras e pendências

**Regras que não mudam**

- Idempotência em toda escrita: webhook, transição de estado, comando do hub, mesclagem de resumo.
- Isolamento por empresa no servidor e no banco, nunca só na tela.
- Nada fixo que não escale: setores, atendentes, empresas e modelos vêm de cadastro.
- Comando é estado desejado com versão, nunca “inverter”.
- Erro de comunicação é mostrado ao cliente; nada finge ter dado certo.

**Decidido**

- Stack: Fastify com TypeScript, PostgreSQL, Redis e BullMQ no motor; painel em React com Vite, TanStack Router e Query.
- Painel e motor conversam só pelo que está em `packages/contratos`.
- Entregas no Trello (quadro nexoIA), um PR por cartão na develop.

**Pendências**

- [ ] Prazo de retenção dos resumos individuais (LGPD)
- [ ] Teto de tamanho final do resumo geral, depois de medir em atendimentos reais
- [ ] Contrato da API entre Nexohub e nexoIA (conector MCP ou HTTP)
