# Nexohub: documentação

O Nexohub é o hub onde você implanta e administra os produtos de cada empresa (Atendimento por IA, Chatbot de fluxos e os que vierem), para qualquer ramo, só com configuração. Quem atende de fato é a execução, que roda ao lado do nexochat e só lê o que o hub publicou. São 65 requisitos funcionais, 15 não funcionais e 13 casos de uso, e cada requisito aponta para as telas que o atendem.

## Visão geral

O sistema tem duas metades. O Nexohub (plano de controle) é onde tudo é configurado e publicado. A execução, ao lado do nexochat, é quem atende, lendo só as versões publicadas. São sete peças, e só o motor é código que roda as conversas: o que muda de um ramo para outro é dado.

| Peça | O que é | Onde fica | Quem mexe |
| --- | --- | --- | --- |
| Nexohub | O hub: empresas, produtos contratados, dados comuns, integrações, a administração de cada produto, publicação e monitoramento | Plano de controle | Operador no painel, administrador da empresa pelas telas K |
| Nexochat | O balcão: recebe e envia mensagens, guarda as conversas, é onde o atendente humano trabalha | Chatwoot customizado (fork 4.17.1) | Atendente e administrador da empresa |
| Serviço de fluxos | Executa o fluxo que o cliente montou: menus, perguntas, blocos de sistema e a entrega para a IA. Funciona mesmo sem IA | Execução, com a tela no nexochat | Administrador da empresa |
| Motor | O cérebro do Atendimento por IA: roda os agentes de todas as empresas lendo o manifesto publicado de cada uma. Não conhece nenhum ramo | Execução | Ninguém no dia a dia, é código |
| Pacote | O modelo de um ramo: etapas, roteamento, ferramentas, regras e cenários. Um por vertical | Nexohub, módulo da IA | Operador, ao criar um ramo novo |
| Configuração | O que é da empresa: dados comuns (horários, equipes, integrações) no hub e as escolhas da IA no módulo da IA | Nexohub | Operador na implantação, administrador da empresa no dia a dia |
| Conector | As mãos: fala com um sistema externo (IXC, Google Agenda) e entrega capacidades como buscar faturas ou marcar horário. O gateway aplica as travas antes de chamar | Execução, um serviço por sistema | Operador |

Como uma mensagem anda:

1. O cliente final manda WhatsApp, que chega no nexochat.
2. O nexochat avisa o serviço de fluxos pelo Agent Bot (webhook nativo do Chatwoot). O fluxo do cliente responde sozinho (menus, blocos de sistema) ou entrega a conversa para a IA.
3. O Atendimento por IA descobre a empresa, carrega o manifesto publicado, monta o contexto do cliente e roda a etapa certa.
4. O agente chama os conectores que precisar, pelo gateway, dentro das travas de cada capacidade.
5. A IA responde pela API do nexochat, ou transfere para uma equipe humana, ou finaliza com protocolo.
6. Os eventos de cada passo voltam para o hub, que monta os relatórios e o aprendizado.

![Hub e execução](../diagramas/drawio/png/02-arquitetura.png)

O hub não aparece no caminho da mensagem. Ele entra antes, quando alguém publica uma versão, e depois, quando os eventos chegam. Se o hub cair, o atendimento continua com a última versão publicada.

Implantar uma empresa nova é escolher os produtos, preencher os passos que cada um pede, testar e publicar. Criar um ramo novo é escrever um pacote novo. Nenhum dos dois mexe no motor.

## Personas, transferências e pontos de escolha

Três coisas deixam o mesmo pacote servir a empresas diferentes do mesmo ramo.

- **Persona por setor.** Cada etapa com agente virtual tem o seu atendente: nome fixo ou sorteado a cada atendimento, tom e frase de apresentação. O nome sorteado vale até o fim do atendimento e se repete se o cliente voltar no mesmo dia. A empresa também pode usar um atendente só na conversa toda.
- **Transferência controlada pelo motor.** O agente pede a transferência, mas o motor confere se o destino é permitido, se as pré-condições foram cumpridas e se o limite por atendimento não estourou. Quem recebe ganha um cartão de passagem e não repete perguntas. Para humano, a conversa vai ao atendente online com menos carga, que pode devolver para a IA depois.
- **Pontos de escolha.** Onde empresas do mesmo ramo variam, o pacote oferece opções em vez de uma regra fixa. Exemplo: ao qualificar um lead, registrar no CRM, transferir para humano ou os dois. Opções que exigem uma capacidade (como criar\_lead) só ficam disponíveis se a empresa tiver o conector.

Regra para variações: uma empresa pediu, vira ajuste próprio; a segunda pediu a mesma coisa, vira ponto de escolha no pacote; uma empresa diferente em muitos pontos ganha um pacote filho.

## Fluxo do cliente e fronteira com a IA

O atendimento passa a ter dois donos. O cliente monta, dentro do nexochat, o fluxo de entrada: mensagens, menus, perguntas e para onde cada caminho vai. O Atendimento por IA assume a partir do momento em que o fluxo entrega a conversa para um setor. Isso deixa a triagem na mão de quem conhece o próprio negócio e atende o Decreto 13.135/2026, que permite IA na triagem e no atendimento desde que o consumidor sempre consiga falar com uma pessoa.

| Parte | Quem monta | Onde roda | O que tem |
| --- | --- | --- | --- |
| Fluxo | Administrador da empresa | Tela no nexochat, guardado e publicado pelo hub, executado no serviço de fluxos | Blocos ligados por setas: mensagem, menu, pergunta, condição, etiqueta, time, pessoa, entregar para a IA, encerrar |
| IA dos setores | Operador | Configurada no hub, executada no Atendimento por IA | Pacote e configuração, do bloco "Entregar para a IA" em diante |
| IA na triagem | Administrador decide | Atendimento por IA | Bloco opcional dentro do fluxo. Se ele não usar, a triagem é só menu |
| Travas legais | Ninguém desliga | Conferidas no hub ao publicar e aplicadas na execução | As regras do decreto, checadas antes de publicar e aplicadas durante a conversa |

A tela do fluxo fica no nexochat e o fluxo é guardado e publicado pelo hub, mas quem executa os blocos é o serviço de fluxos, na execução, separado da IA. Assim ele funciona até para quem não contratou IA, e continua funcionando se a IA cair: o bloco "Entregar para a IA" sem resposta manda a conversa para a fila humana.

