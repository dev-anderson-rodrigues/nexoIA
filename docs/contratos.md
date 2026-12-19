# Contratos da API e do tempo real

Atualizado em 18/12/2026, versão 0.1.0 de `@nexoia/contratos`.

O painel e o motor conversam só pelo que está em `packages/contratos`. Cada rota e cada evento têm um schema Zod lá dentro, e os tipos TypeScript saem desses schemas. O painel valida toda resposta que recebe; se o backend devolver algo fora do contrato, a tela mostra erro em vez de quebrar em silêncio.

Para implementar o backend, use os mesmos schemas para validar entrada e saída:

```ts
import { rotas, salvarConfiguracao, panoramaOperador } from "@nexoia/contratos";

const corpo = salvarConfiguracao.parse(requisicao.body);
const resposta = panoramaOperador.parse(montarPanorama());
```

Os dados de exemplo usados pela simulação ficam em `@nexoia/contratos/exemplos` e servem também para testes do backend.

## Regras gerais

| Tema           | Regra                                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Prefixo        | Toda rota começa com `/v1`. Mudança incompatível cria `/v2`, a anterior continua até o painel migrar.                       |
| Formato        | JSON em UTF-8. Datas em ISO 8601 com fuso (`2026-12-18T13:02:00.000Z`). Dinheiro em centavos, inteiro.                      |
| Autenticação   | HTTP: `Authorization: Bearer <token>`. WebSocket: subprotocolo (veja Tempo real). O token diz o papel: `operador` ou `empresa`. |
| Isolamento     | Com papel `empresa`, o servidor filtra tudo pela empresa do token. Pedir outra empresa devolve 404, nunca os dados.         |
| Campos ocultos | Para o papel `empresa`, `custo` vem `null` e `modelo` dos atendimentos vem `null`. O filtro é no servidor.                 |
| Paginação      | Por cursor opaco, gerado pela posição do último item (não por número de página). `limite` de 1 a 100, padrão 50. `proximoCursor: null` é a última página. Cursor que o servidor não reconhece é 400. |
| Idempotência   | Toda escrita exige `Idempotency-Key`. A mesma chave com o mesmo corpo devolve a mesma resposta, sem repetir o efeito. Detalhes em `PUT /v1/configuracao`. |

### Erro padrão

Todo erro usa o mesmo corpo, schema `erroApi`:

```json
{ "codigo": "versao_desatualizada", "mensagem": "A configuração mudou desde que você abriu.", "detalhes": {} }
```

| Status | Código                    | Quando                                                                  |
| ------ | ------------------------- | ----------------------------------------------------------------------- |
| 400    | `consulta_invalida`       | Parâmetro de consulta fora do schema ou cursor inválido                 |
| 400    | `chave_ausente`           | Escrita sem `Idempotency-Key`                                           |
| 401    | `nao_autenticado`        | Token ausente ou expirado                                  |
| 403    | `sem_permissao`          | Papel `empresa` numa rota de operador                      |
| 404    | `empresa_nao_encontrada` | Empresa não existe ou não pertence ao token                |
| 409    | `versao_desatualizada`   | `versaoBase` diferente da versão atual                     |
| 409    | `requisicao_em_andamento` | Outra requisição com a mesma chave ainda está sendo processada        |
| 422    | `configuracao_invalida`  | Corpo fora do schema; `detalhes.problemas` lista os campos |
| 422    | `chave_reutilizada`       | A chave já foi usada com um corpo diferente                           |

`mensagem` aparece para a pessoa, então vai em português e diz o que fazer. `codigo` é o que o código usa para decidir. A lista fica em `codigosDeErro`.

## Rotas

### `GET /v1/operacao/panorama`

Papel: operador. Schema: `panoramaOperador`.

Visão de todas as empresas: quantos atendimentos em cada estado, resolvidos no dia, custo de IA e webhooks repetidos.

`empresas` traz no máximo 50 (`limiteEmpresasNoPanorama`), as com mais atendimentos ativos. `totalEmpresas` diz quantas existem; a lista completa vem de `GET /v1/operacao/empresas`. Contagens, resolvidos e custo somam todas as empresas, não só as 50.

