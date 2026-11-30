# Nexohub: arquitetura técnica

## Visão geral

O Nexohub tem duas metades. O **plano de controle** é o hub: onde você implanta empresas, escreve pacotes, configura cada produto e publica versões. O **plano de execução** roda ao lado do nexochat e é quem atende: recebe a mensagem, executa o fluxo do cliente, chama a IA e os conectores.

A regra que separa as duas: nenhuma mensagem de cliente passa pelo hub. A execução trabalha com a última versão publicada que recebeu. Se o hub cair, ninguém deixa de ser atendido. Só não dá para mudar configuração até ele voltar.

![Hub e execução](../diagramas/drawio/png/02-arquitetura.png)

Dentro da execução, o nexochat avisa um único destino, o serviço de fluxos, pelo webhook do Agent Bot. Enquanto a conversa está com a IA, o serviço de fluxos repassa cada mensagem para o Atendimento por IA, que responde e transfere direto pela API do nexochat. Se a IA cair, o serviço de fluxos manda a conversa para a fila humana.

| Serviço | Plano | Tecnologia | Faz | Guarda |
| --- | --- | --- | --- | --- |
| Nexochat | Execução | Rails (fork do Chatwoot) | Canais, caixa humana, telas K do cliente | Conversas, contatos, times |
| Serviço de fluxos | Execução | NestJS | Executa os blocos, aplica as travas legais durante o fluxo, repassa para a IA | Cópia dos fluxos publicados, estado de cada conversa no fluxo |
| Atendimento por IA (api e workers) | Execução | NestJS + BullMQ | Roda o atendimento: contexto, roteamento, travas, chamada ao modelo | Cópia dos manifestos e da base publicados, atendimentos, memória, cartões, eventos |
| Gateway de conectores | Execução | NestJS | Traduz capacidade em chamada ao conector e aplica as travas da capacidade, para qualquer produto | Cópia das conexões, com a credencial cifrada |
| Barramento de eventos | Execução | NestJS + BullMQ | Entrega os eventos de um produto aos outros e ao hub | Entregas pendentes |
| Nexohub: API e workers | Controle | NestJS + BullMQ | Empresas, assinaturas, implantação, administração de cada produto, publicação, aprendizado, relatórios | O original de toda configuração: empresas, conexões, pacotes, manifestos, fluxos, base de conhecimento, sugestões |
| Painel do Nexohub | Controle | React | Telas T01 a T16, com um módulo por produto | Nada, só usa a API do hub |

## Hub e produtos

A empresa é cliente do Nexohub e contrata produtos dentro dele. O Atendimento por IA é o primeiro, mas a base já nasce pronta para os outros.

**Cada produto tem duas metades.** A administração mora no hub, como um módulo: telas, rascunho, validação e publicação. A execução mora ao lado do nexochat, como um serviço isolado que só lê o que foi publicado. As duas metades combinam pelo formato da publicação, definido em código no pacote `publicacao`.

Catálogo

| Produto | O que faz | Administração (no hub) | Execução |
| --- | --- | --- | --- |
| Atendimento por IA | Atendentes virtuais por setor, com pacotes por ramo | Pacotes, configuração da IA, base de conhecimento, aprendizado, simulador | Serviço `ia` (api e workers do motor) |
| Chatbot de fluxos | O fluxo visual sozinho, sem IA: menus, coleta de dados, distribuição para times | Rascunho, checagem das travas legais e publicação dos fluxos | Serviço de fluxos |
| CRM | Funil de vendas, negócios, tarefas e origem de cada lead | Funis, etapas e campos | Serviço próprio |
| Cobrança | Régua e campanhas de cobrança, acordos, acompanhamento de inadimplência | No próprio nexochat, por enquanto | Nativa no nexochat (já existe) |
| Agendamento | Agenda de profissionais e salas, lembretes, confirmação e remarcação | Agendas, profissionais, regras de lembrete | Serviço próprio |
| Campanhas e pesquisas | Disparos de WhatsApp e pesquisa de satisfação depois do atendimento | Campanhas e questionários | Serviço próprio |

O Chatbot de fluxos já existe na arquitetura, porque o serviço de fluxos funciona sem IA. Ele pode ser vendido sozinho como porta de entrada e virar Atendimento por IA quando o cliente quiser.

Cada produto se registra no hub dizendo:

- quais passos de implantação precisa (o assistente junta os passos dos produtos contratados);
- quais capacidades exige (para a T04 pedir as conexões certas);
- quais eventos publica e escuta;
- quais telas tem no painel do Nexohub e no nexochat.

O assistente de implantação tem sempre cinco passos: Produtos e ramo, Dados, Integrações, Configurar produtos e Revisar e publicar. No passo Configurar produtos, um seletor mostra um produto contratado por vez, com os passos que ele registrou: o Atendimento por IA traz Conhecimento, Atendentes e cenários e Simulador, e o Chatbot de fluxos traz Fluxo inicial. Produto novo entra no seletor sem aumentar a barra. Uma empresa só com chatbot vê só o Fluxo inicial no seletor e testa o fluxo no simulador do nexochat.

O que é do hub

| Parte | Por que fica no hub |
| --- | --- |
| Empresas e assinaturas | Saber quais produtos cada empresa contratou e em que plano. Um produto não contratado não aparece nem recebe eventos |
| Dados comuns da empresa | Horários, feriados, equipes e endereço servem a todos os produtos. A IA, o chatbot e o agendamento leem a mesma fonte |
| Conexões | O IXC é configurado uma vez e serve ao atendimento, ao CRM e à cobrança. O hub guarda e publica para o gateway |
| Implantação | O primeiro passo é escolher os produtos. Depois vêm os passos de cada um |
| Publicação | Validar, montar a versão e mandar para a execução. Voltar versão também é daqui |
| Monitoramento, custos e aprendizado | Os eventos voltam da execução para o hub, que monta as telas T13 e K04 e procura sugestões |
| Usuários do cliente | Continuam sendo os do nexochat. As telas K gravam no hub com o login do nexochat. O cliente não entra no hub |

O que fica na execução

| Parte | Por que fica na execução |
| --- | --- |
| Gateway e travas das capacidades | É chamado no meio de cada conversa. Se dependesse do hub, o hub fora do ar pararia o atendimento |
| Barramento de eventos | Eventos como `lead.qualificado` nascem durante a conversa e precisam chegar ao CRM mesmo com o hub fora |
| Busca na base de conhecimento | O conteúdo é editado e indexado no hub, mas a busca roda numa cópia ao lado do motor |

Como os produtos conversam

Nenhum produto chama o banco do outro. Quando algo importante acontece, o produto grava um evento na mesma transação do dado (tabela de saída, o padrão outbox). O barramento lê essa tabela e entrega uma cópia para cada produto contratado que assina aquele evento, numa fila própria do produto. Se um produto estiver fora do ar, os eventos esperam na fila dele e os outros não são afetados. O hub assina todos, para monitoramento e aprendizado.

A entrega é "pelo menos uma vez". Todo evento tem um id, e quem recebe ignora um id que já processou.

Quando um produto precisa perguntar algo a outro na hora (o agente de vendas quer saber se o contato já tem negócio aberto), a pergunta vira uma capacidade, como as dos conectores: `crm.buscar_negocio(contato)`. O motor chama pelo gateway, com as mesmas travas.

A Cobrança, um produto que já existe

A Cobrança já roda dentro do nexochat, com aba própria no menu da esquerda e um atalho na sidebar da conversa. Ela continua lá: funciona, não faz chamadas pesadas de IA e tudo que o cliente usa já aparece no nexochat. Mover para o modelo de duas metades só faria sentido se um dia ela precisasse ser vendida sem o nexochat. O que muda é como ela se liga ao resto:

- É registrada no hub como produto. O hub sabe quem contratou, ela aparece na T16 e o menu dela só aparece para quem tem.
- A conexão com o IXC, que hoje a integração nativa do nexochat usa, passa a ser cadastrada uma vez só, no hub (T04). O hub publica essa conexão para o gateway e para a integração do nexochat.
- Leituras (faturas, cadastro) continuam diretas do nexochat para o IXC, como já funcionam.
- Escritas com trava (gerar PIX, liberação de confiança, abrir chamado) passam a ser chamadas ao gateway, pela rede compartilhada. Sem isso, a trava "um PIX por fatura" não veria o PIX gerado pela Cobrança, e o cliente poderia receber dois.
- Os eventos dela (`pagamento.recebido`, `acordo.fechado`, `fatura.vencida`) vão para o barramento por um adaptador pequeno. Assim a IA sabe, por exemplo, que o cliente fechou um acordo e não oferece outro.