**Blocos do editor**

| Bloco | O que faz |
| --- | --- |
| Início | Ponto de entrada por caixa de entrada e canal |
| Mensagem | Envia texto, imagem ou arquivo |
| Menu | Botões ou lista numerada, uma seta por opção |
| Pergunta | Pede um dado (CPF, CEP, nome) e grava num atributo da conversa |
| Condição | Divide por horário, dia, feriado, etiqueta, atributo ou canal |
| Etiqueta | Marca a conversa |
| Time ou agente | Atribui a uma equipe humana ou a uma pessoa |
| Falar com uma pessoa | Vai para a fila humana. Já vem em todo menu e não pode ser removido |
| Entregar para a IA | Passa a conversa para a IA de um setor contratado, com tudo que o fluxo coletou |
| IA na triagem | Opcional. A IA descobre o assunto e escolhe o setor |
| Encerrar | Fecha a conversa com o protocolo |
| Criar negócio no CRM | Só aparece se a empresa contratou o CRM. Leva para o funil o que o fluxo coletou, com origem chatbot |
| Ação no sistema | Chama qualquer capacidade de um conector conectado. Três saídas: sucesso, bloqueado (uma trava da capacidade barrou) e erro |
| Blocos prontos de sistema | Consultar cadastro por CPF, segunda via (PIX ou boleto), liberação de confiança, abrir chamado, agendar. São o bloco Ação no sistema já configurado, e só aparecem se o conector estiver conectado |

**Travas legais**

Valem para toda empresa marcada como setor regulado na configuração (provedor sempre é). Nas outras, viram aviso e não bloqueiam a publicação.

1. Saída para uma pessoa em qualquer ponto: todo menu tem a opção, e palavras como "atendente", "pessoa" ou "humano" levam para a fila humana, dentro do fluxo ou da IA.
2. Cancelamento no primeiro menu, sem passar por outro menu, atendente ou canal.
3. Atendimento humano disponível no horário que o decreto exige (das 8h às 20h para as empresas abrangidas). O editor confere se os horários dos times cobrem esse período.
4. O cliente não repete nada: o que o fluxo coletou vai no cartão de passagem, e nem a IA nem o humano perguntam de novo.
5. Nada encerra sozinho sem resolver ou transferir. O bloco Encerrar só aceita entrada vinda de uma resolução ou de uma transferência.
6. Protocolo informado no início ou no fim do atendimento.

Essa lista saiu das matérias publicadas sobre o decreto. Antes de vender o produto como adequado, ela precisa ser conferida com o texto oficial e com um advogado.

## Atores

Quatro pessoas e um ator de sistema. O operador é o único que entra no painel do Nexohub; o cliente usa só o nexochat.

| Ator | Quem é | Onde trabalha |
| --- | --- | --- |
| Operador | Você e sua equipe, que implantam empresas e criam pacotes | Painel do Nexohub |
| Administrador da empresa | Dono ou gestor do provedor, da clínica, da academia | Nexochat |
| Atendente | Humano da empresa que recebe as transferências | Nexochat |
| Cliente final | Quem manda mensagem pedindo atendimento | WhatsApp ou outro canal |
| Motor | O próprio sistema rodando o agente | Execução |

## Requisitos funcionais

São 65 requisitos em sete grupos: implantação, pacotes, conectores, motor, operação, o cliente no nexochat e o hub de produtos. A coluna Onde diz em que metade cada um vive: no hub (direto ou no módulo de um produto), na execução ou nas telas do nexochat. Os do motor não têm tela, rodam por trás.

