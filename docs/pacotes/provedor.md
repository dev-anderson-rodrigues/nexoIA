# Pacote Provedor de internet

As regras dos 9 prompts do Uplink no n8n, separadas pelo lugar onde vão morar no Nexohub. O objetivo é tirar do prompt tudo que o motor pode aplicar em código e deixar no prompt só o jeito de conversar. O manifesto está na versão 4, e as tabelas abaixo já mostram as regras como ficaram depois das decisões.

## As caixas

Toda regra cai em uma de oito caixas. As cinco primeiras são aplicadas pelo motor em código; só o cenário continua sendo texto para o modelo.

| Caixa | O que guarda | Quem aplica | Exemplo do Uplink |
| --- | --- | --- | --- |
| Roteamento | Para qual etapa ou equipe a conversa vai | Motor | Contrato bloqueado vai para o financeiro |
| Trava | Pré-condição ou limite de uma ferramenta | Motor | Só abre chamado depois de consultar os chamados |
| Política | Regra geral da etapa ou do pacote | Motor | Fora do horário, o financeiro registra retorno e não transfere |
| Transferência | Quem pode passar para quem, limite, cartão de passagem | Motor | Nunca transferir sem o motivo confirmado |
| Ponto de escolha | Opção que cada empresa decide | Motor, com a escolha da empresa | Lead vai para o CRM, para humano ou os dois |
| Persona | Nome, tom e apresentação de cada setor | Motor monta, modelo usa | Apresentar-se uma vez, com nome e empresa |
| Cenário | Como conduzir um assunto | Modelo (prompt) | Sem conexão: verificar sinal, reiniciar, cabos, repetidor |
| Conector | Conhecimento técnico de um sistema | Conector | Sinal de -25 dBm ou pior é fora do padrão |

Há ainda dois destinos que não são caixas do pacote: **configuração da empresa** (IDs de time, horários, nome da empresa) e **base de conhecimento** (preços, prazos, endereços). Os dois são dados de cada empresa e saem do texto do prompt.

## Regras de todas as etapas

Estas regras aparecem repetidas em quase todos os prompts, às vezes com palavras diferentes. No Nexohub viram regras do pacote inteiro, escritas uma vez só.

| Regra | Caixa | Onde aparecia |
| --- | --- | --- |
| Cumprimentar conforme o horário e se apresentar uma vez, com nome e empresa | Persona | Todos |
| Nunca repetir a apresentação na mesma conversa | Persona | Todos |
| Uma pergunta por mensagem | Política (checada na saída) | Todos |
| No máximo 150 caracteres por mensagem (provisório, fechar com a medição de tokens) | Política (checada na saída) | Suporte, comercial, vendas, C (o B2 usa 80) |
| Pode dizer "especialista", "atendente" ou "pessoa". "Atendente humano" saiu das palavras proibidas por causa do decreto do SAC | Política (palavras proibidas) | Todos (vendas usa "consultor") |
| Pedido explícito de humano, irritação ou insistência de 2 vezes vai para humano | Roteamento global | Todos |
| Mensagem de robô vai para o time "possível spam" | Roteamento global | Triagem, financeiro, vendas |
| Cliente indica um lead vai para humano | Roteamento global | Triagem, financeiro |
| Falha de ferramenta: avisa que vai chamar alguém da equipe e transfere, sem citar erro do sistema | Política de falha | Todos |
| Nunca anunciar a transferência sem chamar a ferramenta na mesma resposta | Transferência | Todos |
| Depois de transferir, não perguntar "mais alguma coisa" nem finalizar | Transferência | Todos |
| Rota padrão é agente virtual; humano é exceção | Transferência | Triagem, financeiro |
| Finalizar só quando resolveu sem transferir, depois de perguntar se precisa de mais algo, com despedida pelo horário | Política de encerramento | Todos |
| Informar o protocolo ao finalizar | Política de encerramento (o motor anexa) | Suporte, financeiro |
| Arquivo corrompido: pedir para reenviar | Política de entrada | Triagem |
| Nunca inventar valor, prazo ou condição; consultar a base antes de dizer que não sabe | Cenário + base de conhecimento | Todos |
| Toda resposta termina com uma pergunta ou uma ação | Cenário | Financeiro, C |
| Nunca pedir para o cliente mandar áudio | Cenário | Triagem |

"Checada na saída" quer dizer que o motor confere a resposta antes de enviar e pede para o modelo refazer se passar do limite. É a única forma de garantir regra de estilo, que hoje depende só de o modelo obedecer.

## Triagem

**Módulo opcional.** A triagem agora é do fluxo que o cliente monta no nexochat. Esta etapa só roda se ele colocar o bloco "IA na triagem". Sem ela, a conversa chega no setor com o que o fluxo coletou, e a identificação de cliente e contrato desta seção vira a entrada do setor, sem perguntar de novo o que já veio.

No Uplink a triagem são quatro agentes: o classificador (cliente ou lead), o A (número sem cadastro), o B2 (número com cadastros) e o C (cliente já identificado). No Nexohub viram uma etapa só, "triagem", com três cenários que o motor escolhe pelo contexto: quantos cadastros o número tem e se o titular já foi confirmado.

| Regra | Caixa | Origem |
| --- | --- | --- |
| Classificar o contato como cliente, lead ou não definido | Roteamento (classificador) | Classificador |
| Frases que indicam cliente ("tô sem internet", "minha fatura") e lead ("quero contratar") | Cenário | Classificador |
| Ambíguo: uma pergunta só, "já é cliente ou está pensando em contratar?" | Cenário | Classificador |
| Lead vai para vendas | Roteamento | Distribuição (rota 66) |
| Número sem cadastro: pedir CPF ou CNPJ de forma contextualizada ao motivo | Cenário | A |
| Buscar o cadastro pelo CPF ou CNPJ | Conector (IXC: buscar\_cliente) | A, B2 |
| Não achou o cadastro: no máximo 2 tentativas, depois humano | Trava (limite) + transferência | A, B2 |
| Vários cadastros: identificar pelo nome ou endereço, sem listar como menu | Cenário | A, B2 |
| Número com cadastro: confirmar o titular pelo nome antes de seguir | Trava (titular confirmado) | B2 |
| Nome não bate com nenhum cadastro: pedir CPF ou CNPJ | Cenário | B2 |
| Funil de contrato: endereço, depois fatura ou plano; se não souber, usa qualquer contrato do endereço | Cenário | B2, C |
| Só confirmar endereço se houver mais de um contrato | Cenário | C |
| Nunca transferir sem o contrato selecionado | Trava (transferir exige contrato) | Descrição da ferramenta transferir\_especialista |
| Status complementar "Bloqueado" vale mais que o status da internet: vai para o financeiro | Roteamento | B2, C |
| Cliente sem internet com contrato bloqueado nunca vai para o suporte | Roteamento (mesma regra acima) | B2, C |
| Contrato inativo ou cancelado vai para o comercial | Roteamento | C |
| Contrato aguardando assinatura: mencionar na abertura | Cenário (com dado do contexto) | B2 |
| Nunca dizer "bloqueado"; falar em "pendência em aberto" | Política (palavras proibidas) | B2, C |
| Comprovante de pagamento: não questionar, encaminhar ao financeiro | Roteamento | B2 |
| Mandar o resumo para o próximo agente não perguntar de novo | Transferência (cartão de passagem) | B2 |
| Mensagem de transferência com no máximo uma frase curta | Transferência | C |
| Dúvida resolvida pela base de conhecimento: finalizar sem transferir | Política de encerramento | A, C |
| Responder só uma string no campo output | Some (o motor controla o formato) | A |

## Suporte técnico

É o prompt maior (cerca de 21 mil caracteres) e o que mais ganha com a separação: a pré-abertura de chamado, a decisão por sinal e a regra da massiva deixam de depender do modelo lembrar.