**Catálogo de eventos (primeira versão)**

| Evento | Quem publica | Quem escuta | O que acontece |
| --- | --- | --- | --- |
| `lead.qualificado` | Atendimento por IA | CRM | Cria o negócio no funil com conversa, plano sugerido, temperatura e quem indicou |
| `atendimento.finalizado` | Atendimento por IA, Chatbot | CRM, Campanhas e pesquisas | CRM registra o contato na linha do tempo. Pesquisas manda a de satisfação |
| `cancelamento.pedido` | Atendimento por IA | CRM, Cobrança | CRM abre tarefa de retenção. Cobrança confere pendências antes de encerrar |
| `negocio.ganho` | CRM | Agendamento, Atendimento por IA | Agendamento sugere a instalação. A IA passa a tratar como cliente |
| `negocio.aberto` | CRM | Atendimento por IA | A IA recebe no contexto que existe uma negociação e trata com prioridade |
| `pagamento.recebido` | Conector do ERP | Atendimento por IA, Cobrança | A IA avisa que liberou. Cobrança tira o cliente da régua |
| `fatura.vencida` | Conector do ERP | Cobrança | Entra na régua de cobrança |
| `acordo.fechado` | Cobrança | Atendimento por IA | A IA sabe do acordo e não oferece outro |
| `agendamento.criado`, `agendamento.cancelado` | Agendamento, Atendimento por IA | Campanhas e pesquisas, CRM | Lembretes e confirmação. CRM registra |
| `pesquisa.respondida` | Campanhas e pesquisas | CRM, Atendimento por IA | Nota baixa abre tarefa no CRM e entra no aprendizado |
| `lead.capturado` | Chatbot de fluxos (bloco Criar negócio no CRM) | CRM | Cria o negócio com o que o fluxo coletou. É o que permite vender o CRM sem a IA |
| `cliente.criado` | CRM, depois de criar o cliente no ERP pelo conector | Atendimento por IA, Cobrança | A IA passa a achar o cadastro novo. Cobrança passa a acompanhar as faturas dele |

Esse catálogo fica no pacote `contratos`, em Zod, como os outros payloads. Evento novo é código revisado, nunca texto livre.

O Chatbot de fluxos também pode assinar eventos. Um fluxo pode, por exemplo, mandar "seu pagamento foi confirmado e a internet já voltou" quando chega `pagamento.recebido`, sem nenhuma IA envolvida.

**A conta no nexochat**

O hub cria a conta de cada empresa no nexochat durante a publicação (RF52). O nexochat é um Chatwoot, então são duas APIs: a Platform API, com o token do servidor cadastrado em Configurações (T20), cria conta e usuários, e a API da conta cria times e etiquetas. A Platform API não tem rota de times, por isso a sequência passa por um usuário de sistema.

1. Criar a conta (Platform API).
2. Criar o usuário de sistema "Nexohub". A resposta já traz o token dele, que o hub guarda cifrado em `empresas.sistema_token_cifrado`.
3. Criar o administrador da empresa e ligar os dois à conta como administradores (Platform API, Account Users).
4. Com o token do usuário de sistema, criar os times e as etiquetas (API da conta).
5. Mandar o e-mail de boas-vindas ao administrador, pelo hub, com o link de primeiro acesso. O Chatwoot não manda convite quando o usuário nasce pela Platform API.

Cada passo grava o ID que recebeu antes de seguir, então repetir a tarefa não cria nada em dobro. O token do administrador da empresa nunca é usado: se ele trocar o token no perfil, nada quebra.

Vincular uma conta que já existe tem um limite: a Platform API só acessa contas que ela mesma criou. Para contas criadas pela interface, o operador roda uma vez no servidor `PlatformAppPermissible.create!` para aquela conta, e a T03 mostra o comando pronto quando o teste de acesso falha. O fork está na 4.17.1, então as chamadas usam o cabeçalho `api_access_token`; o `Authorization: Bearer` só existe a partir da 4.19.

**Motivos de atendimento**

Os motivos são do hub e não da IA, porque servem também a quem não contratou IA. Cada ramo tem uma lista padrão (T21). A empresa recebe uma cópia na implantação e pode acrescentar os próprios. Na publicação, o hub cria uma etiqueta para cada motivo com o token do usuário de sistema: o título é o slug (`financeiro-segunda-via`) e o nome legível vai na descrição. A lista ativa também vai no manifesto, e a IA, ao finalizar, aplica o motivo como etiqueta e grava o mesmo slug no resumo.

Pedido de motivo novo passa por uma busca de nome parecido com `pg_trgm`, depois de tirar acento e trocar números por extenso ("2 via" vira "segunda via"). Um job compara de tempos em tempos as etiquetas da conta com a lista e grava as que sobram em `etiquetas_fora_lista`. Juntar uma etiqueta com um motivo re-etiqueta as conversas pela API e apaga a etiqueta solta. Falta confirmar no código do fork se as conversas guardam o nome da etiqueta: se guardarem, renomear não basta e a junção tem que passar conversa por conversa.

## Stack

Tudo que é novo é TypeScript. O único código em outra linguagem é o nexochat, e nele só entram telas em Vue dentro de custom/, que chamam as APIs dos serviços novos. Ninguém precisa escrever Ruby.

| Camada | Escolha | Por quê |
| --- | --- | --- |
| Linguagem | TypeScript | Uma linguagem só em backend, painel e conectores |
| Framework | NestJS | Módulos, injeção de dependência e guards combinam com a separação em domínio e infraestrutura |
| Repositório | Monorepo com pnpm e Turborepo | Os serviços compartilham o schema do manifesto e os contratos sem copiar código |
| Banco | Postgres 16 com pgvector | Já roda na Swarm. Base de conhecimento e dados no mesmo banco, sem serviço de vetor separado |
| Acesso ao banco | Drizzle | SQL visível, migrações simples e suporte a pgvector |
| Fila | Redis + BullMQ | Sucessor do Bull que você já usou no broker do WhatsApp. Garante uma mensagem por vez por conversa |
| Validação | Zod | O mesmo schema valida o manifesto no painel, na API e no motor |
| Modelo de IA | SDKs oficiais atrás de uma interface própria | Trocar de provedor ou de modelo é configuração. Sem framework pesado no meio |
| Conectores | SDK oficial do MCP em TypeScript | Cada sistema vira um servidor MCP, testável sozinho |
| Painel do Nexohub | React, Vite, TanStack Query | Casca única do Nexohub com um módulo por produto. Separado do nexochat, só consome a API do hub |
| Editor de fluxos (K06) | Vue com Vue Flow, dentro do custom/ do nexochat | Mesma tecnologia das telas do Chatwoot, biblioteca pronta de blocos ligados por setas |
| Logs e rastreio | Pino + OpenTelemetry | Cada mensagem tem um id que atravessa fluxos, motor e conectores |
| Testes | Vitest + simulador de conversas | Cada pacote traz conversas de exemplo que rodam a cada publicação |
| Deploy | Docker Swarm + Traefik, imagens no GitHub Container Registry, GitHub Actions | O mesmo jeito que você já sobe os outros serviços |

O hub e a execução têm cada um seu Postgres e seu Redis, e os dois são separados dos do Chatwoot. Um relatório pesado no hub não deixa o atendimento lento, e um pico de conversas na IA não deixa o Sidekiq do chat lento.

**Estrutura do monorepo**

```
apps/
  nexohub/      # controle: empresas, implantação, administração de cada produto, publicação, aprendizado
  painel/       # React: casca do Nexohub, um módulo por produto
  ia/           # execução: Atendimento por IA, processos api e worker
  fluxos/       # execução: Chatbot de fluxos
  gateway/      # execução: conectores e travas das capacidades
  barramento/   # execução: entrega de eventos entre produtos e para o hub
packages/
  manifesto/    # schema Zod, tipos e validador
  publicacao/   # formato e hash do que o hub publica e a execução recebe
  contratos/    # payloads e catálogo de eventos entre os serviços
  motor-core/   # roteamento, regras de conversa e cartão, sem dependência de infraestrutura
  conectores/   # servidores MCP: ixc, acs
```

O `motor-core` não conhece banco, fila nem HTTP. Recebe o manifesto, o contexto e a mensagem, e devolve decisões. É o pacote mais importante para ter teste, porque é onde mora a regra de negócio.

## Modelo de dados

São dois bancos Postgres, um do hub e um da execução, cada um com um schema por serviço. Cada serviço só escreve no seu. Toda tabela com dado de cliente tem `empresa_id`, e o Postgres aplica Row Level Security com a empresa da requisição. Mesmo que um bug esqueça o filtro, o banco não devolve dado de outra empresa.

