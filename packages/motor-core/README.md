# @nexoia/motor-core

Regras do atendimento, sem banco, fila, HTTP nem modelo de IA. Recebe o manifesto publicado, o contexto do atendimento e as escolhas da empresa, e devolve decisões. Os serviços da execução chamam o motor e cuidam do resto.

## Roteamento

`rotear` percorre as regras do manifesto em ordem e devolve a primeira que vale: uma etapa, `humano` ou `humano:<fila>`. `setor_anterior` só vale quando existe um setor anterior; se não existir, a regra é pulada.

As condições enxergam o contexto e as escolhas da empresa em `escolha.<ponto>`. Escolhas sim/não viram verdadeiro ou falso, e as que a empresa não fez usam o padrão do pacote.

## Transferências

`transferir` monta o cartão de passagem só com os campos que o manifesto define e lista os que faltaram. Passou do limite de transferências entre setores, o atendimento vai para `depois_do_limite`. Ir para uma pessoa nunca é barrado pelo limite.

## Travas legais

`conferirAcao` recebe a ação que a IA ou o fluxo quer fazer e a situação do atendimento. Se a ação fere uma trava, devolve qual foi e a ação que deve ir no lugar:

| Trava                       | O que impede                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| `saida_para_pessoa`         | Qualquer ação que não seja transferir para uma pessoa depois que o cliente pediu uma               |
| `cancelamento_sem_barreira` | Mais ofertas de retenção que o máximo do pacote, ou qualquer oferta depois que o cliente confirmou |
| `sem_repetir`               | Perguntar o que já veio no cartão de passagem ou já foi informado                                  |
| `sem_encerrar_sozinho`      | Encerrar sem resolver com confirmação do cliente ou sem transferir                                 |

`pediuPessoa` reconhece o pedido sem ligar para acento ou maiúscula. Na dúvida ele prefere mandar para uma pessoa. `diasSemCoberturaHumana` confere se os horários dos times cobrem das 8h às 20h, e `comProtocolo` garante o protocolo na mensagem.

## Jeito de conversar

`prepararEnvio` confere a resposta contra os limites da empresa (tamanho, perguntas, listas, emoji e palavras proibidas) sem chamar modelo nenhum:

1. Passou: envia.
2. Falhou na primeira vez: pede reescrita.
3. Falhou de novo e o problema é só tamanho: divide nos pontos finais, até o máximo de mensagens.
4. Senão: devolve `falhou` e o serviço segue a política de falha do pacote.