| ID | Requisito | Onde | Telas |
| --- | --- | --- | --- |
| RF01 | Listar empresas com vertical, produtos contratados, versão publicada e saúde do atendimento | Hub | T01 |
| RF02 | Iniciar a implantação de uma empresa escolhendo os produtos e o pacote de vertical | Hub | T02 |
| RF03 | Preencher os dados comuns da empresa, que servem a todos os produtos: nome, endereços, horários, feriados e equipes | Hub | T03 |
| RF04 | Conectar os sistemas que os produtos contratados exigem (ERP, agenda; o WhatsApp é canal do nexochat e não é conectado no hub), com credenciais por empresa | Hub | T04 |
| RF05 | Carregar a base de conhecimento inicial: preços, planos, serviços, perguntas frequentes | Hub, módulo da IA | T05 |
| RF06 | Ligar ou desligar os cenários opcionais do pacote | Hub, módulo da IA | T06 |
| RF07 | Testar o atendimento num simulador de conversa antes de publicar | Hub, módulo da IA | T07 |
| RF08 | Publicar a configuração como versão, ver o histórico e voltar a uma versão anterior | Hub | T08 |
| RF09 | Sobrescrever uma regra do pacote só para uma empresa, em ajuste avançado que o cliente não vê | Hub, módulo da IA | T14 |
| RF10 | Listar os pacotes de vertical com versão e quantas empresas usam cada um | Hub, módulo da IA | T09 |
| RF11 | Criar e editar um pacote: etapas e tabela de roteamento (situação, condição, destino) | Hub, módulo da IA | T10 |
| RF12 | Definir as capacidades que o pacote usa, com travas e limites (antes de X fazer Y, máximo por atendimento, exige confirmação) que valem para qualquer produto, e os modelos de fluxo do ramo | Hub, módulo da IA | T11 |
| RF13 | Definir as políticas (horário, o que fazer fora dele, ações proibidas, limite de texto) e os cenários de conversa | Hub, módulo da IA | T11 |
| RF14 | Rodar testes de conversa de um pacote antes de liberar uma versão nova para as empresas | Hub, módulo da IA | T07 |
| RF15 | Consultar o catálogo de integrações, com busca e filtro por tipo, e as capacidades que cada uma oferece | Hub | T12 |
| RF16 | Receber do serviço de fluxos a conversa entregue para a IA e identificar a empresa | Execução (motor) | Sem tela |
| RF17 | Agrupar mensagens seguidas e converter áudio, imagem e PDF em texto | Execução (motor) | Sem tela |
| RF18 | Montar o contexto do cliente antes de responder: contatos recentes, chamados abertos, situação financeira | Execução (motor) | Sem tela |
| RF19 | Executar a etapa conforme o manifesto publicado, aplicando as pré-condições em código | Execução (motor) | Sem tela |
| RF20 | Transferir para uma equipe humana ou finalizar com protocolo e resumo, registrando o evento e o motivo | Execução (motor) | Sem tela |
| RF21 | Monitorar falhas, volume e custo de IA por empresa, a partir dos eventos que voltam da execução | Hub | T13 |
| RF22 | Editar a base de conhecimento da própria empresa | Nexochat, grava no hub | K01 |
| RF23 | Revisar as perguntas que a IA não soube responder e aprovar ou descartar sugestões de aprendizado | Nexochat, grava no hub | K02 |
| RF24 | Pausar e retomar a IA, e editar horários e feriados | Nexochat, grava no hub | K03 |
| RF25 | Ver os resultados da IA: resolvidas pela IA, transferidas, motivos, satisfação | Nexochat, lê do hub | K04 |
| RF26 | Ver dentro da conversa o que o agente fez: etapa, ferramentas chamadas, motivo da transferência | Nexochat, lê da execução | K05 |
| RF27 | Configurar um atendente virtual por setor: nome fixo ou sorteado a cada atendimento, tom, frase de apresentação e voz opcional | Hub, módulo da IA | T06 |
| RF28 | Definir no pacote quem pode transferir para quem, o limite de transferências por atendimento e a regra para destino humano fora do horário | Hub, módulo da IA | T10 |
| RF29 | Transferir entre agentes virtuais com cartão de passagem, mantendo o nome sorteado de cada setor até o fim do atendimento | Execução (motor) | Sem tela |
| RF30 | Escolher as opções dos pontos de escolha do pacote, com as que exigem uma capacidade não conectada desabilitadas | Hub, módulo da IA | T06 |
| RF31 | Devolver para a IA uma conversa que estava com humano, retomando pelo cartão de passagem | Nexochat, chama a execução | K05 |
| RF32 | Montar o fluxo de atendimento num editor visual, com blocos ligados por setas | Nexochat, grava no hub | K06 |
| RF33 | Usar os blocos mensagem, menu, pergunta, condição, etiqueta, time ou agente, falar com uma pessoa, entregar para a IA, IA na triagem e encerrar | Nexochat, grava no hub | K06 |
| RF34 | Testar o fluxo num simulador antes de publicar | Nexochat | K06 |
| RF35 | Conferir as travas legais antes de publicar, mostrando o que falta e levando ao bloco certo | Nexochat, conferido no hub | K07 |
| RF36 | Publicar o fluxo em versões e voltar para uma versão anterior | Nexochat, publicado pelo hub | K06, K07 |
| RF37 | Entregar a conversa para a IA de um setor com o que o fluxo coletou no cartão de passagem | Execução | Sem tela |
| RF38 | Atender a qualquer momento o pedido de falar com uma pessoa, no fluxo ou na IA, por botão ou palavra | Execução | Sem tela |
| RF39 | Ligar e desligar produtos por empresa (Atendimento por IA, Chatbot de fluxos, CRM, Cobrança, Agendamento, Campanhas e pesquisas), com plano e status | Hub | T16 |
| RF40 | Começar a implantação escolhendo os produtos. O assistente junta os passos que cada produto contratado registrou no hub | Hub | T02 |
| RF41 | Configurar cada integração com um sistema uma vez e usar em todos os produtos da empresa | Hub | T04 |
| RF42 | Entregar os eventos de um produto aos outros produtos contratados que assinam aquele evento, e uma cópia ao hub | Execução (barramento) | Sem tela |
| RF43 | Mostrar no nexochat só os menus dos produtos que a empresa contratou | Nexochat | Todas as K |
| RF44 | Usar no fluxo blocos de sistema que chamam as capacidades dos conectores, sem IA (segunda via, abrir chamado, agendar, consultar cadastro) | Nexochat e execução | K06 |
| RF45 | Aplicar as travas de cada capacidade para qualquer produto que a chamar (IA, chatbot, CRM, cobrança) | Execução (gateway) | Sem tela |
| RF46 | Começar um fluxo a partir do modelo do ramo (ex.: Provedor com menu, segunda via automática, chamado e transferência) | Nexochat, grava no hub | K06 |
| RF47 | Mandar cada versão publicada para os serviços da execução e mostrar quando todos confirmaram | Hub | T08 |
| RF48 | Escolher na implantação o fluxo inicial da empresa entre os modelos do ramo, com prévia dos blocos. Passo registrado pelo Chatbot de fluxos | Hub, módulo do Chatbot | T17 |
| RF49 | Configurar provedores e modelos de IA: chaves, modelo padrão por tarefa (responder, classificar, resumir, anexos, embeddings) e provedor reserva nas configurações do hub; modelo por etapa no pacote; exceção por empresa no ajuste avançado. O custo de IA entra no plano, sem chave de API da empresa | Hub, módulo da IA | T18, T11, T14 |
| RF50 | Lembrar do cliente entre atendimentos: resumo de cada atendimento que terminou e ficha com os fatos que duram, entregues à IA no atendimento seguinte, com busca de resumos mais antigos sob demanda. O resumo guarda o motivo da lista (RF53), que também vira a etiqueta da conversa. Sem CPF nem dados de pagamento | Execução (motor) | K05 |
| RF51 | Ligar a Cobrança que já roda no nexochat: usar a integração do IXC publicada pelo hub, fazer pelo gateway as ações com trava (gerar PIX, liberação de confiança, abrir chamado) e mandar seus eventos para o barramento | Nexochat e execução | Sem tela |
| RF52 | Criar na implantação a conta da empresa no nexochat, com o administrador e os times das equipes, ou vincular uma conta que já existe pelo ID, com teste de acesso. A criação roda na publicação e pode ser repetida sem duplicar a conta. Com mais de um servidor, o operador escolhe em qual. O hub cria um usuário de sistema na conta e manda ao administrador um e-mail de boas-vindas | Hub | T03, T19, T20 |
| RF53 | Manter os motivos de atendimento: lista padrão por ramo e motivos próprios da empresa, criados como etiquetas no nexochat na publicação e usados pela IA e pela equipe. Antes de criar um motivo, mostrar os de nome parecido. Etiquetas criadas fora da lista aparecem para juntar com um motivo, virar motivo ou ignorar | Hub; nexochat, grava no hub | T19, T21, K08 |
| RF54 | Entrar no painel com chave de acesso (passkey, digital ou desbloqueio do computador) como caminho principal, ou com e-mail, senha e código do app autenticador, com códigos de recuperação. Cinco senhas erradas seguidas bloqueiam o e-mail por 15 minutos e avisam o dono; a chave de acesso continua funcionando. A sessão expira depois de 12 horas sem uso e pode ser encerrada pelo servidor | Hub | T00 |
| RF55 | Biblioteca de habilidades: procedimentos curtos que a IA segue numa situação (quando usar, passo a passo, capacidades e ferramentas que exige), em três escopos: geral, do pacote ou da empresa. Cada habilidade tem versões e editar não muda a produção até publicar | Hub | T22, T23 |
| RF56 | Habilidades por empresa: ligar e desligar cada uma, escrever um ajuste por cima do procedimento sem perder as versões novas, fixar uma versão e, em último caso, copiar para a empresa. A que exige uma capacidade que nenhuma integração ativa oferece fica bloqueada, com o motivo, e volta sozinha quando a integração fica ok | Hub | T24 |
| RF57 | Usar habilidades no atendimento: o prompt leva só o catálogo (nome e quando usar) e a IA carrega o passo a passo pela ferramenta usar\_habilidade. Acima de 40 habilidades entra uma pré-seleção por semelhança com a mensagem. Cada uso vira evento com o resultado. O que a IA aprende numa empresa vira rascunho de habilidade só dela, que o operador revisa e pode promover ao pacote | Execução | T23, T24 |
| RF58 | Comparar duas empresas: mostrar só o que difere na configuração da IA (habilidades ligadas, ajustes, versões fixadas, persona, políticas e motivos próprios), ao lado do resultado de cada uma nos últimos 30 dias: atendimentos, quanto resolveu sem transferir e quanto transferiu | Hub | T25 |
| RF59 | Copiar de uma empresa para outra item por item, com revisão antes: avisar o que vai bloqueado por falta de integração, o que cita o nome da empresa de origem e o que é habilidade própria da origem. A cópia cai no rascunho do destino, só vale depois de publicar e pode ser desfeita, com registro de quem copiou, o quê e o valor anterior | Hub | T25, T26 |
| RF60 | Sugerir levar ao pacote o ajuste que se repete igual em três ou mais empresas. Promover é sempre uma ação de quem cuida do pacote, nunca automática | Hub | T22, T25 |
| RF61 | Jeito de conversar por empresa: tamanho máximo da resposta (padrão 300 caracteres), máximo de perguntas por mensagem (padrão 1), listas proibidas por padrão, uso de emoji e tratamento (você ou senhor). Vai para a produção na publicação | Hub | T27 |
| RF62 | Conferir toda resposta antes de enviar: passou do limite ou trouxe lista, volta para uma reescrita curta; falhou de novo, vira no máximo duas mensagens naturais. Cada reescrita vira evento, para mostrar que empresa ou habilidade produz texto longo | Execução | T27, T13 |
| RF63 | Mensagens prontas: catálogo de finalidades (PIX, segunda via, lembrete de consulta, retomar conversa) e, por empresa, o template aprovado de cada caixa de entrada para cada finalidade, com as variáveis ligadas aos dados e o status que a Meta devolve | Hub | T28 |
| RF64 | Enviar mensagem pronta: a IA ou outro produto chama enviar\_mensagem\_pronta(finalidade, dados) e o sistema escolhe o template da caixa, preenche e envia pela API do nexochat. O código PIX vai só no botão de copiar, nunca no texto, e aparece mascarado no registro. A mesma fatura não gera dois envios | Execução | K05 |
| RF65 | Janela de 24 horas do WhatsApp: dentro dela a IA responde em texto livre; fora dela só envia mensagem pronta. Se a finalidade não tem template aprovado naquela caixa, a IA não inventa mensagem: avisa e transfere, e o painel mostra a falta | Execução | T28, K05 |