No hub mora o original de tudo que é configuração. Na execução mora uma cópia do que foi publicado, só para leitura, mais o que nasce do atendimento.

Banco do hub

| Schema | Tabela | Guarda | Campos principais |
| --- | --- | --- | --- |
| nexohub | ramos | Ramos de negócio, com hierarquia. Pacote, motivos e modelos de fluxo pendem de um ramo. Global | slug, nome, pai\_slug |
| nexohub | motivos\_ramo | Motivos padrão de cada ramo (T21). Global | ramo, slug (título da etiqueta), nome, setor, descricao, cor, ordem, ativo. Índice de trigramas no nome |
| nexohub | motivos | Os motivos de cada empresa: cópia dos do ramo e os próprios | empresa\_id, origem (ramo ou empresa), motivo\_ramo\_id, slug, nome, setor, status (ativo, pedido, inativo), etiqueta\_nexochat\_id, sincronizado\_em |
| nexohub | etiquetas\_fora\_lista | Etiquetas da conta que não estão na lista, esperando decisão | empresa\_id, etiqueta\_nexochat\_id, titulo, conversas, sugestao\_motivo\_id, decisao (pendente, juntada, promovida, ignorada), motivo\_destino\_id |
| nexohub | servidores\_nexochat | Onde o hub cria ou vincula contas (T20). Global | nome, url, token\_plataforma\_cifrado, padrao (só um), ativo |
| nexohub | empresas | Cada cliente | nome, ramo, conta\_nexochat\_id (nula até a publicação), servidor\_nexochat\_id, conta\_nexochat\_status, admin\_nome, admin\_email, admin\_usuario\_nexochat\_id, sistema\_usuario\_nexochat\_id, sistema\_token\_cifrado, boas\_vindas\_enviada\_em, setor\_regulado |
| nexohub | assinaturas | Produtos contratados | empresa\_id, produto, plano, status |
| nexohub | dados\_empresa | Dados comuns a todos os produtos | empresa\_id, endereços, horários, feriados |
| nexohub | equipes | Times humanos por setor | empresa\_id, setor, time\_nexochat\_id |
| nexohub | conexoes | Acesso aos sistemas da empresa | empresa\_id, conector, credencial\_cifrada, status, verificado\_em |
| nexohub | publicacoes | Cada versão mandada para a execução | empresa\_id, produto, numero, hash, conteudo (jsonb), autor, aplicada\_em |
| nexohub | eventos | Cópia dos eventos que voltam da execução | empresa\_id, produto, tipo, detalhe (jsonb), tokens, custo, criado\_em |
| ia\_admin | pacotes, pacote\_versoes | Cada ramo e seu conteúdo versionado | slug, ramo, pai\_id, numero, conteudo (jsonb) |
| ia\_admin | configuracoes | O que a IA de cada empresa tem de próprio | empresa\_id, rascunho (jsonb): personas, escolhas, cenários sobrescritos, ia\_ligada |
| ia\_admin | manifestos | Pacote, dados da empresa e configuração já resolvidos | empresa\_id, numero, pacote\_versao\_id, conteudo (jsonb), hash, ativo |
| ia\_admin | documentos, trechos | Base de conhecimento, já indexada | empresa\_id, titulo, origem, status; texto, embedding (vector) |
| ia\_admin | sugestoes | Aprendizado para aprovar | empresa\_id, pergunta, resposta, ocorrencias, status |
| ia\_admin | habilidades | Biblioteca de habilidades nos três escopos | slug, nome, escopo, pacote\_id ou empresa\_id, origem, origem\_id, sempre\_no\_catalogo, arquivada\_em |
| ia\_admin | habilidade\_versoes | Texto de cada versão, nunca editado depois de publicado | numero, quando\_usar, procedimento, capacidades, ferramentas, exemplos, embedding, status |
| ia\_admin | habilidades\_empresa | O que cada empresa liga, fixa e ajusta | empresa\_id, habilidade\_id, ligada, versao\_fixada\_id, ajuste |
| ia\_admin | copias | Registro de cada cópia entre empresas, para revisar, desfazer e auditar | origem\_empresa\_id, destino\_empresa\_id, itens (antes e depois), status, criada\_por, publicada\_em, desfeita\_em |
| ia\_admin | estilos\_conversa | Limites do jeito de conversar de cada empresa, com faixa no banco | empresa\_id, max\_caracteres, max\_perguntas, permite\_listas, emoji, max\_mensagens, tratamento |
| nexohub | finalidades\_mensagem | Catálogo de finalidades de mensagem pronta, de todas as empresas | slug, nome, descricao, dados, botao, produtos |
| nexohub | mensagens\_prontas | Template de cada finalidade em cada caixa de entrada da empresa | empresa\_id, finalidade, caixa\_nexochat\_id, template\_nome, idioma, variaveis, botao\_variavel, status, verificado\_em |
| fluxos\_admin | fluxos, fluxo\_versoes | Rascunhos e versões dos fluxos | empresa\_id, nome, caixas\_de\_entrada, grafo (jsonb), checagem das travas |

Banco da execução

| Schema | Tabela | Guarda | Campos principais |
| --- | --- | --- | --- |
| ia | manifestos\_ativos | Cópia do manifesto publicado | empresa\_id, numero, hash, conteudo (jsonb) |
| ia | trechos | Cópia da base para a busca | empresa\_id, documento\_id, texto, embedding (vector) |
| ia | atendimentos | Uma conversa enquanto está com a IA | empresa\_id, conversa\_nexochat\_id, manifesto\_numero, etapa\_atual, nomes\_sorteados, transferencias, status |
| ia | memoria, cartoes | Histórico que vai para o modelo e cartões de passagem | atendimento\_id, papel, conteudo; de, para, conteudo (jsonb) |
| ia | eventos | Tudo que aconteceu, só acrescenta | atendimento\_id, empresa\_id, tipo, etapa, detalhe (jsonb), tokens, custo |
| fluxos | fluxo\_versoes\_ativas | Cópia do fluxo publicado | empresa\_id, fluxo\_id, numero, grafo (jsonb) |
| fluxos | sessoes | Onde cada conversa está no fluxo | conversa\_nexochat\_id, empresa\_id, fluxo\_numero, bloco\_atual, atributos (jsonb), estado |
| gateway | conexoes\_ativas | Cópia das conexões | empresa\_id, conector, credencial\_cifrada |
| barramento | entregas | Eventos esperando cada produto | evento\_id, produto, tentativas, status |
| ia | resumos\_atendimento | Memória de cada atendimento que terminou | empresa\_id, contato\_nexochat\_id, conversa\_nexochat\_id, assunto, motivo, resumo, pendente, humor, criado\_em |
| ia | fichas\_cliente | Fatos que duram sobre o contato | empresa\_id, contato\_nexochat\_id, fatos (jsonb), atualizada\_em |

O campo `estado` da sessão decide para onde vai a próxima mensagem: `no_fluxo` (o serviço de fluxos executa), `com_ia` (repassa para a IA) ou `com_humano` (ignora, o humano está atendendo).

Cada serviço da execução tem também sua tabela `eventos_saida`, de onde o barramento lê. Os produtos que vierem depois ganham um schema de cada lado (`crm_admin` no hub e `crm` na execução, por exemplo).

Manifestos, versões de pacote e versões de fluxo nunca são editados depois de publicados. Publicar cria uma linha nova, e voltar uma versão é mandar a versão anterior de novo para a execução.

Modelo físico

O modelo completo está escrito em Drizzle, com tipos, chaves, índices e as políticas de RLS, e foi testado num Postgres 16 com pgvector. No monorepo ele vai para o pacote `bancos`. O desenho das tabelas está nas páginas 14 e 15 do draw.io. Decisões que não ficam óbvias lendo o código:

- **RLS na prática.** Todo serviço que atende uma empresa abre a transação com `SET LOCAL app.empresa_id`. Sem isso, o papel de app não enxerga nenhuma linha. Quem cruza empresas (publicação, barramento, aprendizado, relatórios, a lista da T01) usa um papel de sistema que ignora a RLS, e só esses processos têm esse papel.
- **A execução não tem tabela de empresas.** Ela está em outro banco e só conhece `empresa_id`. Quem garante que a empresa existe é o hub, ao publicar.
- **Cada cópia guarda o hash da versão.** É o que o serviço compara com o hub ao subir.
- **Apagar.** No hub, apagar uma empresa apaga em cascata tudo que é dela. Na execução, o hub publica a remoção e cada serviço limpa o que é da empresa. O pedido de exclusão de um contato apaga memória, resumos, ficha e cartões dele.
- **Eventos do hub sem chave estrangeira.** A tabela recebe muito e precisa ser barata de gravar. Quando crescer, ela é dividida por mês.
- **Embedding com 1.536 dimensões.** É amarrado ao modelo de embeddings da T18. Trocar esse modelo significa reindexar a base de todas as empresas.
- **Busca híbrida.** Índice HNSW por similaridade de cosseno no vetor e um índice de texto em português gerado pelo próprio banco. Os dois ficam só na cópia da execução, onde a busca acontece.
- **O gateway guarda cada chamada.** A tabela `gateway.execucoes` registra a chamada de qualquer produto, com uma chave de idempotência única por empresa. É dali que as travas leem o que já aconteceu, e a chave impede o mesmo PIX vindo da IA e da Cobrança.
- **Outbox com índice parcial.** Cada `eventos_saida` tem um índice só nas linhas ainda não enviadas, que são as únicas que o barramento lê.
- **Credenciais em bytea, sempre cifradas.** Conexões, chaves dos provedores de IA e o segundo fator dos operadores. Nenhuma fica em texto.

## Contratos entre os serviços

Os payloads ficam no pacote `contratos`, escritos em Zod. Quem manda e quem recebe usam o mesmo tipo, então uma mudança quebra na compilação e não em produção.

| De | Para | Como | Quando |
| --- | --- | --- | --- |
| Nexochat | Serviço de fluxos | Webhook do Agent Bot | Toda mensagem nova e toda mudança de status da conversa |
| Serviço de fluxos | IA | `POST /v1/atendimentos` | Bloco Entregar para a IA |
| Serviço de fluxos | IA | `POST /v1/atendimentos/:id/mensagens` | Cada mensagem seguinte enquanto o estado é `com_ia` |
| IA | Nexochat | API do Chatwoot | Responder, nota privada com o cartão, atribuir time, etiqueta, mudar status |
| IA | Serviço de fluxos | `POST /v1/sessoes/:conversa/estado` | A IA transferiu para humano ou encerrou |
| IA, serviço de fluxos e outros produtos | Gateway | `POST /v1/capacidades/:nome` | Ferramenta da IA ou bloco de sistema do chatbot. A resposta tem as saídas sucesso, bloqueado e erro |
| Todos os produtos | Barramento | Tabela `eventos_saida` (outbox) | Algo importante aconteceu |
| Barramento | Hub | Fila do hub | Cópia de todos os eventos, para monitoramento, custo e aprendizado |
| Hub | Cada serviço da execução | `PUT /v1/publicacoes/:empresa` | Publicar ou voltar uma versão |
| Serviço da execução | Hub | `GET /v1/publicacoes/ativas` | Ao subir e de tempos em tempos, para conferir o hash |
| Hub | Gateway | `POST /v1/conexoes/verificar` | Teste de conexão na T04 |
| Telas K01 a K04, K06 e K07 | Hub | API com o login do nexochat | Base, aprendizado, configuração, resultados, editar e publicar fluxos |
| Tela K05 | Serviço de fluxos | API com o login do nexochat | Devolver a conversa para a IA |
| Painel do Nexohub | Hub | API com login próprio | Tudo que é do operador |
| Hub | Integração IXC do nexochat | PUT /v1/publicacoes/:empresa (só conexões) | Cadastro ou troca da conexão do IXC na T04 |
| Nexochat (Cobrança) | Gateway | POST /v1/capacidades/:nome | Gerar PIX, liberação de confiança, abrir chamado |
| Nexochat (Cobrança) | Barramento | POST /v1/eventos (adaptador) | pagamento.recebido, acordo.fechado, fatura.vencida |

**Entregar para a IA**

```json
POST /v1/atendimentos
Idempotency-Key: kc-msg-88231
{
  "empresa_id": "emp_toplink",
  "conversa": { "nexochat_id": 4512, "caixa_id": 3, "canal": "whatsapp" },
  "contato": { "telefone": "+5511999990000", "nome": "Maria" },
  "setor": "suporte",
  "cartao": {
    "origem": "fluxo",
    "opcao_escolhida": "1. Suporte técnico",
    "atributos": { "cpf": "***.***.***-12" }
  },
  "mensagem": { "nexochat_id": 88231, "texto": "tô sem internet", "anexos": [] }
}
```

A resposta é só `202 Aceito` com o id do atendimento. O trabalho de verdade acontece no worker, e a resposta ao cliente vai direto pela API do nexochat.

**Três regras dos contratos**

1. Toda chamada leva o id da mensagem do nexochat como chave de idempotência. Webhook repetido não gera resposta duplicada.
2. Quem recebe responde em menos de 1 segundo e enfileira. Nada de chamar o modelo dentro da requisição HTTP.
3. Se a IA não aceitar em 5 segundos ou devolver erro, o serviço de fluxos muda o estado para `com_humano` e manda para a fila humana com o cartão como nota privada.

**Login nas telas K**

As telas K rodam dentro do nexochat e já têm o login do usuário. Elas mandam o token desse login para os serviços, que confirmam com a API do Chatwoot quem é o usuário e de qual conta ele é administrador, e guardam essa resposta por alguns minutos. Assim não precisa escrever um controller em Rails para emitir token.

Publicação

O hub monta a versão, valida e calcula o hash. Depois manda para cada serviço da execução que precisa dela: o manifesto e os trechos da base para a IA, o fluxo para o serviço de fluxos, as conexões para o gateway. Cada serviço grava a cópia e responde com o hash. A versão só aparece como aplicada no painel quando todos confirmaram.

- Se a execução estiver fora do ar na hora, o hub tenta de novo até conseguir.
- Ao subir, cada serviço da execução pergunta ao hub as versões ativas e compara os hashes. Se o hub não responder, segue com o que já tem.
- Pausar a IA (K03) é uma publicação pequena e precisa valer em segundos. O serviço de fluxos para de entregar para a IA e manda para a fila humana.

## Motor

O motor roda nos workers e processa uma conversa por vez: duas mensagens da mesma conversa nunca rodam em paralelo, mas conversas diferentes rodam ao mesmo tempo. A garantia vem de uma trava no Redis por conversa.

**Ciclo de uma mensagem**

1. **Juntar.** A mensagem entra num buffer da conversa e o job espera alguns segundos de silêncio. Quem manda três mensagens seguidas recebe uma resposta só.
2. **Converter anexos.** Áudio vira texto, imagem vira descrição e texto lido, PDF vira texto.
3. **Carregar o manifesto ativo** da empresa, da cópia que o hub publicou na execução. Fica em cache na memória pelo hash, então só vai ao banco quando muda.
4. **Travas legais primeiro.** Pedido de pessoa ou de cancelamento é atendido antes de qualquer outra coisa, sem depender do modelo acertar.
5. **Montar o contexto** da lista `contexto` do manifesto, chamando o gateway em paralelo. O resultado fica guardado durante o atendimento, com validade curta para dados que mudam (status do contrato, sinal).
6. **Rotear** pela tabela do manifesto. É código do `motor-core`, não pergunta ao modelo.
7. **Montar a chamada ao modelo:** persona, políticas, o cenário da situação (veja Economia de tokens), contexto, cartão de passagem e memória. As ferramentas oferecidas são só as da etapa, já filtradas pelos pontos de escolha da empresa.
8. **Rodar o modelo** em até alguns passos. Cada pedido de ferramenta passa pelas regras de conversa do pacote e, no gateway, pelas travas da capacidade (antes, bloqueia se, máximo), as mesmas que valem para o chatbot. Trava não cumprida volta para o modelo como resultado, com o motivo.
9. **Conferir a saída:** tamanho, palavras proibidas, uma pergunta por mensagem. Se falhar, pede uma reescrita. Se falhar de novo, aplica a política de falha.
10. **Enviar** pela API do nexochat, gravar memória e eventos.
11. **Desfecho.** Continua, transfere para outro setor virtual (troca etapa e persona, gera o cartão), transfere para humano (atribui o time e avisa o serviço de fluxos) ou finaliza com protocolo.

**Filas**

| Fila | O que roda | Observação |
| --- | --- | --- |
| mensagens | O ciclo acima | Uma trava por conversa. É a fila que escala com mais workers |
| anexos | Conversão de áudio, imagem e PDF | Separada porque é lenta e não pode segurar a fila de mensagens |
| agendados | Eventos do manifesto com hora marcada: retorno 2 h depois do suporte, retomada do lead em 24 h | Jobs com atraso do BullMQ |
| externos | Eventos que chegam dos sistemas: pagamento recebido | O conector avisa, o motor decide se fala com o cliente |
| aprendizado | Minerar atendimentos finalizados | Roda fora do horário de pico |
| indexacao | Gerar embeddings de documentos novos | Disparada pela tela K01 |
| resumos | Resumo de cada atendimento finalizado e atualização da ficha do cliente | Modelo pequeno, pela API de lote. Não é tempo real |