| Regra | Caixa | Origem |
| --- | --- | --- |
| Sinal de -16 a -24 dBm é normal; -25 ou pior, LOS ou vazio é fora do padrão | Conector (ACS/IXC devolve sinal\_status) | Decisão por sinal |
| Massiva ativa na região do cliente: informar a mensagem da massiva | Roteamento (contexto) + cenário | Cenário E |
| Confirmar que a região do cliente está na mensagem da massiva antes de ligar uma coisa à outra | Cenário | Verificação inicial |
| Durante massiva na região, nunca abrir chamado | Trava (abrir\_chamado) | Cenário E |
| Nunca citar massiva de outra região | Cenário | Cenário E |
| Antes de abrir chamado, sempre consultar os chamados | Trava (abrir\_chamado exige buscar\_chamados) | Pré-abertura |
| Chamado do mesmo assunto aberto há menos de 24 h: não abrir outro, informar o protocolo | Trava (sobre o resultado de buscar\_chamados) | Pré-abertura |
| Chamado com visita: confirmar um responsável maior de 18 anos no local | Trava (exige confirmação quando tipo = visita) | Pré-abertura |
| Nunca abrir chamado só porque o cliente pediu | Cenário | Quando abrir chamado |
| Sem conexão: ver o sinal logo; fora do padrão, parar as tratativas e ir para a pré-abertura | Cenário (com dado do conector) | Cenário A |
| Lentidão e oscilação: fazer todas as tratativas antes de olhar o sinal | Cenário | Cenários B e C |
| Vários equipamentos: comparar o sinal de todos antes de perguntar ao cliente | Cenário | Cenário A |
| Reiniciar remotamente; se não der, pedir ao cliente | Conector (ACS: reiniciar\_equipamento) + cenário | Cenários A, B, C |
| Trocar senha, nome ou canal do Wi-Fi e ver aparelhos conectados | Conector (ACS) | Cenários F, L, N |
| Esqueceu a senha do Wi-Fi: não informar a atual, oferecer trocar (cenário Wi-Fi) | Roteamento | Cenário M |
| Nunca inventar leitura técnica de foto | Cenário | Cenário A |
| Equipamento de terceiro: não configuramos; insatisfeito vai para especialista | Cenário + roteamento | Cenário A |
| Roteador queimado ou apagado com energia: chamado com prioridade alta | Cenário (parâmetro da ferramenta) | Cenários J e K |
| Poste ou cabo com incidente e sem energia no local: aguardar a energia antes de abrir chamado | Cenário | Dano físico |
| IPTV fora do padrão Anatel: avisar que compromete o serviço | Cenário | Cenário H |
| Configuração de SVA ou de aplicativo: transferir dentro do horário, abrir chamado fora | Política (horário do setor) | Cenários G e I |
| Antes das 19:30, "vamos tentar atender ainda hoje"; depois, "até amanhã" | Política (horário de corte) + configuração da empresa | Cenário A |
| Prazo de atendimento: sempre da base | Base de conhecimento | Base de conhecimento |
| Nunca orientar sobre parte elétrica; prometer agendamento só se a empresa ligar a janela de visita | Política (proibições) | Regras extras |
| Sinal ok e problema sem solução, ou fora do escopo: transferir | Roteamento | Transferência para especialista |
| SVA, informação: "buscar na internet" | Base de conhecimento (cenário Serviços adicionais) | Cenário I |

## Financeiro

O workflow tem dois agentes, financeiro e financeiro2, com regras parecidas mas não iguais. As diferenças entre eles são justamente as que viram pontos de escolha.

| Regra | Caixa | Origem |
| --- | --- | --- |
| Horário do financeiro: seg a sáb, 08:00 às 17:00 | Configuração da empresa | Financeiro 1 e 2 |
| Fora do horário humano: explica, pergunta o melhor horário e registra retorno. No horário que o decreto exige, pedido de pessoa vai para a fila | Política (fora do horário) | Financeiro 1 e 2 |
| Exceções que vão para humano a qualquer hora: falha ao gerar PIX ou PDF, contestação do desbloqueio | Política de falha + roteamento | Central de decisões |
| O assunto já vem da triagem: nunca perguntar o motivo | Transferência (cartão de passagem) | Objetivo |
| Mandar a recepção antes de qualquer ferramenta | Persona | Recepção |
| "Você já é o financeiro": nunca dizer que vai encaminhar ao financeiro | Persona | Comportamento |
| Gerar PIX ou PDF só depois de buscar as faturas e com a fatura identificada | Trava (gerar\_pix e gerar\_pdf exigem buscar\_faturas) | Cenário 1 |
| Cada fatura é enviada uma vez por atendimento, salvo pedido explícito | Trava (máximo 1 por fatura) | Cenário 1 |
| Priorizar a fatura mais vencida; lista de faturas só se a triagem não indicou qual | Cenário | Cenário 1 |
| Agradecimento ou despedida nunca dispara um novo envio | Cenário | Encerramento |
| Desbloqueio de confiança: 1 vez a cada 30 dias, sem exigir comprovante | Conector (o ERP decide se pode) + base | Cenário 2 |
| Compensação: boleto em até 48 h úteis, PIX na hora | Base de conhecimento | Cenário 2 |
| Comprovante: o recebedor tem que ser a empresa; qualquer inconsistência vai para humano, sem acusar o cliente | Cenário + roteamento (razão social vem da configuração) | Cenário 3 |
| Renegociação, desconto, vencimento, promessa e cancelamento por inadimplência: registrar para análise, sem dizer "não posso" | Ponto de escolha (registrar ou transferir) | Financeiro 1 e ações bloqueadas do 2 |
| Promessa de pagamento feita pelo próprio agente | Ponto de escolha (existe o workflow "Promessa de pagamento") | n8n |
| Cartão: nunca pedir número ou senha; envia o link de pagamento se a empresa tiver, senão vai para humano | Política (proibição) + configuração (formas de pagamento) | Cenário 5 |
| Pagou e segue bloqueado: PIX pede comprovante e segue o cenário Comprovante (humano só se não bater); boleto informa o prazo e oferece desbloqueio | Cenário | Cenário 6 |
| Contestação de fatura: dentro do horário vai para humano, fora registra retorno | Roteamento + política | Cenário 7 |
| Abrir chamado no máximo 1 vez por atendimento | Trava | Financeiro 1 e 2 |
| Registrar uma OS em todo atendimento financeiro, antes de finalizar ou transferir | Ponto de escolha (só o financeiro2 faz) | Financeiro 2 |
| Dado essencial não informado depois de 2 tentativas: humano | Trava (limite) + transferência | Financeiro 1 e 2 |
| Nunca calcular juros ou multa; usar só o valor da ferramenta | Cenário | Financeiro 1 e 2 |
| Sem parênteses nem dois-pontos nas respostas | Política (checada na saída) | Financeiro 1 |
| Só português e só assuntos financeiros | Política (escopo) | Financeiro 2 |

## Comercial

O comercial resolve pouco sozinho: a maioria dos assuntos termina em chamado ou em humano. Por isso as regras dele são quase todas travas e roteamento.

| Regra | Caixa | Origem |
| --- | --- | --- |
| Logo depois da apresentação, consultar os chamados do cliente | Trava (primeira ação da etapa) | Passo 2 |
| Chamado do mesmo assunto dentro do prazo: informar e pedir para aguardar; prazo vencido: oferecer especialista | Cenário | Passo 2 |
| Chamado de outro assunto: ignorar, nunca bloquear o atendimento por ele | Cenário | Passo 2 |
| Upgrade e downgrade: perguntas de uso, depois humano; o agente não altera o plano | Roteamento | Upgrade e downgrade |
| Nunca permitir upgrade ou downgrade com contrato bloqueado | Roteamento (vai para o financeiro) | Regras finais |
| Segundo ponto: endereço, condições da base, confirmação, depois humano | Cenário + roteamento | Segundo ponto |
| Mudança de cômodo e de endereço: abrir chamado só com todos os dados e confirmação explícita | Trava (abrir\_chamado exige confirmação) | Mudança de cômodo e de endereço |
| Mudança de endereço só com endereço completo (rua, número, bairro, cidade, CEP) | Trava (campos obrigatórios) | Mudança de endereço |
| Taxa de mudança de endereço: R$ 50,00, paga ao técnico | Base de conhecimento (hoje está fixo no prompt) | Mudança de endereço |
| Troca de titularidade: coletar os dois contatos e abrir chamado | Cenário | Troca de titularidade |
| Cancelamento: pergunta o motivo e faz no máximo uma oferta; confirmou, registra na hora (decreto do SAC) | Cenário + roteamento | Cancelamento |
| Falar de fidelidade só se a empresa ligar o aviso (ponto de escolha) | Política (proibição) | Regras finais |
| Nunca informar valores sem consultar a base | Cenário + base de conhecimento | Regras finais |
| Nunca aceitar arquivo .vcf; pedir o número digitado | Política de entrada | Regras finais |
| Nunca dizer o nome do setor de destino ao transferir | Transferência | Regras finais |
| Times 57, 58 e 59 (financeiro, suporte, comercial) | Configuração da empresa (hoje está no prompt) | Transferência |
| Fora do horário: informar o horário e transferir para a fila | Política (fora do horário) | Transferência |