```json
{
  "geradoEm": "2026-12-18T13:02:00.000Z",
  "empresas": [{ "id": "vale-fibra", "nome": "Vale Fibra", "ramo": "Provedor", "iaLigada": true, "ativos": 8 }],
  "totalEmpresas": 5,
  "contagens": { "fila": 1, "triagem": 3, "atendimento": 24, "humano": 1, "resolvido": 120 },
  "resolvidosHoje": 419,
  "custo": { "centavos": 548, "tokens": 84000 },
  "webhooksRepetidos": 6
}
```

`ativos` conta tudo que não está `resolvido`.

### `GET /v1/operacao/empresas`

Papel: operador. Consulta: `filtroEmpresas` (`busca`, `limite`, `cursor`). Resposta: `paginaEmpresas`.

Todas as empresas em ordem alfabética, por página. Serve para achar uma empresa que não está entre as 50 do panorama.

### `GET /v1/operacao/empresas/:empresaId`

Papel: operador ou a própria empresa. Schema: `panoramaEmpresa`.

Setores da empresa com as atendentes de cada um. `carga` é quantas conversas a atendente tem agora e `capacidade` o máximo. Todos os números são só dessa empresa. `resolvidosSemHumanoPct` é a parte dos atendimentos encerrados no dia que não passou por uma pessoa.

```json
{
  "geradoEm": "2026-12-18T13:02:00.000Z",
  "empresa": { "id": "vale-fibra", "nome": "Vale Fibra", "ramo": "Provedor", "iaLigada": true, "ativos": 8 },
  "setores": [
    {
      "id": "suporte",
      "nome": "Suporte técnico",
      "iaLigada": true,
      "ativos": 3,
      "atendentes": [{ "id": "a1", "nome": "Lara", "carga": 2, "capacidade": 3 }]
    }
  ],
  "contagens": { "fila": 0, "triagem": 1, "atendimento": 6, "humano": 1, "resolvido": 30 },
  "resolvidosHoje": 84,
  "resolvidosSemHumanoPct": 88,
  "custo": null
}
```

### `GET /v1/operacao/atendimentos`

Papel: operador ou empresa. Consulta: `filtroAtendimentos`. Resposta: `paginaAtendimentos`.

| Parâmetro   | Tipo   | Observação                                                  |
| ----------- | ------ | ----------------------------------------------------------- |
| `empresaId` | texto  | Ignorado no papel `empresa`, que sempre usa a do token      |
| `setorId`   | texto  | Opcional                                                    |
| `estado`    | texto  | `fila`, `triagem`, `atendimento`, `humano` ou `resolvido`   |
| `busca`     | texto  | Até 80 caracteres; procura em cliente, assunto e número     |
| `limite`    | número | 1 a 100, padrão 50                                          |
| `cursor`    | texto  | Valor de `proximoCursor` da página anterior                 |

Ordem: mais novos primeiro (`criadoEm` decrescente, depois `id`).

```json
{
  "itens": [
    {
      "id": "AT-4811",
      "empresaId": "vale-fibra",
      "setorId": "suporte",
      "cliente": { "nome": "Mariana Okamoto" },
      "assunto": "Internet caindo à noite",
      "estado": "atendimento",
      "atendente": { "id": "a1", "nome": "Lara" },
      "modelo": "gemini-flash",
      "versao": 3,
      "criadoEm": "2026-12-18T13:00:00.000Z",
      "atualizadoEm": "2026-12-18T13:02:00.000Z"
    }
  ],
  "proximoCursor": "JTVCJTIyMjAyNi0xMi0xOFQxMzowMDowMC4wMDBaJTIyJTJDJTIyQVQtNDgxMSUyMiU1RA",
  "total": 312
}
```

`setorId` é `null` enquanto a triagem não decidiu. `atendente` é `null` na fila, na triagem, com humano e depois de resolvido. `versao` começa em 1 e sobe a cada mudança do atendimento; é por ela que se sabe qual de duas cópias é a mais nova.

O cursor marca o último item entregue (`criadoEm` e `id`), então atendimentos que chegam entre uma página e outra não empurram itens repetidos para a página seguinte.

### `GET /v1/configuracao`

Papel: operador. Schema: `configuracaoVersionada`.

