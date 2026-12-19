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
| Autenticação   | `Authorization: Bearer <token>`. O token diz o papel: `operador` (dono do produto) ou `empresa` (uma empresa só).           |
| Isolamento     | Com papel `empresa`, o servidor filtra tudo pela empresa do token. Pedir outra empresa devolve 404, nunca os dados.         |
| Campos ocultos | Para o papel `empresa`, `custo` vem `null` e `modelo` dos atendimentos vem `null`. O filtro é no servidor.                 |
| Paginação      | Por cursor opaco: `?limite=50&cursor=<valor>`. `limite` vai de 1 a 100, padrão 50. `proximoCursor: null` é a última página. |
| Idempotência   | Toda escrita exige `Idempotency-Key`. A mesma chave devolve a mesma resposta, sem repetir o efeito.                         |

### Erro padrão

Todo erro usa o mesmo corpo, schema `erroApi`:

```json
{ "codigo": "versao_desatualizada", "mensagem": "A configuração mudou desde que você abriu.", "detalhes": {} }
```

| Status | Código                   | Quando                                                     |
| ------ | ------------------------ | ---------------------------------------------------------- |
| 400    | `chave_ausente`          | Escrita sem `Idempotency-Key`                              |
| 401    | `nao_autenticado`        | Token ausente ou expirado                                  |
| 403    | `sem_permissao`          | Papel `empresa` numa rota de operador                      |
| 404    | `empresa_nao_encontrada` | Empresa não existe ou não pertence ao token                |
| 409    | `versao_desatualizada`   | `versaoBase` diferente da versão atual                     |
| 422    | `configuracao_invalida`  | Corpo fora do schema; `detalhes.problemas` lista os campos |

`mensagem` aparece para a pessoa, então vai em português e diz o que fazer. `codigo` é o que o código usa para decidir.

## Rotas

### `GET /v1/operacao/panorama`

Papel: operador. Schema: `panoramaOperador`.

Visão de todas as empresas: quantos atendimentos em cada estado, resolvidos no dia, custo de IA e webhooks repetidos.

```json
{
  "geradoEm": "2026-12-18T13:02:00.000Z",
  "empresas": [{ "id": "vale-fibra", "nome": "Vale Fibra", "ramo": "Provedor", "iaLigada": true, "ativos": 8 }],
  "contagens": { "fila": 1, "triagem": 3, "atendimento": 24, "humano": 1, "resolvido": 120 },
  "resolvidosHoje": 419,
  "custo": { "centavos": 548, "tokens": 84000 },
  "webhooksRepetidos": 6
}
```

`ativos` conta tudo que não está `resolvido`.

### `GET /v1/operacao/empresas/:empresaId`

Papel: operador ou a própria empresa. Schema: `panoramaEmpresa`.