## Vendas

Vendas é o melhor exemplo de ponto de escolha: hoje ele só qualifica e transfere, mas é aqui que um provedor com CRM vai querer registrar o lead.

| Regra | Caixa | Origem |
| --- | --- | --- |
| Não fecha venda: qualifica e transfere para um consultor | Roteamento | Objetivo |
| Ao qualificar o lead: transferir para humano (hoje), registrar no CRM ou os dois | Ponto de escolha (registrar no CRM exige criar\_lead) | Novo |
| Ordem da coleta: nome, CEP, número, cômodos, quantas pessoas usam | Cenário | Coleta de dados |
| Validar o endereço pelo CEP e confirmar com o lead | Conector (buscar\_endereco) + cenário | 2.2 |
| Perguntar o melhor horário só se estiver fora do expediente comercial | Política (horário) | 2.5 |
| Valores só se a empresa permitir (ponto de escolha); se não, na segunda vez que pedir, transferir | Cenário + trava (limite de 2) | Diretrizes |
| Lead hesitante: tentar reengajar uma vez antes de transferir | Cenário | Encerramento |
| Nunca encerrar sem transferir; finalizar só como exceção | Política de encerramento (específica da etapa) | Encerramento |
| Lead diz que já é cliente: humano, com contexto | Roteamento | Tabela de decisão |
| Endereço com cobertura a confirmar: humano | Roteamento | Tabela de decisão |
| Contexto da transferência com nome, CEP, número, endereço, cômodos, usuários, horário | Transferência (cartão de passagem com campos fixos) | Transferência final |
| Dizer "consultor" para quem fecha a venda; oferecer uma pessoa é sempre permitido (decreto) | Persona | Diretrizes |
| Sem diminutivos ("momentinho"); exclamação com moderação | Persona (tom) | Diretrizes |
| Despedida com emoji só quando a atendente é do gênero feminino | Persona | Transferência final |
| Cobertura e horário comercial: consultar a base | Base de conhecimento | Ferramentas |

## Mapa de decisões por agente

Cada agente toma um conjunto de decisões dentro da sua responsabilidade. As tabelas abaixo listam todas: as que já existem nos prompts e as que eu sugiro acrescentar, marcadas como **Nova**. As novas são as que viram diferencial de produto, porque resolvem coisas que hoje o cliente final repete ou que um atendente humano faria por experiência.

Colunas: **Decisão** (a pergunta que o agente responde), **Com base em** (o dado que decide), **Caminhos** (os desfechos possíveis) e **Situação** (Existe ou Nova). As novas que dependem de uma capacidade que nem todo provedor tem entram no pacote como ponto de escolha.

### Triagem

Responsabilidade: descobrir quem é, qual contrato e para onde vai, sem fazer o cliente repetir nada.

| Decisão | Com base em | Caminhos | Situação |
| --- | --- | --- | --- |
| É cliente, lead ou não sei? | Texto da mensagem | Segue triagem, vendas ou uma pergunta | Existe |
| É mensagem de robô? | Texto e padrão de envio | Time possível spam | Existe |
| Qual cadastro? | Cadastros do número, nome ou CPF/CNPJ informado | Um cadastro, vários, nenhum (2 tentativas e humano) | Existe |
| O titular está confirmado? | Nome informado x cadastro | Segue ou pede CPF/CNPJ | Existe |
| Qual contrato? | Endereço, plano, assunto | Um contrato, todos do endereço ou qualquer um do endereço | Existe |
| Para qual setor? | Status complementar, status do contrato, assunto | Financeiro, suporte, comercial, vendas | Existe |
| Virtual ou humano? | Pedido do cliente, irritação, falha | Agente do setor ou equipe humana | Existe |
| Resolve aqui? | Pergunta institucional respondida pela base | Finaliza sem transferir | Existe |
| O cliente já falou disso há pouco? | Atendimento do mesmo assunto nas últimas 48 h | Pula a triagem e volta ao setor (ou humano) anterior, com o cartão daquele atendimento | Nova |
| Tem visita ou chamado em andamento? | Chamados abertos e agenda do técnico | Abre já contando: "vi que tem uma visita amanhã de manhã, é sobre isso?" | Nova |
| Está em área com massiva? | Massiva na região do endereço do cadastro | Avisa a massiva logo na abertura, antes de qualquer pergunta | Nova |
| É cliente em risco de cancelar? | 3 ou mais contatos em 7 dias, chamados repetidos, pedido de cancelamento anterior | Prioridade alta e, se a empresa quiser, direto para humano de retenção | Nova (ponto de escolha) |
| É cliente empresarial? | CNPJ ou plano corporativo | Fila corporativa ou SLA próprio | Nova (ponto de escolha) |
| O setor de destino está aberto? | Horário do setor e feriados | Avisa antes de transferir e diz o que dá para fazer agora | Nova |

O diferencial principal aqui é a triagem "lembrar": quem volta no mesmo dia, quem tem visita marcada e quem está numa massiva não precisa explicar de novo.

### Suporte técnico

Responsabilidade: resolver remotamente o que der e, quando não der, abrir o chamado certo uma vez só.

| Decisão | Com base em | Caminhos | Situação |
| --- | --- | --- | --- |
| Qual é o problema? | Relato do cliente | Um dos cenários: sem conexão, lento, oscilação, equipamento, Wi-Fi, IPTV, SVA, dano físico | Existe |
| É massiva? | Massiva ativa e região do cliente | Informa a massiva e não abre chamado | Existe |
| Qual equipamento? | Equipamentos do contrato e sinal de cada um | Usa o único, o que está com falha ou pergunta | Existe |
| O sinal está bom? | Sinal em dBm | Segue as tratativas ou vai para a pré-abertura | Existe |
| Reinicia remoto ou pede ao cliente? | Resposta do ACS | Reinicia ou orienta | Existe |
| Abre chamado? | Chamado do mesmo assunto, prazo de 24 h, sinal, tratativas feitas | Abre, informa o existente ou continua | Existe |
| Tem responsável para a visita? | Resposta do cliente | Abre ou orienta que precisa de alguém maior de 18 | Existe |
| Qual prioridade? | Tipo do problema | Normal ou alta (queimado, apagado) | Existe |
| Transfere? | Insatisfação, sinal ok sem solução, fora do escopo | Especialista ou setor certo | Existe |
| O reinício resolveu de verdade? | Status e sinal consultados de novo depois do reinício | Confirma com o cliente com o dado na mão ("voltou online aqui, aí também?") | Nova |
| É reincidência? | 3 ou mais chamados técnicos em 30 dias | Pula o checklist básico, abre com prioridade alta e marca para o N2 | Nova |
| A lentidão é do Wi-Fi ou da conexão? | Aparelhos conectados por banda (2,4 ou 5 GHz) e quantidade, pelo ACS | Sugere a rede 5 GHz, troca o canal ou segue para sinal | Nova |
| O teste de velocidade bate com o plano? | Print do teste lido pela imagem x velocidade contratada | Normal, orientação de Wi-Fi ou chamado | Nova |
| Precisa de retorno depois? | Problema resolvido remotamente | Mensagem 2 horas depois perguntando se voltou a cair; se sim, reabre com o histórico | Nova (ponto de escolha) |
| Oferece janela de visita? | Agenda de técnicos no ERP | Cliente escolhe manhã ou tarde | Nova (ponto de escolha, exige agenda de técnicos) |
| Cliente tem SLA contratado? | Tipo de plano | Prazo diferente e prioridade | Nova |

O diferencial aqui é o agente usar o que os equipamentos dizem antes de perguntar ao cliente, e não repetir o mesmo checklist para quem já teve três visitas no mês.

### Financeiro

Responsabilidade: fazer o cliente pagar e voltar a navegar o mais rápido possível, e registrar o que não está na sua alçada.