**Quando algo falha**

Modelo fora do ar ou lento, conector com erro depois de uma nova tentativa, ou trava estourada várias vezes seguidas: o motor segue a política `falha_de_ferramenta` do manifesto (no Provedor, avisar que vai chamar alguém da equipe e transferir, sem citar o erro) e grava o evento com o motivo, que aparece na tela T13.

Memória do cliente

A IA não recebe as conversas antigas inteiras. Isso ficaria mais caro a cada atendimento, a IA se perderia em detalhe velho e repetiria dado pessoal sem precisar. Em vez disso, cada contato tem uma memória curta, guardada na execução e separada por empresa:

| Parte | O que guarda | Quando é feita |
| --- | --- | --- |
| Resumo do atendimento | 2 ou 3 linhas: assunto, o que foi feito, o que ficou pendente e como o cliente estava | Quando chega `atendimento.finalizado`, na fila `resumos`, com modelo pequeno e pela API de lote. Vale também para conversa atendida só pelo humano ou pelo chatbot, porque o resumo é feito a partir da conversa no nexochat |
| Ficha do cliente | Fatos que duram: problema que se repete, forma de pagamento preferida, retorno prometido, pedido de cancelamento anterior | Atualizada junto com cada resumo novo |

No atendimento novo, o motor coloca no contexto a ficha e os resumos dos 3 atendimentos mais recentes dos últimos 90 dias (os números são do pacote). Para algo mais antigo, a IA pede pela ferramenta `ver_historico(assunto)`, que devolve só os resumos que batem.

- CPF, dados bancários e de pagamento nunca entram no resumo nem na ficha.
- O prazo de guarda é por empresa. Pedido de exclusão do contato apaga resumos e ficha.
- O administrador vê a ficha e os últimos atendimentos na K05, ao lado da conversa.

## Economia de tokens

Cada mensagem do cliente custa o que vai para o modelo (entrada) mais o que ele escreve (saída). No Maestro, cada mensagem levava o prompt inteiro do agente: as regras comuns repetidas, todos os cenários do setor, todas as ferramentas e o histórico. A ideia aqui é o agente continuar inteligente, mas ler só o que aquela mensagem precisa.

**O que já está na arquitetura e economiza**

| Técnica | O que faz |
| --- | --- |
| Regra em código, não no prompt | Roteamento, travas, horários, travas legais e pontos de escolha são decididos pelo motor. O modelo não precisa ler nenhuma dessas regras |
| Prompt por etapa | O modelo recebe só os cenários e as ferramentas da etapa em que a conversa está, não os do pacote inteiro |
| Juntar mensagens | Três mensagens seguidas do cliente viram uma chamada só |
| Fluxo do cliente sem IA | Menus, coleta de dados e blocos de sistema (segunda via, chamado) não chamam o modelo |
| Limite de tamanho da resposta | Menos texto de saída, que é o token mais caro |

**O que entra agora**

| Técnica | Como funciona | Por que economiza |
| --- | --- | --- |
| Cenário sob demanda | Antes de chamar o modelo, o motor já sabe a situação pelo contexto (sinal em LOS, massiva, fatura em aberto). Manda só o texto completo dos 1 ou 2 cenários que batem; os outros vão só pelo nome. Se o modelo precisar de outro, pede pela ferramenta `ver_cenario` | Em vez de 9 cenários do suporte, vai 1 |
| Prefixo estável e cache do provedor | A chamada é montada sempre na mesma ordem: ferramentas da etapa, persona, políticas e cenários, dados fixos da empresa. Só depois vem o que muda: contexto, cartão, memória e a mensagem. A parte de cima se repete igual entre mensagens e entre clientes da mesma empresa, e o provedor cobra menos por ela | Na Anthropic, ler do cache custa 10% do preço normal de entrada (alguns modelos novos cobram ainda menos), e gravar custa 1,25 vez por 5 minutos. Na OpenAI o cache é automático a partir de 1.024 tokens |
| Memória curta | O modelo recebe as últimas mensagens, o cartão de passagem e um resumo do que veio antes, não a conversa inteira. O resumo é refeito só quando a conversa passa de um tamanho | Conversa longa não fica mais cara a cada mensagem |
| Contexto enxuto | O gateway devolve só os campos que a etapa usa, em linhas curtas ("Contrato 123, ativo, 500 Mega, vence dia 10"), nunca o JSON inteiro do ERP | O retorno do IXC costuma ter dezenas de campos que o agente não usa |
| Ferramentas enxutas | Descrições curtas e diretas, só as da etapa, e o resultado de cada ferramenta também filtrado | Definição de ferramenta vai em toda chamada |
| Modelo certo para cada tarefa | Modelo pequeno e barato para classificar, resumir a conversa e converter anexos. O modelo maior só para responder, e o pacote pode usar o pequeno também nas etapas simples | A maior parte das chamadas não precisa do modelo mais caro |
| Lote para o que não é tempo real | Aprendizado, resumos de fim de dia e geração de embeddings vão pela API de lote | OpenAI e Anthropic dão 50% de desconto em lote, com resposta em até 24 h |
| Base só quando precisa | A busca na base de conhecimento é uma ferramenta, não vai em toda mensagem. Quando vai, são poucos trechos curtos | Trecho de documento é o que mais incha uma chamada |

**Como fica uma mensagem típica (estimativa)**

| Parte | Tokens | Vai do cache |
| --- | --- | --- |
| Ferramentas da etapa | \~600 | Sim |
| Persona, políticas e cenário da situação | \~1.000 | Sim |
| Dados fixos da empresa | \~200 | Sim |
| Contexto calculado | \~250 | Não |
| Cartão de passagem e resumo | \~200 | Não |
| Últimas mensagens | \~300 | Não |
| Ficha do cliente e resumos anteriores | \~250 | Não |
| **Total de entrada** | **\~2.800** | **\~1.800 do cache** |

Com cache da Anthropic, os \~1.800 tokens de cima custam como \~180. A mensagem paga, na prática, perto de 1.180 tokens de entrada cheios em vez de 2.800. São números de ordem de grandeza: o valor real sai da medição na empresa piloto.

**Retorno das ferramentas compactado antes da IA**

O modelo nunca recebe o retorno bruto de um sistema. Entre o conector e o motor, cada capacidade passa por quatro passos, todos em código (sem chamar modelo nenhum):

1. **Filtrar na origem.** O conector já pede ao ERP só o que interessa: faturas em aberto e as duas últimas pagas, não o histórico inteiro.
2. **Escolher os campos.** A saída de cada capacidade tem um schema fixo, com poucos campos. O resto do retorno do ERP é descartado.
3. **Limitar listas.** No máximo alguns itens. Se houver mais, vai a contagem ("e mais 4 faturas pagas").
4. **Escrever em linhas curtas.** O resultado vira texto pronto para leitura, não JSON.

| Antes (retorno do ERP) | Depois (o que a IA lê) |
| --- | --- |
| Lista de faturas com dezenas de campos cada: ids internos, códigos de conta, datas de geração, flags, linha digitável, dados bancários | `Fatura 10/11: R$ 129,90, vence 10/11, em aberto, PIX disponível` e `Fatura 10/10: R$ 129,90, paga em 08/10` |

Dados sensíveis ficam de fora do que a IA lê quando ela não precisa deles (CPF completo, dados bancários). O retorno bruto fica guardado no evento, mascarado, para depurar um atendimento depois. Os campos e o formato de cada capacidade são definidos uma vez no conector e valem para a IA e para o chatbot.

**Cuidados para o cache funcionar**

- O prefixo estável precisa ter pelo menos 1.024 tokens, senão o provedor não guarda.
- Nada que muda pode ir antes dele: nem data e hora, nem nome do cliente, nem id da conversa. Data e hora vão no contexto, embaixo.
- O cache expira em minutos sem uso. Empresa com pouco movimento ganha menos. Para essas, o pacote pode usar o cache de 1 hora, que custa mais para gravar.
- Publicar uma versão nova do manifesto muda o prefixo e zera o cache daquela empresa, o que é esperado.

**Como medir**

Cada chamada grava no evento os tokens de entrada, os de cache e os de saída. O painel mostra o custo por mensagem por empresa e por etapa. Uma etapa que gasta muito mais que as outras aponta o cenário ou a ferramenta que precisa enxugar.