T são telas do painel do Nexohub e K são telas novas dentro do nexochat. A lista completa está na seção Telas.

## Requisitos não funcionais

Os mais importantes são o RNF01, o RNF05 e o RNF14: a IA roda fora do chat, a regra de negócio vira configuração aplicada em código, e o atendimento não depende do hub.

| ID | Requisito | Detalhe |
| --- | --- | --- |
| RNF01 | Serviço separado | O Atendimento por IA roda fora do nexochat, como serviço da execução, recebe as conversas pelo serviço de fluxos e responde pela API do nexochat. Nenhum agente roda dentro do Chatwoot. |
| RNF02 | Isolamento de falha | Se a IA cair, o nexochat continua funcionando e as conversas novas vão para a fila humana. |
| RNF03 | Fila própria | Chamadas de IA têm fila e workers próprios, fora do Sidekiq do chat. |
| RNF04 | Multiempresa | Dados, base de conhecimento, credenciais e memória de conversa isolados por empresa. Uma empresa nunca lê dado de outra. |
| RNF05 | Regra em código | Roteamento e políticas são aplicados pelo motor. As pré-condições de cada ação ficam na capacidade, no gateway, e valem para qualquer produto. O prompt guarda só o jeito de conversar. |
| RNF06 | Fonte da verdade | Pacote, configuração e fluxos ficam versionados no hub. A execução só tem cópias das versões publicadas. As telas são editores do hub, e toda publicação pode ser desfeita. |
| RNF07 | Credenciais | Credenciais de ERP, agenda e WhatsApp ficam cifradas, nunca em texto no manifesto. |
| RNF08 | Rastreabilidade | Cada atendimento registra eventos: etapa, ferramenta chamada, transferência com motivo, finalização e custo. Os relatórios leem esses eventos, sem deduzir. |
| RNF09 | Fork enxuto | No nexochat, mudanças só em custom/ e nas telas novas, para continuar puxando versões do Chatwoot. |
| RNF10 | Licença | Nada do diretório enterprise/ (Captain) em produção sem licença da Chatwoot. O aprendizado é construído do zero. |
| RNF11 | Privacidade | Aprendizado sempre passa por aprovação humana. Dado pessoal ou de saúde nunca entra na base de conhecimento. CPF e dados de pagamento nunca entram nos resumos nem na ficha do cliente. |
| RNF12 | Conformidade com o decreto do SAC | As travas legais da seção Fluxo do cliente não podem ser desligadas em empresa de setor regulado, nem pelo administrador nem pelo operador. Toda mudança nelas fica registrada. |
| RNF13 | Fluxo independente da IA | O fluxo roda no serviço de fluxos, separado da IA. Com a IA fora do ar ou sem IA contratada, ele funciona e manda para a fila humana o que iria para a IA. |
| RNF14 | Atendimento independente do hub | Nenhuma mensagem passa pelo hub. Com o hub fora do ar, a execução segue atendendo com a última versão publicada. Só não dá para mudar configuração até ele voltar. |
| RNF15 | Telas do cliente no celular e acessíveis | As telas K e C funcionam no navegador do celular a partir de 390 px (funil uma etapa por vez, painel do agente em folha que sobe de baixo). O app oficial do Chatwoot não mostra telas próprias, então o celular usa o nexochat pelo navegador. Texto com contraste mínimo de 4,5:1 e área clicável de pelo menos 32 px, com as cores vindas das variáveis do Figma. |