Configuração do produto, a que vale para todas as empresas, com a versão atual. A resposta tem duas partes:

- `configuracao`: o que se edita e volta inteiro no `PUT`;
- `uso`: números calculados pelo servidor, só para leitura (status de cada provedor, quantos agentes usam cada ferramenta, quantas empresas usam cada pacote). No `PUT`, o objeto de fora (`versaoBase` e `configuracao`) é estrito: mandar `uso` ou outro campo nesse nível devolve 422. Dentro de `configuracao`, campos que não existem no schema (por exemplo um `status` dentro de um provedor) são descartados na validação e nunca são gravados.

Trecho com um provedor e um modelo (o exemplo completo, válido no schema, está em `configuracaoExemplo`):

```json
{
  "versao": 14,
  "salvaEm": "2026-12-18T12:42:00.000Z",
  "salvaPor": "Anderson Rodrigues",
  "configuracao": {
    "provedores": [{ "id": "google", "nome": "Google AI", "tipo": "google" }],
    "modelos": [
      {
        "id": "gemini-flash",
        "nome": "Gemini Flash",
        "provedorId": "google",
        "uso": "Triagem, resumos e volume",
        "precoEntradaCentavos": 170,
        "precoSaidaCentavos": 1400,
        "disponivel": true
      }
    ],
    "politica": { "triagem": "gemini-flash", "padrao": "gemini-flash", "sensivel": "gemini-flash", "resumo": "gemini-flash" },
    "gatilhosSensiveis": ["Pedido de cancelamento"],
    "ferramentas": [],
    "pacotes": [],
    "memoria": { "janelaMeses": 6, "periodoDetalheDias": 30, "tetoTokens": 1500, "reconstruirACada": 20 },
    "limites": { "conversasPorAtendente": 3, "atendentesPorSetor": 14, "workers": 8, "tempoLimiteSegundos": 30, "novasTentativas": 3 }
  },
  "uso": {
    "provedores": { "google": { "status": "ativo" } },
    "ferramentas": {},
    "pacotes": {}
  }
}
```

Pacotes referenciam setores por `id` e ferramentas pelos ids do catálogo.

### `PUT /v1/configuracao`

Papel: operador. Corpo: `salvarConfiguracao`. Resposta: `configuracaoVersionada`. Cabeçalho obrigatório: `Idempotency-Key`.

```json
{ "versaoBase": 14, "configuracao": { "...": "configuração inteira" } }
```

A chave vale por usuário e por rota: o servidor guarda `(usuário, rota, chave)` com um hash do corpo e a resposta. O hash é calculado sobre o JSON do corpo serializado de forma canônica (chaves de objeto em ordem alfabética, sem espaços), para que o mesmo conteúdo em outra ordem não seja tratado como corpo diferente. O servidor deve, nesta ordem:

1. Recusar com 400 `chave_ausente` se faltar `Idempotency-Key`.
2. Procurar a chave. Se existir e já tiver resposta: mesmo hash de corpo devolve a resposta guardada, sem gravar nada; hash diferente devolve 422 `chave_reutilizada`. Se existir e ainda estiver em processamento, devolver 409 `requisicao_em_andamento`.
3. Reservar a chave com uma restrição única no banco, para que duas requisições simultâneas com a mesma chave não passem as duas.
4. Validar o corpo com `salvarConfiguracao`. Fora do schema, 422 `configuracao_invalida` com os problemas, e liberar a reserva.
5. Comparar `versaoBase` com a versão atual na mesma transação. Diferente, 409 `versao_desatualizada`, e liberar a reserva.
6. Gravar a versão `versaoBase + 1`, guardar hash e resposta na reserva e devolver.

As regras do schema que o banco também precisa garantir:

- ids não se repetem dentro de provedores, modelos, ferramentas e pacotes;
- todo modelo aponta para um provedor que existe;
- todo pacote usa ferramentas que existem;
- toda etapa da política usa um modelo com `disponivel: true`;
- `periodoDetalheDias` não passa da janela do resumo (`janelaMeses × 30`).

A configuração vai inteira em cada gravação, nunca em pedaços, para que duas pessoas editando ao mesmo tempo esbarrem no 409 em vez de uma apagar a outra.

## Tempo real