**Decisão em aberto**

O tamanho máximo da resposta (hoje 150 caracteres) entra nessa conta, porque saída custa mais que entrada. Vale fechar junto com a primeira medição real.

## Manifesto

O manifesto é o que o motor lê. Ele é montado no hub, no momento de publicar, juntando três camadas, e salvo pronto. O motor nunca resolve herança nem mistura configuração durante a conversa.

**Como as camadas se juntam**

1. **Pacote pai**, quando existe (ex.: um pacote "Clinica" de onde sai "Clinica odontologica").
2. **Pacote filho** por cima: listas como cenários e ferramentas são somadas, valores simples são trocados, e uma regra pode ser removida pelo nome.
3. **Por cima de tudo, os dados comuns da empresa que estão no hub (dados, horários, equipes) e a configuração da IA (escolhas dos pontos de escolha e os ajustes da aba Avançado)**.

O resultado ganha um hash. Se nada mudou, publicar não cria versão nova.

**Validação antes de publicar**

| Nível | Confere | Exemplo de erro |
| --- | --- | --- |
| Estrutura | O formato bate com o schema Zod | Campo `limite_de_caracteres` com texto em vez de número |
| Referências | Tudo que é citado existe | Roteamento manda para a etapa `retencao`, que não existe |
| Capacidades | Toda ferramenta e escolha ligada tem conector conectado | Escolha `registrar_no_crm` sem conexão com CRM |
| Equipes | Todo destino humano tem um time do nexochat | Sem time para `humano:retencao` |
| Travas legais | Nenhum ajuste desligou uma trava em empresa de setor regulado | Ajuste avançado que remove a saída para pessoa |
| Simulação | As conversas de exemplo do pacote passam | O caso "cliente sem internet com massiva" abriu chamado |

**Versões**

- Uma versão publicada nunca muda. Voltar é ativar uma versão anterior.
- O atendimento guarda o manifesto em que começou e termina nele, mesmo que uma versão nova seja publicada no meio.
- Uma versão nova do pacote não muda nenhuma empresa sozinha. O painel mostra "atualização disponível" na T01, e o operador revisa, simula e publica empresa por empresa.

**Onde moram os textos**

Os cenários ficam dentro do conteúdo da versão do pacote, como texto em Markdown, um por chave (`suporte.sem_conexao`). A empresa pode sobrescrever um cenário na aba Avançado. Quando sobrescreve, deixa de receber as melhorias daquele cenário nas próximas versões do pacote, e o painel avisa isso.

Provedor e modelo

O padrão de cada tarefa (responder, classificar, resumir, converter anexos, gerar embeddings) e o provedor reserva ficam nas configurações do hub. O pacote escolhe o modelo de cada etapa, herdando o padrão, e a empresa só muda isso no ajuste avançado. Tudo entra no manifesto, no campo `modelos`. As chaves de API são da plataforma, cifradas e publicadas para a execução do mesmo jeito que as conexões. O custo de IA entra no plano da empresa, então não existe chave de API da própria empresa.

## Habilidades

Uma habilidade é um procedimento curto que a IA só lê quando precisa: o prompt leva o catálogo (nome e quando usar, uma linha cada) e o passo a passo vem pela ferramenta `usar_habilidade(slug)`. Assim uma empresa pode ter 10 ou 200 habilidades sem pesar em cada mensagem.

**Escopo e herança**

Há três escopos: `geral` (todas as empresas), `pacote` (todas as empresas do pacote e dos pacotes filhos) e `empresa` (só ela). Um CHECK no banco garante que a habilidade de escopo `pacote` tem pacote e não tem empresa, e assim por diante. A empresa liga ou desliga cada uma e pode escrever um ajuste, que entra no fim do procedimento. Por isso ela continua recebendo as versões novas do pacote. Copiar para a empresa cria uma habilidade independente e fica para o último caso.

**Como o catálogo é montado na publicação**

1. A função `ia_admin.habilidades_da_empresa(empresa)` junta as gerais, as dos pacotes da empresa (subindo pelo `pai_id`) e as da própria empresa, sem as arquivadas.
2. De cada uma, pega a versão fixada pela empresa ou, sem fixação, a última publicada.
3. Compara as capacidades que a versão exige com as das integrações da empresa com status ok. O que falta vai na coluna `faltam`.
4. A publicação põe no manifesto só as ligadas com `faltam` vazio, já com o ajuste aplicado. A aba Habilidades (T24) usa a mesma função e mostra as bloqueadas com a integração que falta.
5. A execução lê as habilidades do manifesto ativo. Nada vai ao hub no meio da conversa.

**E se crescer**

Acima de 40 habilidades num catálogo, o motor faz uma pré-seleção antes de montar o prompt: compara o embedding da mensagem com o de `quando_usar` de cada versão (coluna já existente em `habilidade_versoes`) e manda só as 15 mais próximas, mais as marcadas como sempre presentes. Cada uso grava um evento `habilidade_usada` em `ia.eventos` com o slug, a versão e o resultado (resolveu, transferiu, abandonou), que alimenta a taxa de resolução da T22.

**Aprendizado e promoção**

Quando o aprendizado agrupa perguntas que pedem um procedimento, e não só uma resposta, a sugestão vira um rascunho de habilidade da empresa (`origem = aprendizado`, `sugestoes.habilidade_id` aponta para ela). O operador revisa e publica. Promover ao pacote cria uma habilidade de escopo `pacote` com `origem = promocao` e `origem_id` apontando para a original, e nunca acontece sozinho.

**Quem grava**

A RLS deixa cada empresa ver as gerais, as dos pacotes e as próprias, e só gravar nas próprias. As gerais e as dos pacotes são gravadas pelo papel de sistema, usado pela biblioteca (T22 e T23).

## Comparar e copiar entre empresas

Quando um provedor atende bem e outro mal, a T25 mostra lado a lado só o que difere entre os dois e o resultado de cada um nos últimos 30 dias. Daria para copiar tudo de uma vez, mas a cópia é item por item e sempre passa por uma revisão (T26), porque uma configuração boa numa empresa pode estar errada na outra.

**De onde vem cada parte**

| Parte | Fonte | Observação |
| --- | --- | --- |
| Resultado das duas empresas | `nexohub.resultado_ia(empresa, desde)` | Conta os eventos `atendimento_finalizado` que voltam da execução: resolvido, transferido ou abandonado |
| Diferenças | `ia_admin.comparar_empresas(a, b)` | Habilidades (ligada, versão, fixada, ajuste, bloqueada), chaves do rascunho da configuração (persona, políticas, cenários) e motivos próprios. Só o papel de sistema chama, porque lê duas empresas |
| Registro da cópia | `ia_admin.copias` | Origem, destino, itens com o valor de antes e de depois, quem copiou e o status (rascunho, publicada, desfeita) |
| Sugestão de levar ao pacote | view `ia_admin.ajustes_repetidos` | O mesmo ajuste, ignorando espaços nas pontas, em três ou mais empresas para a mesma habilidade |

**O que não vai sozinho**

A comparação já devolve um aviso por item, e a T26 não deixa copiar sem passar por ele:

- habilidade que exige uma capacidade que o destino não tem vai, mas fica bloqueada até a integração existir;
- ajuste ou texto da configuração que cita o nome da empresa de origem abre já em edição;
- habilidade própria da origem vira uma habilidade nova do destino, com `origem = copia` e `origem_id` apontando para a original.

**Desfazer**

A cópia escreve no rascunho do destino e guarda o valor anterior de cada item. Antes de publicar, desfazer volta o rascunho ao que era. Depois de publicar, desfazer gera um rascunho novo com os valores de antes, que passa pela publicação normal. Nada some do histórico, e a RLS deixa a empresa de origem ver o que saiu dela, sem poder gravar pelo destino.

## Jeito de conversar e mensagens prontas

O jeito de conversar não fica só no prompt, onde o modelo pode ignorar: o motor confere cada resposta antes de enviar. E tudo o que precisa de template do WhatsApp sai por uma ferramenta só, que escolhe o template certo de cada caixa de entrada.

**Conferência antes de enviar**

1. O prompt recebe os limites da empresa em uma frase (tabela `ia_admin.estilos_conversa`, publicada no manifesto).
2. A resposta pronta passa por uma checagem em código, sem modelo: conta os caracteres, conta os pontos de interrogação e procura linhas que começam com número, traço ou marcador.
3. Passou em tudo: envia.
4. Falhou: uma reescrita com o modelo da tarefa `resumir`, que é o mais barato, com a ordem de dizer o mesmo em até N caracteres, sem lista e com uma pergunta só.
5. Falhou de novo: divide em até `max_mensagens` mensagens nos pontos finais. Nunca vira lista.
6. Cada reescrita grava um evento `resposta_reescrita` com o tamanho antes e depois e a habilidade ativa. A T27 mostra quantas houve no mês, e a T13 junta por empresa.