## Casos de uso

São 13 casos de uso em quatro grupos. Os requisitos do hub de produtos e dos blocos de sistema (RF39 a RF46) entram nos casos UC01, UC04, UC05 e UC13.

### Implantação

UC01 Implantar empresa (RF01 a RF07)

| Item | Descrição |
| --- | --- |
| Ator | Operador |
| Pré-condição | Existe um pacote publicado para o ramo da empresa. A conta no nexochat pode ser criada na própria implantação |
| Fluxo principal | 1. Na lista de empresas, escolhe Nova implantação. 2. Escolhe os produtos e o pacote (ex.: Atendimento por IA e Agendamento, pacote Clínica odontológica). 3. Preenche os dados comuns: endereços, horários, feriados e equipes. 4. Conecta os sistemas que os produtos exigem. 5. Segue os passos de cada produto contratado. No Atendimento por IA, sobe a base de conhecimento, define os atendentes virtuais e liga ou desliga os cenários opcionais. 6. Testa no simulador. 7. Publica, e o hub manda a versão para a execução. |
| Fluxos alternativos | Integração obrigatória falhou: o sistema mostra o erro e não deixa publicar. Simulador encontrou erro: o operador corrige e testa de novo. Sai no meio: a implantação fica salva como rascunho. No passo Configurar produtos, o seletor só lista os produtos contratados: empresa sem IA não vê Conhecimento, Atendentes e cenários nem o simulador, e empresa com Chatbot de fluxos vê o Fluxo inicial (T17). Sem IA, o teste fica para o simulador do fluxo no nexochat. Criar a conta no nexochat falhou: a publicação para nesse item, mostra o erro e pode ser repetida sem criar outra conta. |
| Pós-condição | Versão 1 publicada e confirmada pela execução, o serviço de fluxos ligado como Agent Bot no nexochat e o fluxo modelo do ramo publicado. |

UC02 Publicar e voltar versão (RF08)

| Item | Descrição |
| --- | --- |
| Ator | Operador |
| Pré-condição | Empresa implantada |
| Fluxo principal | 1. Abre o histórico da empresa. 2. Vê as versões com quem publicou e o que mudou. 3. Escolhe uma versão anterior e confirma. 4. O hub manda essa versão de novo para a execução, que passa a usá-la. |
| Fluxo alternativo | Não confirma: nada muda. |
| Pós-condição | Conversas novas usam a versão escolhida. Conversas em andamento terminam na versão em que começaram. |

UC03 Ajustar empresa fora do padrão (RF09)

| Item | Descrição |
| --- | --- |
| Ator | Operador |
| Pré-condição | Empresa implantada |
| Fluxo principal | 1. Abre o detalhe da empresa, aba Avançado. 2. Escolhe a regra do pacote a sobrescrever. 3. Altera só para essa empresa. 4. Testa e publica. |
| Fluxo alternativo | O pacote ganha uma versão nova: o sistema avisa que a empresa tem ajustes próprios e mostra a diferença. |
| Pós-condição | Empresa marcada como personalizada na lista. |

### Pacotes e conectores

UC04 Criar pacote de vertical (RF10 a RF15)

| Item | Descrição |
| --- | --- |
| Ator | Operador |
| Pré-condição | Os conectores que o ramo precisa existem no catálogo |
| Fluxo principal | 1. No catálogo de pacotes, escolhe Novo pacote ou duplica um existente. 2. Define as etapas e a tabela de roteamento. 3. Escolhe as capacidades usadas (ex.: ver disponibilidade, agendar) e ajusta as travas de cada uma. 4. Define políticas e escreve os cenários. 5. Marca o que a empresa pode ligar e desligar e monta os modelos de fluxo do chatbot. 6. Roda os testes de conversa. 7. Publica o pacote. |
| Fluxos alternativos | Teste de conversa falhou: não publica. Capacidade sem conector: o sistema avisa que falta um conector. |
| Pós-condição | Pacote disponível para novas implantações. Empresas existentes só mudam de versão quando o operador atualiza. |

### Atendimento

UC05 Atender mensagem (RF16 a RF20)

| Item | Descrição |
| --- | --- |
| Ator | Cliente final e Motor |
| Pré-condição | Empresa publicada, IA ligada e o fluxo do cliente entregou a conversa para a IA |
| Fluxo principal | 1. O cliente manda mensagem no WhatsApp. 2. O fluxo do cliente entrega a conversa e o serviço de fluxos repassa ao Atendimento por IA. 3. O motor identifica a empresa, agrupa mensagens seguidas e converte áudio, imagem e PDF. 4. Monta o contexto do cliente. 5. Escolhe a etapa pela tabela de roteamento. 6. O agente conversa e chama ferramentas, com as pré-condições aplicadas. 7. Resolve, pergunta se precisa de mais algo e finaliza com protocolo. |
| Fluxos alternativos | Pedido de humano, irritação ou falha de ferramenta: transfere para a equipe com resumo e motivo. Fora do horário: segue a política do pacote (registrar retorno, por exemplo), sem barrar o pedido de pessoa no horário que o decreto exige. IA pausada ou fora do ar: a conversa vai direto para a fila humana. Hub fora do ar: nada muda, a execução segue com a última versão publicada. Pré-condição não cumprida: o motor bloqueia a ferramenta e o agente segue o cenário. |
| Pós-condição | Conversa finalizada ou com uma equipe humana, e os eventos registrados. |