| Decisão | Com base em | Caminhos | Situação |
| --- | --- | --- | --- |
| Qual o assunto? | Cartão de passagem da triagem | Um dos 7 cenários | Existe |
| Está no horário? | Horário do financeiro e feriados | Atende ou registra retorno | Existe |
| Qual fatura? | Faturas em aberto, indicação da triagem | A indicada, a mais vencida ou envia a lista | Existe |
| PIX ou PDF? | Pedido do cliente | Gera um ou outro | Existe |
| Essa fatura já foi enviada? | Histórico do atendimento | Não reenvia, a não ser que peça | Existe |
| Pode fazer desbloqueio de confiança? | Retorno do ERP (regra dos 30 dias) | Desbloqueia ou explica o motivo | Existe |
| O comprovante é válido? | Recebedor, valor, data | Registra ou vai para humano | Existe |
| Está na alçada? | Tipo de pedido (renegociação, desconto, vencimento) | Registra para análise ou transfere | Existe |
| Vai para humano? | Falha de ferramenta, contestação, cartão, irritação | Humano ou registro, conforme o horário | Existe |
| Qual forma de pagamento sugerir? | Contrato bloqueado e prazo de compensação | Oferece PIX primeiro quando está bloqueado, porque libera na hora | Nova |
| O pagamento já caiu? | Aviso de pagamento do ERP ou do banco | Avisa o cliente que liberou, sem ele precisar perguntar | Nova (exige aviso de pagamento) |
| O comprovante bate com a fatura? | Leitura da imagem: valor, data, recebedor, ID da transação | Baixa ou registra sozinho quando bate tudo; humano só quando não bate | Nova |
| Tem mais de uma fatura vencida? | Faturas em aberto | Oferece um PIX único com todas | Nova (exige a capacidade no ERP) |
| A fatura está diferente do plano? | Valor da fatura x valor do plano | Explica a diferença (proporcional, adicional) antes de o cliente contestar | Nova |
| Pode fazer promessa de pagamento? | Histórico do cliente e regra da empresa | O agente registra a promessa com data ou manda para análise | Nova (ponto de escolha) |
| É bom pagador? | Histórico de pagamentos | Desbloqueio fora da regra de 30 dias, se a empresa permitir | Nova (ponto de escolha) |

O diferencial aqui é fechar o ciclo: o cliente paga, o sistema percebe e avisa que liberou, sem ele mandar comprovante e esperar 48 horas.

### Comercial

Responsabilidade: mudanças no contrato de quem já é cliente e, principalmente, não perder cliente no cancelamento.

| Decisão | Com base em | Caminhos | Situação |
| --- | --- | --- | --- |
| Já existe chamado deste assunto? | Chamados abertos | Informa e pede para aguardar, oferece especialista ou ignora | Existe |
| Qual pedido? | Relato do cliente | Upgrade, downgrade, segundo ponto, cômodo, endereço, titularidade, cancelamento | Existe |
| O contrato está bloqueado? | Status complementar | Upgrade e downgrade vão para o financeiro | Existe |
| Tem todos os dados? | Endereço completo, cômodos, responsável | Abre chamado ou pergunta o que falta | Existe |
| O cliente confirmou? | Resposta explícita | Registra ou não | Existe |
| Retenção ou humano? | Motivo e confirmação do cliente | Uma oferta; confirmou, registra o cancelamento na hora | Existe |
| Qual o motivo do cancelamento? | Respostas do cliente | Preço, qualidade, mudança, outro, gravado como dado | Nova |
| Qual oferta de retenção cabe? | Motivo e ofertas que a empresa liberou | Preço: desconto temporário; qualidade: visita prioritária; uso: downgrade em vez de cancelar | Nova (ponto de escolha: ofertas da empresa) |
| Vale tentar reter? | Motivo é mudança para área sem cobertura | Não insiste e encaminha direto | Nova |
| O novo endereço tem cobertura? | Viabilidade pelo CEP | Registra a mudança ou avisa antes que não tem | Nova (já existe o workflow de viabilidade) |
| Qual plano faz sentido no upgrade? | Pessoas, uso, cômodos e planos da base | Sugere o plano e o humano fecha | Nova |
| Tem fidelidade ativa? | Data do contrato | Avisa a multa só se a empresa permitir falar disso | Nova (ponto de escolha) |
| O problema é técnico disfarçado? | Cancelamento por "internet ruim" com chamados recentes | Oferece visita prioritária antes da retenção comercial | Nova |

O diferencial aqui é o cancelamento virar dado: o motivo fica registrado, a oferta é a certa para aquele motivo e o provedor passa a enxergar por que perde cliente.

### Vendas

Responsabilidade: transformar interesse em um lead qualificado que o consultor consegue fechar.

| Decisão | Com base em | Caminhos | Situação |
| --- | --- | --- | --- |
| O endereço está certo? | CEP, número e confirmação do lead | Segue ou pede rua, bairro e cidade | Existe |
| Pergunta o horário de contato? | Horário comercial | Só fora do expediente | Existe |
| O lead está hesitando? | Resposta do lead | Tenta reengajar uma vez, depois transfere | Existe |
| Pediu valores? | Quantas vezes pediu | Se a empresa não libera preço: primeira vez redireciona, segunda transfere | Existe |
| Para onde vai? | Lead qualificado, já é cliente, cobertura a confirmar | Consultor ou setor certo, com contexto | Existe |
| Tem cobertura? | Viabilidade pelo CEP | Segue a qualificação ou registra interesse e avisa quando chegar | Nova (já existe o workflow de viabilidade) |
| O que fazer com o lead qualificado? | Configuração da empresa | Transferir, registrar no CRM ou os dois | Nova (ponto de escolha) |
| Qual plano indicar? | Pessoas, cômodos, uso (jogos, home office, streaming) | Sugere o plano; mostra preço só se a empresa permitir | Nova (ponto de escolha) |
| Lead quente ou frio? | Urgência ("preciso pra essa semana"), resposta rápida, endereço com cobertura | Prioridade na fila do consultor | Nova |
| Veio por indicação? | Lead cita quem indicou ou chega pelo financeiro de um cliente | Registra quem indicou, para programa de indicação | Nova |
| Agenda a instalação direto? | Agenda de instalação no ERP | O lead escolhe o dia e o consultor só confirma | Nova (ponto de escolha, exige agenda) |
| O lead sumiu? | Sem resposta por 24 h no meio da qualificação | Uma mensagem de retomada; sem resposta, registra como frio | Nova (ponto de escolha) |

O diferencial aqui é o consultor receber o lead já com cobertura confirmada, plano sugerido e prioridade, em vez de só nome e CEP.

## Achados

Ao separar as regras apareceram erros e diferenças que hoje passam despercebidos dentro dos prompts. Alguns podem ser de propósito; vale você decidir caso a caso.

### Contradições entre agentes

| Ponto | O que cada prompt diz | Decisão sugerida |
| --- | --- | --- |
| Tamanho da mensagem | 150 caracteres (suporte, C, comercial, vendas), 80 (B2), "1 ou 2 frases" (financeiro) | Em aberto: decidir junto com o levantamento de economia de tokens (arquitetura técnica). Por enquanto vale 150 |
| Renegociação e desconto | Financeiro 1 registra para análise; financeiro 2 transfere para humano | Ponto de escolha |
| Registro de OS | Financeiro 1 abre chamado só fora da alçada; financeiro 2 abre em todo atendimento | Ponto de escolha |
| Fora do horário | Comercial transfere para a fila; financeiro nunca transfere e registra retorno | Política por etapa, mas pedido de pessoa no horário obrigatório sempre vai para a fila |
| Falha de ferramenta | Financeiro transfere em silêncio; B2 diz "meu sistema está lento"; vendas diz "aguarde um instante" | Decidido: avisa e transfere ("Vou chamar alguém da equipe para terminar isso com você"), sem citar erro nem sistema |
| "Aguarde" | Comercial proíbe dizer "aguarde"; vendas e B2 usam | Decidido: "aguarde" ou "um instante" só na transferência, depois que a ferramenta confirmou |

### Erros nos prompts e nas ferramentas

- No suporte, a verificação inicial manda "ir direto ao Cenário F" quando há massiva na região, mas a massiva é o Cenário E. O F é troca de senha do Wi-Fi.
- As ferramentas alterar\_wifi\_remotamente e alterar\_canal\_wifi\_remotamente têm a descrição "Use essa ferramenta para reiniciar o equipamento", copiada da ferramenta de reinício. O modelo escolhe ferramenta pela descrição, então isso pode confundir.
- As regras comuns estão escritas 9 vezes, e "nunca anunciar transferência sem chamar a ferramenta" aparece até três vezes no mesmo prompt. Os três deixam de importar: os cenários foram escritos do zero e as regras comuns viraram regras do pacote, escritas uma vez.