**Mensagens prontas**

O catálogo `nexohub.finalidades_mensagem` diz o que cada finalidade precisa receber (para o PIX: `cliente.nome`, `fatura.valor`, `fatura.vencimento` e `pix.copia_e_cola`) e qual botão usa. A tabela `nexohub.mensagens_prontas` liga, por empresa, cada finalidade ao template aprovado de cada caixa de entrada, com o mapa de variáveis. Na publicação, só as com status aprovado entram no manifesto.

A IA chama `enviar_mensagem_pronta(finalidade, dados)`. O pedido passa pelo gateway como qualquer capacidade, então vale a chave de idempotência (a mesma fatura não gera dois PIX) e o registro fica em `gateway.execucoes`, com o código PIX mascarado. O gateway monta o envio para a API do nexochat assim:

```json
{
  "content_type": "template",
  "template_params": {
    "name": "pix_fatura_v2",
    "language": "pt_BR",
    "processed_params": {
      "body": { "1": "Maria", "2": "R$ 99,90", "3": "10/12" },
      "buttons": [{ "type": "copy_code", "parameter": "00020126..." }]
    }
  }
}
```

**Janela de 24 horas**

A execução guarda `ultima_mensagem_cliente_em` no atendimento. Dentro das 24 horas, a IA responde em texto e usa mensagem pronta só quando precisa de botão. Fora delas, o motor só aceita `enviar_mensagem_pronta`. Se a finalidade não tem template aprovado naquela caixa, a ferramenta devolve `sem_mensagem_pronta`: a IA avisa o cliente de que um atendente vai continuar, transfere com o cartão de passagem, e a T28 marca a falta naquela caixa.

## Conectores e MCP

Três peças, cada uma com um trabalho:

| Peça | O que é | Exemplo |
| --- | --- | --- |
| Capacidade | Uma ação com entrada e saída definidas, sem saber qual sistema atende | `buscar_faturas(contrato_id)` devolve lista de faturas com valor, vencimento e status |
| Conector | Um servidor MCP que implementa capacidades para um sistema | Conector IXC implementa buscar\_cliente, buscar\_faturas, gerar\_pix, abrir\_chamado |
| Gateway | O meio de campo entre o motor e os conectores | Recebe `buscar_faturas` da TopLink, acha a conexão IXC dela e chama |

**Por que o modelo não fala direto com o MCP**

O modelo só vê as ferramentas que o manifesto liberou para a etapa. Quando ele pede uma, o pedido passa pelo motor (travas) e depois pelo gateway. Se o modelo falasse direto com o servidor MCP, as travas do pacote virariam só texto no prompt de novo, que é exatamente o que o Atendimento por IA existe para evitar.

**Nenhum conector é só da IA**

Qualquer produto chama capacidades pelo mesmo gateway: o motor da IA, os blocos de sistema do Chatbot de fluxos, o CRM criando o cliente no ERP, a Cobrança consultando faturas. Por isso as travas que são sobre a ação no sistema moram na capacidade, dentro do gateway, e não no motor da IA:

| Onde fica | Exemplos | Vale para |
| --- | --- | --- |
| Trava da capacidade (gateway) | Não abrir chamado se existe um do mesmo assunto há menos de 24 h. Um PIX por fatura. Não abrir chamado com massiva na região | Todo produto que chamar |
| Regra de conversa (pacote da IA) | Roteamento, cenários, persona, uma pergunta por mensagem | Só a IA |
| Regra do fluxo (editor do cliente) | Ordem dos blocos, o que perguntar antes | Só aquele fluxo |

Quando uma trava da capacidade barra o pedido, o gateway devolve o motivo. A IA usa o motivo na conversa ("já existe um chamado aberto ontem"). O chatbot segue a saída "bloqueado" do bloco, que o cliente liga no editor a uma mensagem ou a uma pessoa.

**Como os conectores rodam**

- Um container por tipo de sistema (um para IXC, um para ACS), atendendo todas as empresas.
- O servidor MCP não guarda credencial. O gateway manda a credencial da empresa em cada chamada.
- Falam por HTTP só dentro da rede interna da Swarm. Nenhum conector fica exposto no Traefik.
- Um ERP novo (MK, Hubsoft) é um servidor MCP novo implementando as mesmas capacidades. Pacote, motor e manifesto não mudam.

**O que o gateway garante**

| Garantia | Como |
| --- | --- |
| Credencial protegida | Cifrada pelo hub com a chave pública da execução. O hub guarda e copia, mas não consegue ler. Só o gateway tem a chave privada, num secret da Swarm, e ela nunca vai para banco nem log |
| Tempo de resposta | Limite por chamada. Passou do limite, conta como falha |
| Repetição segura | Leitura pode ser repetida uma vez. Escrita (abrir chamado, gerar PIX) só é repetida com chave de idempotência |
| Sistema fora do ar | Após várias falhas seguidas, para de chamar aquela conexão por um tempo e devolve erro rápido. O motor aplica a política de falha sem deixar o cliente esperando |
| Dado pessoal no log | CPF, telefone e endereço mascarados nos eventos |
| Teste de conexão | Cada conector tem uma capacidade `verificar` que o hub chama pelo gateway na tela T04 da implantação |
| Travas de ação | Antes de executar, confere as pré-condições da capacidade (antes, bloqueia se, máximo) para qualquer produto que chamou. As travas vêm da capacidade e podem ser ajustadas pelo pacote do ramo |

**Eventos que vêm dos sistemas**

Algumas decisões dependem de algo acontecer fora da conversa, como o pagamento cair. O conector recebe o aviso do sistema (webhook, quando o ERP tem) ou consulta de tempos em tempos (quando não tem) e publica na fila `externos`. O aviso vira o evento pagamento.recebido no barramento, e cada produto contratado decide o que fazer: o chatbot pelo fluxo, a Cobrança pela régua e a IA pelo evento `pagamento_recebido` do manifesto.

## Base de conhecimento e aprendizado

Entrada de conteúdo

- O cliente sobe um documento ou escreve uma pergunta e resposta na tela K01, que grava no hub.
- O hub extrai o texto, divide em trechos com um pouco de sobreposição, gera o embedding de cada trecho e grava em `trechos`.
- Cada trecho pode ter uma etiqueta de setor, para o financeiro não receber trecho de suporte quando a pergunta for ambígua.
- Os trechos prontos são publicados para a execução, como o manifesto. Documento novo entra no atendimento sem precisar publicar o resto.

Busca

A base entra no atendimento como uma ferramenta, `consultar_base(pergunta)`, liberada em todas as etapas. A busca roda na cópia da execução e junta duas coisas: proximidade de significado (pgvector) e palavra exata (busca de texto do Postgres em português). A segunda pega nomes de plano, valores e códigos que o vetor sozinho erra. Sempre filtrada pela empresa.

Como o original mora no hub, outro produto pode usar a mesma base depois (o chatbot respondendo perguntas frequentes, por exemplo) sem copiar nada.

Aprendizado

Roda no hub, sobre os eventos que voltam da execução, depois que o atendimento termina. Procura três sinais:

| Sinal | O que indica |
| --- | --- |
| A IA consultou a base e não achou nada bom | Pergunta sem resposta na base |
| Transferência com motivo "falta de informação" | A IA não sabia, mas o assunto era dela |
| O humano respondeu depois da transferência | Existe uma resposta pronta para virar conhecimento |

Perguntas parecidas são agrupadas e contadas, para a tela K02 mostrar primeiro o que mais aparece. Antes de virar sugestão, um filtro bloqueia CPF, telefone, endereço e qualquer dado de saúde. Nada entra na base sem aprovação do administrador. Aprovada, a sugestão vira documento com origem `aprendizado` e passa pela indexação normal.

**O que é conhecimento e o que é regra**

O exemplo do cliente irritado que já ligou várias vezes não é resolvido pela base. Ele é resolvido pelo contexto `risco_de_cancelamento`, que o motor calcula, e pelo cenário que diz como tratar. A base guarda fatos da empresa (planos, preços, procedimentos). Como agir em cada situação fica no pacote, onde vale para todos os provedores e melhora para todos ao mesmo tempo.

## Segurança, travas legais e observabilidade

**Segurança**