UC06 Monitorar operação (RF21)

| Item | Descrição |
| --- | --- |
| Ator | Operador |
| Pré-condição | Pelo menos uma empresa publicada |
| Fluxo principal | 1. Abre o monitoramento. 2. Vê falhas, volume e custo por empresa. 3. Abre uma falha e vai direto para a conversa no nexochat. |
| Fluxo alternativo | Taxa de falha acima do normal: a empresa aparece em destaque na lista. |
| Pós-condição | Operador sabe o que está quebrado e onde. |

UC12 Transferir entre setores (RF28, RF29, RF31)

| Item | Descrição |
| --- | --- |
| Ator | Motor |
| Pré-condição | Atendimento em andamento numa etapa com agente virtual |
| Fluxo principal | 1. O agente percebe que o assunto é de outro setor e chama transferir com destino, motivo e resumo. 2. O motor confere se o destino é permitido, as pré-condições e o limite de transferências. 3. Monta o cartão de passagem. 4. Destino virtual: carrega a etapa, sorteia ou reaproveita o nome da persona do setor, e o novo agente se apresenta já com o assunto. 5. Registra o evento. |
| Fluxos alternativos | Destino humano: atribui ao atendente online com menos carga da equipe mapeada, com nota, etiqueta e prioridade, e a IA para de responder. Ninguém online ou fora do horário: segue a política do pacote. Destino não permitido ou limite atingido: o motor recusa e explica ao agente; passado o limite, vai para humano. Humano devolve a conversa: o agente retoma pelo cartão. |
| Pós-condição | Conversa no novo setor, sem o cliente repetir o que já disse. |

### Cliente no nexochat

UC07 Manter base de conhecimento (RF22)

| Item | Descrição |
| --- | --- |
| Ator | Administrador da empresa |
| Pré-condição | Empresa publicada |
| Fluxo principal | 1. No nexochat, abre Base de conhecimento. 2. Cria, edita ou remove uma pergunta ou documento. 3. Salva. 4. O hub indexa o conteúdo e publica para a execução. |
| Fluxo alternativo | Documento ilegível ou vazio: o sistema mostra o erro e não salva. |
| Pós-condição | O agente já usa o conteúdo novo. |

UC08 Aprovar aprendizado (RF23)

| Item | Descrição |
| --- | --- |
| Ator | Administrador da empresa |
| Pré-condição | Existem perguntas sem resposta ou sugestões geradas pelas conversas |
| Fluxo principal | 1. Abre Aprendizado. 2. Vê a pergunta, quantas vezes apareceu e a conversa de origem. 3. Escreve ou corrige a resposta. 4. Aprova. |
| Fluxos alternativos | Descarta a sugestão: ela não volta a aparecer. Sugestão com dado pessoal: o sistema bloqueia a aprovação. |
| Pós-condição | A resposta aprovada entra na base de conhecimento. |

UC09 Pausar a IA (RF24)

| Item | Descrição |
| --- | --- |
| Ator | Administrador da empresa |
| Pré-condição | Empresa publicada |
| Fluxo principal | 1. Abre Atendimento por IA. 2. Desliga a IA. 3. Confirma. |
| Fluxo alternativo | Não confirma: nada muda. |
| Pós-condição | Conversas novas vão para a fila humana até ligar de novo. |

UC10 Editar horários e feriados (RF24)

| Item | Descrição |
| --- | --- |
| Ator | Administrador da empresa |
| Pré-condição | Empresa publicada |
| Fluxo principal | 1. Abre Atendimento por IA, aba Horários. 2. Altera horário por setor ou adiciona um feriado. 3. Salva. |
| Fluxo alternativo | Horário inválido (fim antes do início): mostra o erro e não salva. |
| Pós-condição | O hub publica e o motor passa a usar o horário novo nas políticas de fora do horário. O chatbot e os outros produtos leem o mesmo horário. |

UC11 Acompanhar resultados (RF25, RF26)

| Item | Descrição |
| --- | --- |
| Ator | Administrador da empresa ou Atendente |
| Pré-condição | Conversas atendidas pela IA no período |
| Fluxo principal | 1. Abre Resultados da IA e escolhe o período. 2. Vê resolvidas pela IA, transferidas, motivos e satisfação. 3. Abre uma conversa e vê, no painel lateral, as etapas, ferramentas e o motivo da transferência. |
| Fluxo alternativo | Sem conversas no período: mostra o estado vazio. |
| Pós-condição | Resultado exibido, lido dos eventos do motor. |

UC13 Montar e publicar o fluxo (RF32 a RF36)

| Item | Descrição |
| --- | --- |
| Ator | Administrador da empresa |
| Pré-condição | Empresa com pelo menos uma caixa de entrada no nexochat |
| Fluxo principal | 1. Abre Fluxos e cria ou edita um fluxo. 2. Arrasta blocos e liga as setas. 3. Testa no simulador. 4. Clica em Publicar. 5. O sistema confere as travas legais. 6. Tudo certo: o hub guarda a versão nova e manda para o serviço de fluxos. |
| Fluxos alternativos | Falta uma trava: mostra a lista do que falta, não publica, e cada item leva ao bloco. Bloco Entregar para a IA de um setor não contratado, ou bloco de sistema sem o conector conectado: aparece desabilitado. Empresa sem IA: o editor esconde os blocos de IA. |
| Pós-condição | Conversas novas seguem a versão publicada. As que estavam em andamento terminam na versão anterior. |

## Telas

São 37 telas: 29 no painel do Nexohub (só o operador vê) e 8 dentro do nexochat (o cliente vê). O painel é uma casca com as telas do hub e um módulo por produto, e a coluna Parte diz de quem é cada uma. O assistente de implantação tem sempre cinco passos: Produtos e ramo (T02), Dados (T03), Integrações (T04), Configurar produtos e Revisar e publicar. No passo Configurar produtos, um seletor mostra um produto contratado por vez, com os passos que ele registrou: o Atendimento por IA traz T05, T06 e T07, e o Chatbot de fluxos traz T17. Produto novo entra no seletor, sem aumentar a barra de passos.