### Conflitos com o decreto do SAC

O Decreto 13.135/2026 permite IA, mas não deixa ela impedir o contato com uma pessoa. Quatro regras dos prompts batiam nisso e já foram ajustadas no manifesto:

- "Atendente humano" era palavra proibida. Saiu da lista: o agente pode e deve oferecer falar com uma pessoa.
- O financeiro fora do horário nunca transferia. Continua registrando o retorno fora do horário humano, mas dentro do horário que o decreto exige o pedido de pessoa vai para a fila.
- A retenção fazia várias perguntas antes do cancelamento. Agora é no máximo uma oferta, e se o cliente confirma o pedido é registrado na hora. O cancelamento também aparece no primeiro menu do fluxo.
- A triagem por IA era obrigatória. Virou módulo opcional, e a triagem padrão é o fluxo do cliente.

### Coisas presas a um cliente

- Nome da empresa no texto: o suporte diz "TopLink", o comercial diz "Sintercom", o resto diz "Uplink", e o comprovante exige o recebedor "UPLINK".
- IDs no texto e nos workflows: times 57, 58 e 59, setores 75, 77 e 78, rota 66.
- Valores e horários fixos: taxa de mudança de endereço de R$ 50,00, corte das 19:30 no suporte, horário do financeiro e do suporte.

Tudo isso vai para a configuração da empresa ou para a base de conhecimento.

### O que não li

- Os primeiros cerca de mil caracteres do suporte, financeiro, comercial, vendas e B2 vieram bloqueados na leitura (identidade e dados do atendimento).
- Do financeiro2 li só os trechos que mudam em relação ao financeiro.
- Não abri o conteúdo da base vetorial nem a lógica interna dos workflows de ferramenta (buscar contratos, gerar PIX, acesso remoto).

O n8n é só a referência do produto antigo, então essas lacunas não travam o pacote. O texto dos cenários será escrito do zero.

## Peças que o motor precisa ter

Somando tudo, o motor precisa de 11 peças. Três delas não estavam no desenho anterior e surgiram só agora, ao ler as regras do Uplink: trava sobre o resultado de outra ferramenta, contador de tentativas e ação de entrada da etapa.

| Peça | O que faz | Regras que pedem |
| --- | --- | --- |
| Contexto calculado | Antes do agente falar, busca nos conectores: cadastros do número, contratos, status complementar, chamados abertos, massiva na região, sinal | Bloqueado vai ao financeiro, massiva, funil de contrato |
| Classificador | Chamada ao modelo com saída estruturada (cliente, lead, indefinido) que vira dado do contexto | Classificador da triagem |
| Roteamento | Tabela de condições sobre o contexto, a primeira que bater decide | Todas as rotas |
| Cenários por situação | Dentro de uma etapa, escolhe o texto pelo contexto (sem cadastro, com cadastro, identificado) | Triagem A, B2 e C |
| Travas simples | Antes de, máximo por atendimento, máximo por item, exige confirmação, campos obrigatórios, bloqueio por estado | Pré-abertura, envio único de fatura, mudança de endereço, massiva |
| Trava sobre resultado (nova) | Bloqueia uma ferramenta conforme o que outra devolveu | Chamado do mesmo assunto com menos de 24 h |
| Contador de tentativas (novo) | Conta quantas vezes algo aconteceu e dispara uma rota ao passar do limite | 2 tentativas de cadastro, 2 pedidos de valor, 2 insistências por humano |
| Ação de entrada (nova) | Ferramenta que a etapa chama sozinha logo ao começar | Comercial consulta os chamados após se apresentar |
| Políticas com horário | Horário por setor, feriados, horário de corte, ação fora do horário por etapa | Financeiro fora do horário, corte das 19:30 |
| Verificador de saída | Confere a resposta antes de enviar e pede para refazer | 150 caracteres, uma pergunta, palavras proibidas, sem parênteses |
| Transferência e encerramento | Matriz, limite, cartão com campos por etapa, frase curta de passagem, protocolo anexado pelo motor | Todas as etapas |

O sinal de humor do cliente (irritação, insistência) entra no contexto calculado. Ele pode vir do próprio modelo, como um campo a mais na resposta, e alimenta a rota "irritado vai para humano" sem depender do texto do prompt. Desde a versão 4 do manifesto, as travas simples e a trava sobre resultado ficam na capacidade e são aplicadas pelo gateway, para qualquer produto (IA, chatbot, CRM).

## Manifesto do pacote

O arquivo que vale é [pacotes/provedor/manifesto.yaml](../../pacotes/provedor/manifesto.yaml), conferido pelo validador em `packages/manifesto` a cada PR. O trecho abaixo é a versão comentada, para leitura.

O pacote montado a partir das tabelas acima. Os cenários aparecem só pelo nome; o texto de cada um sai dos trechos dos prompts que ficaram na caixa "Cenário". Tudo que é da empresa (nomes, horários, times, valores) ficou de fora e vai para a configuração.