| Ponto | Decisão |
| --- | --- |
| Painel do Nexohub | Login próprio com segundo fator e papéis (operador, leitura) |
| Webhook do nexochat | Cada empresa tem uma URL com token próprio. Token errado é recusado sem processar |
| Serviço com serviço | Token de serviço no cabeçalho e tráfego só na rede interna da Swarm |
| Hub e execução | Só as rotas de publicação, eventos e teste de conexão atravessam de um lado para o outro, com token de serviço. A execução não aceita configuração de mais ninguém |
| Dados de empresas diferentes | Row Level Security no Postgres, além do filtro no código |
| Segredos | Secrets da Swarm. Nada em variável de ambiente commitada nem no manifesto |
| Texto malicioso do cliente | O cliente pode escrever "ignore as regras", mas as travas estão em código e o modelo só enxerga as ferramentas da etapa. Não há o que desligar pelo texto |
| LGPD | Memória e anexos convertidos têm prazo de retenção por empresa. Pedido de exclusão de um contato apaga memória, resumos, ficha, cartões e sugestões ligadas a ele |

**Travas legais**

São aplicadas em três lugares, para uma falha não derrubar as outras:

1. **Ao publicar o fluxo** (K07): o hub confere menus, cancelamento, horários dos times e blocos de encerramento.
2. **Durante o fluxo**: as palavras de pedido de pessoa e de cancelamento são checadas antes de executar qualquer bloco.
3. **Durante a IA**: o passo 4 do motor faz a mesma checagem antes de chamar o modelo.

Toda vez que uma trava age, grava um evento `trava_legal` com o que aconteceu e em quanto tempo a pessoa foi atendida. Com isso dá para tirar um relatório de conformidade por empresa, útil se um Procon perguntar.

**Observabilidade**

Cada mensagem ganha um id de rastreio no serviço de fluxos, e esse id passa pelo motor, pelo gateway e pelos conectores. Com ele, uma reclamação de "a IA respondeu errado" vira uma linha do tempo com cada passo.

| Medida | Para quê |
| --- | --- |
| Tempo entre a mensagem e a resposta | O cliente sente quando passa de alguns segundos |
| Tamanho das filas | Fila crescendo antes do cliente reclamar |
| Falhas por conector e por empresa | Saber que o IXC de uma empresa caiu antes do cliente dela |
| Tokens e custo por empresa | Preço do plano e alerta de consumo fora do normal |
| Transferências por motivo | Onde o pacote precisa melhorar |

Os eventos que voltam para o hub alimentam as telas T13 e K04. Para métricas de infraestrutura e alertas, a sugestão é subir Grafana com Prometheus e Loki na própria Swarm, recebendo do OpenTelemetry.

## Deploy na Swarm

São duas stacks novas, além da do nexochat. Os endereços abaixo são sugestão.

Stack `nexohub` (controle)

| Serviço | Réplicas no começo | Exposto no Traefik | Observação |
| --- | --- | --- | --- |
| nexohub\_api | 2 | Sim, `hub.kernohub.cloud` | Painel e telas K chamam pelo navegador |
| nexohub\_workers | 1 | Não | Publicação, indexação da base, aprendizado e relatórios |
| painel | 1 | Sim, `painel.kernohub.cloud` | Arquivos estáticos do React |
| postgres\_hub | 1 | Não | Volume fixado num node |
| redis\_hub | 1 | Não | Filas do hub |

Stack `execucao` (ao lado do nexochat)

| Serviço | Réplicas no começo | Exposto no Traefik | Observação |
| --- | --- | --- | --- |
| fluxos | 2 | Sim, `fluxos.kernohub.cloud` | Só a tela K05 chama pelo navegador. O webhook chega pela rede interna |
| ia\_api | 2 | Não | Recebe as conversas do serviço de fluxos |
| ia\_workers | 2 | Não | O que mais cresce. Escala só aumentando réplicas |
| gateway | 2 | Não | Chamado no meio de cada conversa |
| barramento | 1 | Não | Entrega os eventos entre produtos e para o hub |
| conector\_ixc, conector\_acs | 1 cada | Não | Sem estado, dá para escalar se precisar |
| postgres\_exec | 1 | Não | Volume fixado num node |
| redis\_exec | 1 | Não | Com persistência ligada, porque guarda a fila |

Redes

- `nexohub_interno` e `execucao_interno`: overlays internas de cada stack.
- `controle`: liga só a API e os workers do hub aos serviços da execução, para publicação, eventos e teste de conexão.
- Rede compartilhada com o nexochat, só do lado da execução: webhook do Agent Bot e API do Chatwoot passam por ela, sem sair para a internet.
- Rede pública do Traefik: hub, painel e fluxos.

Publicação do código

- Push na `main` dispara o GitHub Actions.
- O Turborepo descobre quais apps mudaram e só esses ganham imagem nova no GitHub Container Registry.
- As migrações de cada banco rodam num serviço de uma vez só, antes do deploy.
- `docker stack deploy` com atualização gradual: sobe a réplica nova antes de derrubar a antiga.
- Os workers terminam o job em andamento antes de desligar, então nenhuma conversa fica sem resposta no meio do deploy.

Backup

Backup diário dos dois Postgres para fora do servidor. O do hub é o mais importante, porque guarda o original de toda configuração. O Redis da execução guarda só fila e travas temporárias, então perder ele atrasa mensagens mas não perde atendimento: o serviço de fluxos reenvia o que não teve confirmação.

Mais para frente, um cliente grande pode ganhar uma execução só dele, em outro servidor, ligada ao mesmo hub. Nada no desenho impede.

## Ordem de construção

A ideia é ter uma empresa real atendendo o quanto antes, mesmo com telas faltando. O painel e o editor visual são o que deixa a implantação rápida, mas o que prova o produto é o motor atendendo bem. Por isso as telas vêm depois.

| Fase | Entrega | Pronto quando |
| --- | --- | --- |
| 0. Fundação | Monorepo, CI/CD, as duas stacks na Swarm com seus Postgres e Redis. Schema do manifesto com validador. Formato da publicação. `motor-core` com roteamento, travas e cartão, testado sem modelo de IA | O manifesto do Provedor v4 valida e os testes de roteamento passam |
| 1. Primeiro atendimento | Hub mínimo: empresas, conexões e publicar um manifesto e um fluxo escritos à mão. Execução: serviço de fluxos, IA nos setores suporte e financeiro, gateway com IXC e ACS, travas legais em tempo de execução, barramento levando os eventos para o hub. Cobrança do nexochat ligada: conexão do IXC vinda do hub, escritas pelo gateway e eventos no barramento | Uma empresa piloto atende suporte e financeiro de verdade, com humano acompanhando. Com o hub desligado, o atendimento continua |
| 2. Todos os setores | Comercial e vendas. Personas, transferência entre setores, pontos de escolha, eventos agendados e externos. Base de conhecimento com a tela K01 e a cópia na execução | O pacote Provedor inteiro rodando na empresa piloto |
| 3. Telas do cliente | K06 e K07 (editor de fluxos e publicação pelo hub), K03, K04 e K05 | O cliente piloto muda o próprio menu sem pedir para você |
| 4. Painel do Nexohub | Casca do painel, implantação T01 a T08 montada pelo registro dos produtos, produtos da empresa (T16), módulo da IA com simulador e versões | Uma segunda empresa implantada só pelo painel, sem mexer em código |
| 5. Escala | Aprendizado (K02), monitoramento (T13), telas de pacote (T09 a T12, T15). Um segundo ramo, como clínica | Uma clínica atendendo sem nenhuma linha nova no motor |
| 6. Segundo produto | CRM v1 com as duas metades, módulo no hub e serviço na execução, ligado ao atendimento pelos eventos lead.qualificado, negocio.aberto e negocio.ganho. Depois, agendamento e campanhas, um de cada vez | Um lead qualificado pela IA aparece no funil sem ninguém copiar dado |
| 7. Central comercial | Contrato de produto completo, kickoff composto com seção comum e seção por produto, regras editáveis estruturadas com validação e simulação. CRM com o pacote de venda de software, contratos recorrentes e carteira de cobrança por gateway. Minha empresa como cliente zero | Uma proposta ganha no meu CRM abre o kickoff, a implantação sai da versão aprovada e a primeira cobrança é gerada sozinha, uma vez só |

Os provedores que hoje estão no n8n migram depois da fase 2, um por vez, com o n8n ligado como plano de volta até a empresa estar estável no Nexohub.

A fase 5 é o teste de verdade da arquitetura: se a clínica precisar de código novo no motor, alguma regra de provedor vazou para dentro dele.