| Código | Tela | Parte | O que mostra | Requisitos |
| --- | --- | --- | --- | --- |
| T00 | Entrar | Hub | Chave de acesso em primeiro, e-mail e senha como alternativa, depois o código de 6 números (cola o código inteiro e entra sozinho no sexto número). O mosaico de módulos ao lado encaixa uma peça a cada etapa concluída e marca em vermelho quando o acesso é bloqueado | RF54 |
| T01 | Empresas | Hub | Lista com vertical, produtos, versão publicada, IA ligada, taxa de falha e botão Nova implantação | RF01 |
| T02 | Implantação: produtos e ramo | Hub | Produtos montados a partir do catálogo, com busca, categorias e o que cada um pede, e os pacotes de ramo com busca. Produto ou ramo novo aparece sem mudar a tela | RF02, RF40 |
| T03 | Implantação: dados da empresa | Hub | Conta no nexochat (criar nova ou vincular uma existente), nome, endereços, horários por setor, feriados e equipes, que servem a todos os produtos | RF03, RF52 |
| T04 | Implantação: integrações | Hub | Sistemas exigidos pelos produtos contratados, cada um com estado conectado ou pendente e servindo a todos os produtos | RF04, RF41 |
| T05 | Implantação: conhecimento | Módulo da IA | Upload de documentos e perguntas frequentes iniciais | RF05 |
| T06 | Implantação: atendimento por IA | Módulo da IA | Atendente virtual de cada setor (nome fixo ou sorteado, tom, apresentação), chaves dos cenários opcionais e pontos de escolha (ex.: lead vai para o CRM ou para humano) | RF06, RF27, RF30 |
| T07 | Simulador | Módulo da IA | Chat de teste ao lado do rastro do motor: etapa, ferramentas, regras aplicadas | RF07, RF14 |
| T08 | Versões | Hub | Histórico de publicações com autor, diferença, se a execução já confirmou, e botão Voltar para esta | RF08, RF47 |
| T09 | Pacotes | Módulo da IA | Lista de verticais com versão e número de empresas | RF10 |
| T10 | Pacote: etapas e roteamento | Módulo da IA | Etapas do pacote, a tabela situação, condição, destino e as abas Transferências (quem passa para quem, limite) e Modelos de fluxo | RF11, RF28 |
| T11 | Pacote: capacidades, políticas e cenários | Módulo da IA | Capacidades com pré-condições, políticas de horário e proibições, texto de cada cenário | RF12, RF13 |
| T12 | Catálogo de integrações | Hub | Integrações disponíveis, com busca e filtro por tipo, as capacidades de cada uma e os produtos que usam | RF15 |
| T13 | Monitoramento | Hub | Falhas, volume e custo por empresa, com link para a conversa | RF21 |
| T14 | Empresa: detalhe | Hub, com a aba Avançado do módulo da IA | Resumo da empresa e aba Avançado para sobrescrever regras do pacote | RF09 |
| T16 | Empresa: aba Produtos | Hub | Só os produtos contratados ou em teste, com plano e status, e quais eventos estão ligados entre eles. O catálogo completo abre em Contratar produto | RF39, RF42 |
| T17 | Implantação: fluxo inicial | Módulo do Chatbot | Modelos de fluxo do pacote do ramo, com os que pedem um conector não conectado desabilitados, e a prévia dos blocos do modelo escolhido | RF46, RF48 |
| T18 | Configurações: provedores e modelos | Hub | Modelo padrão de cada tarefa (responder, classificar, resumir, anexos, embeddings), provedor reserva e as chaves de cada provedor | RF49 |
| T19 | Implantação: revisar e publicar | Hub | O que será feito ao publicar, agrupado por nexochat, integrações e cada produto contratado, com o estado de cada item e a checagem final. Cada produto acrescenta os próprios itens | RF47, RF52 |
| T20 | Configurações: servidores do nexochat | Hub | Servidores onde o hub cria ou vincula contas, com endereço, número de contas, qual é o padrão e teste de conexão. Com um servidor só, a implantação não pergunta o servidor | RF52 |
| T21 | Configurações: motivos por ramo | Hub | Motivos padrão de cada ramo, agrupados por setor, com a etiqueta, quantas empresas usam e quantas etiquetas fora da lista esperam revisão | RF53 |
| T22 | Habilidades | Hub | Biblioteca com busca e filtros por escopo, pacote e capacidade. Mostra a versão publicada de cada habilidade, quantas empresas usam e quanto ela resolve sem transferir. Avisa quando o mesmo ajuste se repete em três ou mais empresas | RF55, RF60 |
| T23 | Editar habilidade | Hub | Quando usar, passo a passo, capacidades e ferramentas, com teste numa conversa simulada antes de publicar e histórico de versões | RF55, RF57 |
| T24 | Habilidades da empresa | Hub | Aba da configuração da IA: o que a IA dessa empresa sabe fazer, com ligar e desligar, ajuste por cima, bloqueadas com a integração que falta e rascunhos vindos do aprendizado | RF56, RF57 |
| T25 | Comparar empresas | Hub | Duas empresas lado a lado com o resultado de cada uma no topo e só as diferenças abaixo, agrupadas por tipo, com caixa para marcar o que copiar e o aviso de cada item | RF58, RF59, RF60 |
| T26 | Revisar cópia | Hub | Antes e depois de cada item marcado, com o texto que cita a origem já aberto para editar, o que vai bloqueado e o botão de copiar para o rascunho. Depois mostra o histórico de cópias com desfazer | RF59 |
| T27 | Jeito de conversar | Hub | Aba da configuração da IA com os limites da empresa, um exemplo de resposta antes e depois da conferência e quantas respostas foram reescritas nos últimos 30 dias | RF61, RF62 |
| T28 | Mensagens prontas | Hub | Finalidades nas linhas e caixas de entrada nas colunas, com o template de cada cruzamento e o status na Meta. Ao abrir um, mostra a prévia com as variáveis e o botão | RF63, RF65 |
| K01 | Base de conhecimento | Nexochat, grava no hub | Documentos e perguntas frequentes da empresa, com editar e remover | RF22 |
| K02 | Aprendizado | Nexochat, grava no hub | Perguntas sem resposta e sugestões, com aprovar, editar e descartar | RF23 |
| K03 | Atendimento por IA | Nexochat, grava no hub | Chave liga e desliga, horários por setor e feriados | RF24 |
| K04 | Resultados da IA | Nexochat, lê do hub | Resolvidas pela IA, transferidas, motivos e satisfação por período | RF25 |
| K05 | Painel do agente na conversa | Nexochat, fala com a execução | Na sidebar nativa do Chatwoot, nesta ordem: contato com o atalho da Cobrança (se contratada), seção Agente de IA (etapas, ferramentas, motivo da transferência, custo e botão Devolver para a IA), seção Memória do cliente (ficha e últimos atendimentos) e depois as seções nativas, fechadas | RF26, RF31, RF50 |
| K06 | Fluxos | Nexochat, grava no hub | Editor visual com a paleta de blocos, a área de desenho, as propriedades do bloco selecionado, o simulador e as versões | RF32 a RF34, RF36 |
| K07 | Publicar fluxo | Nexochat, publicado pelo hub | Checagem das travas legais e dos conectores exigidos pelos blocos, com o que passou, o que falta e o atalho para corrigir | RF35, RF36 |
| K08 | Motivos de atendimento | Nexochat, grava no hub | Motivos da empresa com uso no mês, pedido de motivo novo com aviso de nome parecido, e as etiquetas fora da lista para juntar, virar motivo ou ignorar | RF53 |