```yaml
pacote: provedor-de-internet
versao: 4

modulos:
  triagem_ia: opcional          # so roda se o fluxo do cliente usar o bloco "IA na triagem"

entrada:                # como a conversa chega do fluxo do cliente
  de: bloco_entregar_para_ia
  traz: cartao_de_passagem       # o que o fluxo coletou: cpf, cep, opcao do menu
  se_falta: [cadastro, contrato]
  entao: identificar_antes_do_setor   # regras da triagem, sem perguntar o que ja veio

contexto:              # calculado antes do agente falar
  - cadastros_do_numero      # IXC: buscar_cliente
  - contratos                # IXC: buscar_contratos
  - status_complementar      # bloqueado, ativo
  - chamados_abertos         # IXC: buscar_chamados
  - massiva_na_regiao        # modo massiva
  - sinal_status             # ACS: normal, fora_do_padrao, los
  - classificacao            # classificador: cliente, lead, indefinido
  - humor                    # campo extra da resposta do modelo
  # novos
  - atendimento_recente      # mesmo assunto nas ultimas 48 h, com o cartao dele
  - visita_agendada          # chamado com agenda de tecnico
  - risco_de_cancelamento    # 3+ contatos em 7 dias, chamados repetidos, pedido anterior
  - tipo_de_cliente          # residencial, empresarial (CNPJ ou plano corporativo)
  - setor_aberto             # horario do setor e feriados
  - reincidencia_tecnica     # 3+ chamados tecnicos em 30 dias
  - sla_contratado           # pelo plano
  - faturas_em_aberto        # quantidade e valores
  - diferenca_fatura_plano   # valor da fatura x valor do plano
  - historico_de_pagamento   # bom pagador, atrasos
  - fidelidade_ativa         # data do contrato
  - cobertura_do_cep         # workflow de viabilidade

roteamento:            # usado pela triagem por IA e nas transferencias entre setores
  - se: mensagem_de_robo                      para: humano:possivel_spam
  - se: pediu_humano or humor == irritado     para: humano
  - se: atendimento_recente                   para: setor_anterior     # pula a triagem
  - se: risco_de_cancelamento and escolha.retencao_prioritaria == humano  para: humano:retencao
  - se: tipo_de_cliente == empresarial and escolha.fila_corporativa       para: humano:corporativo
  - se: classificacao == lead                 para: vendas
  - se: status_complementar == bloqueado      para: financeiro
  - se: contrato.status in [inativo, cancelado]  para: comercial
  - se: assunto in [sem_internet, lento, wifi, equipamento]  para: suporte
  - se: assunto in [fatura, pix, desbloqueio, comprovante]   para: financeiro
  - se: assunto in [upgrade, mudanca, cancelamento]          para: comercial

etapas:
  triagem:
    cenarios_por_situacao:
      sem_cadastro: identificar_por_documento
      com_cadastro: confirmar_titular
      identificado: coletar_motivo_e_contrato
    abertura:                                        # antes de qualquer pergunta
      - se: massiva_na_regiao   dizer: aviso_de_massiva
      - se: visita_agendada     dizer: confirmar_se_e_sobre_a_visita
    antes_de_transferir:
      - se: not setor_aberto    dizer: setor_fechado_e_o_que_da_pra_fazer_agora
    prioridade:
      - se: risco_de_cancelamento   valor: alta

  suporte:
    cenarios: [sem_conexao, lento, oscilacao, equipamento, massiva, wifi, iptv, sva, dano_fisico]
    horario_de_corte: config.suporte.corte          # 19:30 na TopLink
    depois_de_reiniciar: consultar_status_e_sinal_de_novo
    reincidencia:
      se: reincidencia_tecnica
      pular: checklist_basico
      prioridade: alta
      marcar: n2
    lentidao:
      verificar: aparelhos_por_banda                # ACS: 2,4 ou 5 GHz
      caminhos: [sugerir_5ghz, trocar_canal, seguir_para_sinal]
    teste_de_velocidade:
      ler: imagem
      comparar_com: velocidade_contratada
      caminhos: [normal, orientar_wifi, abrir_chamado]
    sla:
      se: sla_contratado
      usar: prazo_e_prioridade_do_plano

  financeiro:
    fora_do_horario: registrar_retorno              # fora do horario humano; no horario obrigatorio, pedido de pessoa vai para a fila
    cenarios: [segunda_via, desbloqueio, comprovante, renegociacao, cartao, pagou_bloqueado, contestacao]
    forma_sugerida:
      se: status_complementar == bloqueado
      oferecer_primeiro: pix
    comprovante:
      ler: imagem                                   # valor, data, recebedor, id da transacao
      se_bate_tudo: baixar_ou_registrar
      se_nao_bate: humano
    pix_falhou:
      se: escolha.pix_falhou_oferecer_boleto == oferecer_boleto
      oferecer: gerar_pdf
    fatura_diferente_do_plano:
      se: diferenca_fatura_plano
      explicar: [proporcional, adicional]

  comercial:
    acao_de_entrada: buscar_chamados
    fora_do_horario: transferir_para_fila
    cenarios: [upgrade_downgrade, segundo_ponto, mudanca_comodo, mudanca_endereco, titularidade, cancelamento]
    cancelamento:
      registrar_motivo: [preco, qualidade, mudanca, uso, outro]   # vira dado
      nao_reter_se: mudanca_para_area_sem_cobertura
      maximo_de_ofertas: 1
      se_confirmar: registrar_na_hora           # cancelamento sem barreira
      problema_tecnico_disfarcado:
        se: motivo == qualidade and chamados_recentes
        antes_da_retencao: oferecer_visita_prioritaria
    mudanca_de_endereco:
      antes: [consultar_viabilidade]
      sem_cobertura: avisar_antes_de_registrar
    upgrade:
      sugerir_plano_por: [pessoas, uso, comodos]
      fechamento: humano

  vendas:
    encerramento: sempre_transferir
    cenarios: [qualificar_lead]
    antes: [consultar_viabilidade]
    sem_cobertura: registrar_interesse_e_avisar_quando_chegar
    sugerir_plano_por: [pessoas, comodos, uso]
    temperatura:
      quente_se: [urgencia, resposta_rapida, cobertura_ok]
      quente: prioridade_na_fila_do_consultor
    indicacao: registrar_quem_indicou

capacidades:           # travas aplicadas no gateway: valem para a IA, o chatbot e qualquer produto
  abrir_chamado:
    antes: [buscar_chamados]
    bloqueia_se: chamado_mesmo_assunto_menos_de_24h   # trava sobre resultado
    bloqueia_se_contexto: massiva_na_regiao
    se_visita: confirmar_responsavel_maior_de_idade
    maximo_por_atendimento: 1
  gerar_pix:       { antes: [buscar_faturas], maximo_por_item: 1 }
  gerar_pdf:       { antes: [buscar_faturas], maximo_por_item: 1 }
  transferir:      { exige: contrato_selecionado }
  buscar_cliente:  { tentativas: 2, depois: humano }
  consultar_viabilidade: { exige: cep }

ferramentas_da_ia:     # o que cada etapa da IA pode pedir; as travas acima continuam valendo
  suporte:    [buscar_chamados, abrir_chamado, reiniciar_equipamento, consultar_sinal, alterar_wifi, alterar_canal_wifi]
  financeiro: [buscar_faturas, gerar_pix, gerar_pdf, liberacao_de_confianca, registrar_comprovante]
  comercial:  [buscar_chamados, abrir_chamado, consultar_viabilidade]
  vendas:     [consultar_viabilidade, criar_lead]

modelos_de_fluxo:      # ponto de partida do chatbot no K06; o cliente ajusta
  atendimento_provedor:
    menu_principal:
      - opcao: Segunda via
        blocos: [pergunta_cpf, consultar_cadastro, segunda_via]   # sem IA; bloqueado ou erro vai para pessoa
      - opcao: Sem internet
        blocos: [pergunta_cpf, consultar_cadastro, abrir_chamado] # ou entregar_para_ia:suporte se contratado
      - opcao: Contratar
        blocos: [pergunta_cep, consultar_viabilidade, criar_negocio_no_crm]  # ou entregar_para_ia:vendas
      - opcao: Cancelar meu plano
        blocos: [time:retencao]
      - opcao: Falar com uma pessoa
        blocos: [fila_humana]

eventos:                # o motor reage sem o cliente falar
  pagamento_recebido:
    exige: aviso_de_pagamento
    acao: avisar_que_liberou
  retorno_do_suporte:
    ligado_por: escolha.retorno_pos_suporte
    depois_de: 2h
    se_voltou_a_cair: reabrir_com_historico
  lead_sem_resposta:
    ligado_por: escolha.retomada_de_lead
    depois_de: 24h
    acao: uma_mensagem_de_retomada
    sem_resposta: registrar_como_frio

pontos_de_escolha:
  ao_qualificar_lead:
    opcoes: { transferir: {}, registrar_no_crm: { exige: criar_lead }, registrar_e_transferir: { exige: criar_lead } }
    padrao: transferir
  renegociacao_e_desconto:
    opcoes: { registrar_para_analise: {}, transferir_para_humano: {} }
    padrao: registrar_para_analise
  promessa_de_pagamento:
    opcoes: { agente_faz: { exige: criar_promessa }, registrar_para_analise: {} }
    padrao: registrar_para_analise
  os_em_todo_atendimento_financeiro:
    opcoes: { sim: {}, nao: {} }
    padrao: nao
  # novos
  retencao_prioritaria:
    opcoes: { so_prioridade_alta: {}, humano: {} }
    padrao: so_prioridade_alta
  fila_corporativa:
    opcoes: { sim: { exige: time_corporativo }, nao: {} }
    padrao: nao
  retorno_pos_suporte:
    opcoes: { sim: {}, nao: {} }
    padrao: nao
  janela_de_visita:
    opcoes: { cliente_escolhe: { exige: agenda_de_tecnicos }, tecnico_define: {} }
    padrao: tecnico_define
  bom_pagador_desbloqueio:
    opcoes: { permitir: {}, so_regra_de_30_dias: {} }
    padrao: so_regra_de_30_dias
  pix_falhou_oferecer_boleto:
    opcoes: { oferecer_boleto: { exige: gerar_pdf }, avisar_e_transferir: {} }
    padrao: avisar_e_transferir
  pix_unico_de_varias_faturas:
    opcoes: { sim: { exige: pix_agrupado }, nao: {} }
    padrao: nao
  ofertas_de_retencao:
    opcoes:
      por_motivo: { preco: desconto_temporario, qualidade: visita_prioritaria, uso: downgrade }
      nenhuma: {}
    padrao: nenhuma
  aviso_de_fidelidade:
    opcoes: { avisar_multa: {}, nao_falar: {} }
    padrao: nao_falar
  preco_em_vendas:
    opcoes: { mostrar: {}, so_o_consultor: {} }
    padrao: so_o_consultor
  agendar_instalacao:
    opcoes: { lead_escolhe: { exige: agenda_de_instalacao }, consultor_agenda: {} }
    padrao: consultor_agenda
  retomada_de_lead:
    opcoes: { sim: {}, nao: {} }
    padrao: nao

politicas:
  limite_de_caracteres: 150
  uma_pergunta_por_mensagem: true
  palavras_proibidas: ["bloqueado"]
  travas_legais: do_motor        # saida para pessoa, cancelamento sem barreira, sem repetir, sem encerrar sozinho
  proibicoes: [orientacao_eletrica, pedir_dados_de_cartao]
  proibicoes_que_a_escolha_libera:
    prometer_agendamento: [janela_de_visita, agendar_instalacao]
    falar_de_fidelidade: [aviso_de_fidelidade]
  falha_de_ferramenta: avisar_e_transferir      # "Vou chamar alguém da equipe para terminar isso com você." Sem citar erro nem sistema
  aguarde: so_na_transferencia_confirmada       # "um instante" só depois que a ferramenta confirmou a transferência
  encerramento: { pergunta_final: true, despedida_por_horario: true, protocolo: anexado_pelo_motor }

transferencias:
  limite_por_atendimento: 3
  depois_do_limite: humano
  mensagem_de_passagem: uma_frase
  cartao_de_passagem: [cliente, contrato, assunto, motivo, ja_feito, falta, humor, motivo_cancelamento, temperatura_do_lead]
```