`WS /v1/operacao/eventos`. Cada mensagem é um JSON que segue `eventoOperacao`.

**Autenticação.** O token vai no cabeçalho `Sec-WebSocket-Protocol`, como segundo valor: `nexoia.v1, <token>`. O servidor confere o token e responde aceitando só `nexoia.v1`. O token nunca vai na URL, para não aparecer em log de proxy.

**Encerramento.** Se o token for inválido ou expirar, o servidor fecha com código `4401`; se o papel não puder ver aquilo, `4403` (`canalEventos.codigosDeEncerramento`). Com esses códigos o painel não tenta reconectar e mostra "desconectado". Qualquer outro fechamento leva à reconexão.

Campos comuns a todo evento:

| Campo        | Significado                                                    |
| ------------ | -------------------------------------------------------------- |
| `id`         | Único por evento. O painel descarta um `id` que já viu.        |
| `tipo`       | Um dos tipos abaixo                                            |
| `empresaId`  | Empresa do evento. O papel `empresa` só recebe os da sua.     |
| `ocorridoEm` | Quando aconteceu                                               |
| `sequencia`  | Crescente por empresa, começando em 1. Serve para diagnóstico; a ordem de um atendimento é dada por `atendimento.versao` |

| Tipo                     | Carrega                                         | Quando                                              |
| ------------------------ | ----------------------------------------------- | --------------------------------------------------- |
| `atendimento.criado`     | `atendimento` completo                          | Mensagem nova aceita pelo webhook                   |
| `atendimento.atualizado` | `atendimento` completo                          | Qualquer mudança: estado, setor, atendente, modelo  |
| `atendente.criado`       | `setorId` e `atendente`                         | Um setor ganhou uma atendente                       |
| `atendente.atualizado`   | `setorId` e `atendente` completo                | A carga da atendente mudou                          |
| `webhook.repetido`       | `mensagemId`                                    | Webhook descartado por idempotência                 |
| `ia.alterada`            | `setorId` (ou `null` para a empresa), `iaLigada`, `alteradoPor` | Comando de ligar ou desligar aplicado |

Garantias que o painel espera:

- **Pelo menos uma vez.** O servidor pode repetir um evento; o painel descarta pelo `id`.
- **Estado completo.** `atendimento.atualizado` traz o atendimento inteiro, com `versao` maior que a anterior. Quem aplica eventos no estado local descarta uma cópia com `versao` menor ou igual à que já tem (`versaoMaisNova`).
- **O que o painel faz hoje.** Na F1 o painel não aplica os eventos um a um: ao receber eventos, ele recarrega os panoramas pela API, no máximo uma vez a cada 2,5 s. A aplicação direta no cache, usando `versao`, entra com a lista de atendimentos da F2.
- **Reconexão.** Ao cair, o painel tenta de novo com espera de cerca de 0,5 s, 1 s, 2 s e assim por diante, até 15 s, com uma variação aleatória para os painéis não voltarem todos juntos. A espera só volta ao início depois de 5 s de conexão estável. Ao voltar, o painel recarrega tudo da operação pela API, então o servidor não precisa reenviar o que se perdeu.
- **Filtro no servidor.** Um evento de outra empresa nunca sai pelo socket de uma empresa.

## Checklist para o backend

- [ ] Validar toda entrada com o schema da rota e toda saída antes de responder
- [ ] Ler papel e empresa do token; nunca confiar em `empresaId` vindo do cliente no papel `empresa`
- [ ] Esconder `custo` e `modelo` para o papel `empresa`
- [ ] Guardar `(usuário, rota, chave)` com hash do corpo e resposta, por 24 h, reservando com restrição única
- [ ] Devolver 400 `consulta_invalida` para filtro ou cursor inválido
- [ ] Gravar configuração com checagem de `versaoBase` na mesma transação
- [ ] Gerar `id` único e `sequencia` crescente por empresa para cada evento, e subir `versao` do atendimento a cada mudança
- [ ] Ler o token do subprotocolo do WebSocket e fechar com 4401 ou 4403 quando não puder
- [ ] Mandar `atendimento.atualizado` com o atendimento completo
- [ ] Rodar os testes de `packages/contratos` e comparar respostas com `@nexoia/contratos/exemplos`