Setores da empresa com as atendentes de cada um. `carga` é quantas conversas a atendente tem agora e `capacidade` o máximo.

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
      "criadoEm": "2026-12-18T13:00:00.000Z",
      "atualizadoEm": "2026-12-18T13:02:00.000Z"
    }
  ],
  "proximoCursor": "eyJ0IjoiMjAyNi0xMi0xOFQxMzowMDowMFoiLCJpZCI6IkFULTQ4MTEifQ",
  "total": 312
}
```

`setorId` é `null` enquanto a triagem não decidiu. `atendente` é `null` na fila, na triagem, com humano e depois de resolvido.

### `GET /v1/configuracao`

Papel: operador. Schema: `configuracaoVersionada`.

Configuração do produto, a que vale para todas as empresas, com a versão atual.

```json
{
  "versao": 14,
  "salvaEm": "2026-12-18T12:42:00.000Z",
  "salvaPor": "Anderson Rodrigues",
  "configuracao": {
    "provedores": [],
    "modelos": [],
    "politica": { "triagem": "gemini-flash", "padrao": "gemini-flash", "sensivel": "claude-sonnet", "resumo": "gemini-flash" },
    "gatilhosSensiveis": [],
    "ferramentas": [],
    "pacotes": [],
    "memoria": { "janelaMeses": 6, "periodoDetalheDias": 30, "tetoTokens": 1500, "reconstruirACada": 20 },
    "limites": { "conversasPorAtendente": 3, "atendentesPorSetor": 14, "workers": 8, "tempoLimiteSegundos": 30, "novasTentativas": 3 }
  }
}
```

O exemplo completo está em `configuracaoExemplo`.

### `PUT /v1/configuracao`

Papel: operador. Corpo: `salvarConfiguracao`. Resposta: `configuracaoVersionada`. Cabeçalho obrigatório: `Idempotency-Key`.

```json
{ "versaoBase": 14, "configuracao": { "...": "configuração inteira" } }
```

O servidor deve, nesta ordem:

1. Recusar com 400 se faltar `Idempotency-Key`.
2. Se a chave já foi usada, devolver a resposta guardada daquela chave, sem gravar nada.
3. Validar o corpo com `salvarConfiguracao`. Fora do schema, 422 com os problemas.
4. Comparar `versaoBase` com a versão atual dentro da mesma transação. Diferente, 409.
5. Gravar a versão `versaoBase + 1`, guardar a resposta pela chave e devolver.

As regras do schema que o banco também precisa garantir:

- todo modelo aponta para um provedor que existe;
- toda etapa da política usa um modelo com `disponivel: true`;
- `periodoDetalheDias` não passa da janela do resumo (`janelaMeses × 30`).

A configuração vai inteira em cada gravação, nunca em pedaços, para que duas pessoas editando ao mesmo tempo esbarrem no 409 em vez de uma apagar a outra.

## Tempo real

`WS /v1/operacao/eventos`, autenticado pelo mesmo token (na conexão, por `?token=` ou subprotocolo). Cada mensagem é um JSON que segue `eventoOperacao`.

Campos comuns a todo evento:

| Campo        | Significado                                                    |
| ------------ | -------------------------------------------------------------- |
| `id`         | Único por evento. O painel descarta um `id` que já viu.        |
| `tipo`       | Um dos tipos abaixo                                            |
| `empresaId`  | Empresa do evento. O papel `empresa` só recebe os da sua.     |
| `ocorridoEm` | Quando aconteceu                                               |
| `sequencia`  | Crescente por empresa, começando em 1                          |

| Tipo                     | Carrega                                         | Quando                                              |
| ------------------------ | ----------------------------------------------- | --------------------------------------------------- |
| `atendimento.criado`     | `atendimento` completo                          | Mensagem nova aceita pelo webhook                   |
| `atendimento.atualizado` | `atendimento` completo                          | Qualquer mudança: estado, setor, atendente, modelo  |
| `atendente.criado`       | `setorId` e `atendente`                         | Um setor ganhou uma atendente                       |
| `webhook.repetido`       | `mensagemId`                                    | Webhook descartado por idempotência                 |
| `ia.alterada`            | `setorId` (ou `null` para a empresa), `iaLigada`, `alteradoPor` | Comando de ligar ou desligar aplicado |

Garantias que o painel espera:

- **Pelo menos uma vez.** O servidor pode repetir um evento; o painel descarta pelo `id`.
- **Estado completo.** `atendimento.atualizado` traz o atendimento inteiro, não só o que mudou. Se chegar uma versão com `atualizadoEm` mais antigo que a que o painel já tem, ela é ignorada (`versaoMaisNova`).
- **Reconexão.** Ao cair, o painel tenta de novo com espera de 0,5 s, 1 s, 2 s e assim por diante, até 15 s. Ao voltar, ele recarrega os panoramas pela API, então o servidor não precisa reenviar o que se perdeu.
- **Filtro no servidor.** Um evento de outra empresa nunca sai pelo socket de uma empresa.

## Checklist para o backend

- [ ] Validar toda entrada com o schema da rota e toda saída antes de responder
- [ ] Ler papel e empresa do token; nunca confiar em `empresaId` vindo do cliente no papel `empresa`
- [ ] Esconder `custo` e `modelo` para o papel `empresa`
- [ ] Guardar a resposta de cada `Idempotency-Key` com prazo (24 h é suficiente)
- [ ] Gravar configuração com checagem de `versaoBase` na mesma transação
- [ ] Gerar `id` único e `sequencia` crescente por empresa para cada evento
- [ ] Mandar `atendimento.atualizado` com o atendimento completo
- [ ] Rodar os testes de `packages/contratos` e comparar respostas com `@nexoia/contratos/exemplos`