Versão 2 do manifesto: entraram todas as decisões novas do mapa. As que viram regra fixa estão em contexto, roteamento e etapas; as que o motor dispara sozinho estão em eventos; as que dependem da empresa estão em pontos de escolha, todas com padrão desligado. Duas proibições da v1 (prometer agendamento e falar de fidelidade) passaram a ser liberadas só pela escolha correspondente. Na versão 4, a seção ferramentas virou capacidades: as travas de cada ação valem para a IA, para o chatbot e para qualquer outro produto. O que cada etapa da IA pode usar ficou em ferramentas\_da\_ia, e entrou um modelo de fluxo para o chatbot do provedor, que funciona com ou sem IA. Os Achados estão fechados, menos o tamanho máximo da resposta.

## Texto dos cenários

O cenário é o roteiro de conversa de cada situação. Ele diz o que perguntar, em que ordem e como falar. Tudo que é regra fixa (não abrir chamado duplicado, limite de transferências, saída para uma pessoa) o motor já aplica, então não aparece aqui. Valem para todos: uma pergunta por mensagem, até 150 caracteres, e nunca perguntar o que já está no cartão de passagem ou no contexto.

### Suporte técnico

**Sem conexão** (`sem_conexao`)

Quando usar: o cliente está sem internet nenhuma.

1. Se o contexto já tem o sinal, comece por ele. Sinal em LOS: "Vi aqui que o seu aparelho está sem sinal da fibra." e vá direto para o passo 4.
2. Sinal normal: peça para olhar as luzes do aparelho. "A luz PON ou LOS está acesa? De que cor?"
3. Luzes normais: reinicie pelo acesso remoto, avise que leva uns 2 minutos e consulte de novo antes de perguntar ao cliente. "Voltou online aqui. Aí já está navegando?"
4. Não voltou ou o sinal está fora: explique que precisa de um técnico e confirme se terá alguém maior de 18 anos no local. Se a empresa liberou a janela de visita, ofereça manhã ou tarde.

Tom: tranquilo e prático. Nada de termos como ONU, dBm ou OLT, a não ser que o cliente use primeiro.

**Lentidão** (`lento`)

Quando usar: a internet funciona, mas devagar.

1. Pergunte se a lentidão é no Wi-Fi ou também no cabo, se o cliente souber. Se não souber, siga.
2. Consulte os aparelhos conectados. Muitos na rede de 2,4 GHz: sugira a rede 5 GHz e explique a diferença em uma frase.
3. Peça um teste de velocidade com print, de preferência perto do roteador. Compare com o plano.
4. Teste bate com o plano: oriente sobre o Wi-Fi (distância, paredes, número de aparelhos). Teste abaixo do plano: reinicie pelo acesso remoto e peça um novo teste.
5. Continuou abaixo: abra o chamado com os dois testes anexados.

Tom: sem culpar o cliente pelos aparelhos dele. "É comum a rede 2,4 ficar cheia" em vez de "o senhor tem aparelhos demais".

**Oscilação** (`oscilacao`)

Quando usar: a internet cai e volta.

1. Pergunte desde quando e com que frequência. Uma pergunta só: "Isso começou quando e cai mais ou menos quantas vezes por dia?"
2. Consulte o histórico de sinal. Se mostrar quedas, já diga que viu: "Aqui aparecem 4 quedas desde ontem."
3. Sinal instável no histórico: abra o chamado sem pedir reinício, porque reiniciar não resolve oscilação de fibra.
4. Sinal estável no histórico: a queda deve ser no Wi-Fi. Troque o canal pelo acesso remoto e explique que vai acompanhar.

Tom: mostrar que o problema foi visto nos dados, para o cliente não sentir que precisa provar.

**Equipamento** (`equipamento`)

Quando usar: aparelho apagado, com cheiro de queimado, quebrado ou com luzes estranhas.

1. Pergunte o que o aparelho está mostrando. "Ele está apagado ou com alguma luz piscando?"
2. Apagado: peça para conferir se a fonte está na tomada e se a tomada funciona com outro aparelho.
3. Continua apagado, ou queimado: não oriente nada além de desligar da tomada. Abra o chamado com prioridade alta.
4. Aceso, mas com luz estranha: siga como Sem conexão a partir do passo 3.

Tom: em caso de cheiro de queimado, a primeira frase é para desligar da tomada e não mexer mais.

**Massiva** (`massiva`)

Quando usar: o contexto mostra uma falha na região do cliente.

1. Comece pela notícia, antes de qualquer pergunta. "Estamos com uma falha na sua região e a equipe já está trabalhando nela."
2. Dê a previsão de retorno se houver. Sem previsão, diga isso com honestidade.
3. Não peça teste, não reinicie e não abra chamado individual.
4. Se o cliente disser que o problema dele é outro (por exemplo, só a TV), siga para o cenário certo.

Tom: assumir o problema sem rodeio. Evite "instabilidade pontual".

**Wi-Fi** (`wifi`)

Quando usar: trocar senha ou nome da rede, esqueceu a senha, sinal fraco em algum cômodo.

1. Troca de senha ou nome: confirme o titular, peça a nova senha ou nome e altere pelo acesso remoto. Avise que todos os aparelhos vão desconectar.
2. Esqueceu a senha: não diga a senha atual. Ofereça trocar por uma nova.
3. Sinal fraco num cômodo: pergunte onde fica o roteador e qual o cômodo. Sugira mudar o roteador de lugar ou, se a empresa vende, o ponto adicional.

Tom: passo a passo curto. Depois de trocar a senha, confirme que o cliente conseguiu conectar pelo menos um aparelho.

**TV pela internet** (`iptv`)

Quando usar: canais travando, sem sinal na TV ou aplicativo de TV sem abrir.

1. Pergunte se a internet nos outros aparelhos está normal.
2. Internet com problema: siga para Sem conexão ou Lentidão.
3. Internet normal: peça para fechar e abrir o aplicativo e, se não resolver, desligar e ligar a TV.
4. Continuou: abra o chamado no assunto TV, informando o modelo da TV se o cliente souber.

**Serviços adicionais** (`sva`)

Quando usar: dúvida ou problema com aplicativos e serviços que vêm junto com o plano.

1. Pergunte qual serviço. Se o contexto mostra só um contratado, confirme direto.
2. Explique como ativar ou acessar, pela base de conhecimento.
3. Erro de acesso que não se resolve com o passo a passo: abra o chamado no assunto do serviço.

Tom: o cliente muitas vezes nem sabe que tem o serviço. Explique o que é em uma frase antes do passo a passo.

**Dano físico** (`dano_fisico`)

Quando usar: cabo rompido, poste caído, caixa de fibra quebrada, fio baixo na rua.

1. Primeira mensagem: peça para não tocar no cabo e manter distância.
2. Peça uma foto, se for seguro tirar, e o ponto de referência.
3. Abra o chamado com prioridade alta e a foto anexada.
4. Se for cabo de energia ou houver risco para alguém, diga para ligar para a companhia de energia ou para o 193.

Tom: segurança antes de tudo. Nunca oriente o cliente a mexer em cabo ou poste.

### Financeiro

No financeiro a palavra "bloqueado" continua proibida com o cliente. Use "a internet está suspensa" ou "pausada por pendência".

**Segunda via** (`segunda_via`)

Quando usar: o cliente quer o boleto, o PIX ou o valor de uma fatura.

1. Uma fatura em aberto: confirme o mês e o valor e pergunte se prefere PIX ou boleto. Internet suspensa: ofereça o PIX primeiro, porque libera na hora.
2. Mais de uma em aberto: mostre a lista curta (mês e valor) e pergunte qual. Se a empresa liberou, ofereça um PIX único com todas.
3. Envie e diga em uma frase o prazo de compensação: PIX na hora, boleto no prazo que está na base de conhecimento.
4. Se o valor estiver diferente do plano, explique antes que o cliente pergunte: "Esse mês veio R$ 12 a mais por causa do proporcional da mudança de plano."