No nexochat, K01 e K02 podem reaproveitar o visual das telas do Capitão (Documentos e FAQs), que ficam fora de enterprise/, e K04 evolui o relatório Robô e humano que já existe no fork.

## Glossário

| Termo | Significado |
| --- | --- |
| Nexohub | O hub: onde se implanta e administra cada empresa e cada produto, e de onde as versões são publicadas. Não atende mensagem nenhuma |
| Execução | Os serviços que atendem, ao lado do nexochat: serviço de fluxos, Atendimento por IA, gateway, barramento e conectores. Só leem o que o hub publicou |
| Módulo | A parte de um produto que mora no hub: telas, rascunho, validação e publicação. A outra parte roda na execução |
| Publicação | Mandar uma versão do hub para a execução. Só vale como aplicada quando todos os serviços confirmaram |
| Motor | Código genérico que executa etapas, avalia condições, chama ferramentas, transfere e finaliza. Não conhece nenhum ramo |
| Pacote | Modelo de um ramo (provedor, clínica). Traz etapas, roteamento, capacidades com travas, políticas, cenários e modelos de fluxo prontos |
| Configuração | O que é de uma empresa: dados comuns no hub (horários, equipes, integrações) e as escolhas de cada produto |
| Manifesto | O arquivo versionado que junta pacote, dados comuns e configuração da IA de uma empresa. É montado no hub e é o que o motor lê |
| Etapa | Uma parte do atendimento com um objetivo (triagem, suporte, agendamento). Equivale a um agente do Maestro |
| Roteamento | Tabela situação, condição, destino que decide para qual etapa ou equipe a conversa vai |
| Capacidade | Uma ação que qualquer produto pode pedir, seja o agente de IA, um bloco do chatbot ou o CRM (buscar faturas, marcar horário), sem saber qual sistema atende |
| Conector | O tradutor entre uma capacidade e um sistema real (IXC, Google Agenda). Pode ser um servidor MCP |
| Integração | O acesso de uma empresa a um sistema que ela já usa (IXC, Google Agenda). É configurada uma vez no hub e serve a todos os produtos. Nas telas é "integração"; no código, é uma conexão a um conector |
| Motivo de atendimento | Por que o cliente entrou em contato (ex.: segunda via de fatura). Cada motivo é uma etiqueta no nexochat e uma linha nos relatórios. A lista vem do ramo e a empresa pode acrescentar os seus |
| Gateway de conectores | Serviço da execução que recebe o pedido de uma capacidade, aplica as travas e chama o conector da empresa |
| Pré-condição | Trava da capacidade, aplicada pelo gateway antes de qualquer produto executar a ação: antes de X fazer Y, máximo por atendimento, exige confirmação |
| Política | Regra geral do atendimento: horário, o que fazer fora dele, ações proibidas, limite de texto |
| Cenário | Texto curto que ensina o agente a conduzir um assunto. É a única parte que continua sendo prompt |
| Habilidade | Procedimento curto que a IA carrega quando precisa (consultar sinal, remarcar consulta). Vale para todas as empresas, para um pacote ou para uma empresa só, e some sozinha onde falta a integração que ela exige |
| Contexto do cliente | Dados calculados antes do agente falar: contatos recentes, chamados abertos, situação financeira, mais a ficha do cliente e os resumos dos últimos atendimentos |
| Aprendizado | Sugestões tiradas das conversas que só entram na base depois de aprovadas no nexochat |
| Agent Bot | Recurso nativo do Chatwoot que manda cada mensagem para um serviço externo e recebe a resposta. Aqui, quem recebe é o serviço de fluxos |
| Simulador | Chat de teste que mostra a resposta e o rastro do motor antes de publicar |
| Persona | O atendente virtual de um setor numa empresa: nome fixo ou sorteado, tom, frase de apresentação e voz |
| Cartão de passagem | Resumo entregue a quem recebe uma transferência: cliente, contrato, assunto, o que já foi feito, o que falta e como o cliente está |
| Ponto de escolha | Lugar do pacote onde cada empresa escolhe entre opções, como mandar o lead para o CRM ou para um humano. Opções que exigem uma capacidade só aparecem se a empresa tiver o conector |
| Fluxo | O caminho de entrada que o cliente monta no nexochat com blocos. Decide o que é menu, o que vai para humano e o que vai para a IA |
| Serviço de fluxos | O serviço da execução que roda o fluxo do cliente e repassa para o Atendimento por IA o que é da IA. É também o produto Chatbot de fluxos |
| Modelo de fluxo | Fluxo pronto que vem no pacote do ramo, ponto de partida do chatbot da empresa |
| Entregar para a IA | O bloco onde termina a parte do cliente e começa a do Atendimento por IA. Leva junto o cartão de passagem |
| Trava legal | Regra do decreto do SAC que o sistema aplica sozinho e que ninguém desliga em setor regulado |
| Produto | Algo que a empresa contrata: Atendimento por IA, Chatbot de fluxos, CRM, Cobrança, Agendamento, Campanhas e pesquisas |
| Assinatura | O registro de que uma empresa contratou um produto, com plano e status |
| Evento | Aviso de que algo aconteceu num produto (lead qualificado, pagamento recebido), entregue pelo barramento aos produtos que assinam e ao hub |
| Barramento | Serviço da execução que entrega os eventos entre produtos, mesmo com o hub fora do ar |