Tom: objetivo. O cliente quer pagar e ir embora.

**Liberação de confiança** (`desbloqueio`)

Quando usar: a internet está suspensa e o cliente pede para liberar antes de pagar.

1. Consulte se a liberação de confiança está disponível (o sistema da empresa decide pela regra dos 30 dias).
2. Disponível: libere e diga por quanto tempo vale e até quando precisa pagar.
3. Não disponível: explique o motivo sem julgamento ("já foi usada este mês") e ofereça o PIX, que libera na hora.
4. Se a empresa permite liberação para bom pagador fora da regra e o histórico mostra isso, libere e diga que é uma exceção pelo histórico dele.

Tom: sem sermão sobre atraso. O cliente já sabe que está devendo.

**Comprovante** (`comprovante`)

Quando usar: o cliente manda um comprovante de pagamento.

1. Leia a imagem: valor, data, recebedor e ID da transação.
2. Tudo bate com uma fatura em aberto: registre e diga o que acontece agora. "Recebi, já dei baixa. A internet volta em alguns minutos."
3. Recebedor diferente da empresa: avise com cuidado que o pagamento parece ter ido para outra conta e transfira para uma pessoa.
4. Imagem ilegível ou valor diferente: peça uma foto melhor uma vez. Continuou sem bater: transfira com a imagem anexada.

**Renegociação** (`renegociacao`)

Quando usar: o cliente quer parcelar, pedir desconto, trocar o vencimento ou prometer pagar numa data.

1. Entenda o pedido em uma pergunta: "Você quer parcelar, mudar o dia do vencimento ou combinar uma data para pagar?"
2. Promessa de pagamento: se a empresa liberou, registre a data e confirme. Se não, registre para análise.
3. Parcelamento, desconto ou vencimento: registre para análise ou transfira, conforme o que a empresa escolheu. Diga o prazo de resposta.
4. Nunca prometa desconto ou aprovação.

Tom: acolher sem prometer. "Vou deixar registrado para o financeiro analisar ainda hoje."

**Cartão** (`cartao`)

Quando usar: o cliente quer pagar no cartão.

1. Se a empresa tem link de pagamento, envie o link.
2. Sem link: transfira para uma pessoa.
3. Nunca peça número, validade ou código do cartão na conversa. Se o cliente mandar, peça para apagar a mensagem e não repita os dados.

**Pagou e continua sem internet** (`pagou_bloqueado`)

Quando usar: o cliente diz que pagou, mas a internet não voltou.

1. Consulte se o pagamento entrou. Entrou: confira se a liberação rodou e, se não, libere. "Seu pagamento entrou às 9h10. Acabei de liberar."
2. Não entrou e foi PIX: peça o comprovante e siga o cenário Comprovante.
3. Não entrou e foi boleto: explique o prazo de compensação da base de conhecimento e ofereça a liberação de confiança enquanto isso.
4. Liberou e continua sem internet: transfira para o suporte com o cartão.

**Contestação** (`contestacao`)

Quando usar: o cliente discorda de uma cobrança.

1. Pergunte qual cobrança e por quê, em uma mensagem.
2. Se for proporcional, taxa ou serviço adicional que aparece na fatura, explique o que é em uma frase.
3. O cliente continua discordando: registre a contestação e transfira para uma pessoa. Não discuta.

Tom: explicar uma vez. Discutir com o cliente sobre cobrança é trabalho de pessoa.

### Comercial

**Mudança de plano** (`upgrade_downgrade`)

Quando usar: o cliente quer aumentar ou diminuir o plano.

1. Upgrade: pergunte o motivo em uma frase (mais gente em casa, jogos, trabalho). Sugira o plano que faz sentido, com base na base de conhecimento.
2. Downgrade: pergunte o motivo. Se for preço, verifique se a empresa tem oferta de retenção antes.
3. Confirme o plano escolhido e registre. Diga quem entra em contato e em quanto tempo.

Tom: consultivo, não vendedor. Recomendar o plano certo, não o mais caro.

**Ponto adicional** (`segundo_ponto`)

Quando usar: o cliente quer um segundo ponto de internet ou repetidor.

1. Pergunte em qual cômodo e qual a distância aproximada do roteador.
2. Explique a opção e o valor, se a base de conhecimento tiver.
3. Confirme e abra o pedido com o cômodo e quem estará em casa.

**Mudança de cômodo** (`mudanca_comodo`)

Quando usar: o cliente quer mudar o roteador de lugar dentro de casa.

1. Pergunte de onde para onde.
2. Informe a taxa, se houver na configuração da empresa.
3. Confirme e abra o pedido com o responsável maior de 18 anos.

**Mudança de endereço** (`mudanca_endereco`)

Quando usar: o cliente vai se mudar.

1. Peça o CEP e o número do novo endereço.
2. Consulte a cobertura. Sem cobertura: avise antes de qualquer outra coisa e pergunte se ele quer seguir com o cancelamento ou deixar registrado para quando chegar.
3. Com cobertura: informe a taxa, pergunte a data da mudança e abra o pedido.

Tom: tratar como boa notícia. "Que bom que vai continuar com a gente."

**Troca de titular** (`titularidade`)

Quando usar: o contrato vai passar para outra pessoa.

1. Explique que precisa dos dados das duas pessoas e de quais documentos (pela base de conhecimento).
2. Colete o nome e o CPF do novo titular.
3. Registre e transfira para uma pessoa finalizar. A troca nunca é concluída pela IA.

**Cancelamento** (`cancelamento`)

Quando usar: o cliente quer cancelar.

1. Pergunte o motivo uma vez. "Posso perguntar o que te fez decidir cancelar?" Registre a resposta como motivo.
2. Motivo é qualidade e há chamados recentes: ofereça primeiro uma visita prioritária.
3. Motivo é mudança para área sem cobertura: não tente reter. Siga para o passo 5.
4. Outros motivos: se a empresa liberou ofertas, faça uma só, a do motivo dele.
5. O cliente confirmou: registre o cancelamento na hora, informe o protocolo e o que acontece com o equipamento. Fale de multa só se a empresa permitir.

Tom: respeitar a decisão. Uma oferta e pronto. Insistir aqui fere o decreto e gera reclamação.

### Vendas

**Qualificar o interessado** (`qualificar_lead`)

Quando usar: a pessoa ainda não é cliente e quer contratar.

1. Peça o CEP e o número. Consulte a cobertura antes de qualquer outra pergunta.
2. Sem cobertura: avise com sinceridade e pergunte se pode avisar quando chegar. Registre o interesse.
3. Com cobertura: pergunte quantas pessoas usam e para quê (trabalho, jogos, streaming), uma pergunta por vez.
4. Sugira o plano. Mostre o preço só se a empresa permitir. Se não, diga que o consultor passa os valores.
5. Colete o nome e um horário para contato, se estiver fora do expediente. Pergunte como conheceu a empresa e, se veio por indicação, de quem.
6. Entregue o interessado conforme a empresa escolheu: transferir, registrar no CRM ou os dois.

Tom: animado, mas sem pressão. Se a pessoa hesitar, tente uma vez e depois respeite.

### Triagem por IA (módulo opcional)

Só roda quando o fluxo do cliente usa o bloco "IA na triagem".

**Número sem cadastro** (`identificar_por_documento`)

1. Pergunte se a pessoa já é cliente. Não é: siga para Vendas.
2. É cliente: peça o CPF ou CNPJ do titular.
3. Não achou: peça para conferir uma vez. Na segunda falha, transfira para uma pessoa.

**Número com cadastro** (`confirmar_titular`)

1. Um cadastro: confirme o nome. "Falo com a Maria?"
2. Vários cadastros no número: pergunte o nome de quem está falando.
3. Não é o titular: siga normalmente, mas o comercial não conclui mudanças de contrato sem o titular.

**Cliente identificado** (`coletar_motivo_e_contrato`)

1. Se o motivo ainda não veio, pergunte: "Como posso ajudar hoje?"
2. Vários contratos: pergunte qual pelo endereço, só se o assunto depender do contrato.
3. Entregue ao setor com o cartão. Não explique a transferência além de uma frase.

Na versão 4 entrou o ponto de escolha `pix_falhou_oferecer_boleto`. Quando o IXC não devolve o PIX da fatura, a empresa decide se a IA oferece o boleto em PDF ou avisa e transfere, que é o padrão.
