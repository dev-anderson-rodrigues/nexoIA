# Painel

Atualizado em 18/12/2026, versão 0.1.0 de `@nexoia/painel`.

O painel é o app em `apps/painel`. Hoje ele roda inteiro sobre uma simulação que segue os contratos de `packages/contratos`, então dá para usar e testar sem backend. Quando o motor existir, basta desligar a simulação.

## Rodando

```sh
pnpm install
pnpm dev
```

Abre em `http://localhost:5174`. As variáveis ficam em `apps/painel/.env` (modelo em `.env.example`):

| Variável         | Padrão                  | Para quê                                                     |
| ---------------- | ----------------------- | ------------------------------------------------------------ |
| `VITE_SIMULACAO` | `true` em dev, `false` no build de produção | `false` liga o painel no backend de verdade. No build de produção a simulação só liga com `true` explícito |
| `VITE_API_URL`   | `http://localhost:3333` | Endereço do motor. O WebSocket usa o mesmo endereço com `ws` |
| `VITE_TOKEN` | vazio | Token usado contra o backend real enquanto a tela de entrada não existe. Só vale em desenvolvimento: o build de produção ignora essa variável |
| `VITE_HISTORICO` | vazio | `hash` usa rotas com `#/operacao`, para hospedar o build como site estático sem regra de redirecionamento no servidor |

## Stack

React 19, Vite 7, TypeScript, TanStack Router (rotas em código) e TanStack Query, Tailwind 4 com os tokens do painel, componentes no padrão shadcn (`class-variance-authority`), fontes Geist servidas pelo próprio app. Testes com Vitest e Testing Library.

## Organização

```
apps/painel/src
  app/            casca, rotas, provedores e montagem dos serviços
  api/            transporte HTTP, cliente tipado e chaves das consultas
  tempo-real/     canal de eventos (WebSocket com reconexão) e hooks
  simulacao/      motor simulado, transporte e canal simulados
  telas/          uma pasta por área (operacao, configuracao)
  ui/             componentes e formatos reutilizáveis
```

A regra é que tela nenhuma fala com `fetch` ou `WebSocket`. Ela usa `useServicos()`, que entrega:

- `api`: o cliente tipado, criado sobre um `Transporte`. Existe o `transporteHttp` e o `transporteSimulado`; os dois respeitam o mesmo contrato.
- `canal`: o `CanalEventos`, com `canalWebSocket` e `canalSimulado`.
- `simulacao`: se está em modo simulado, para a etiqueta "Dados simulados".

Trocar simulação por backend real é `VITE_SIMULACAO=false` e um `VITE_TOKEN` válido. O token vai no `Authorization` das chamadas HTTP e no subprotocolo do WebSocket. Nenhuma tela muda. A tela de entrada, que vai fornecer o token de verdade, ainda não existe. Quando existir, depois de renovar o token ela precisa chamar `canal.iniciar()` de novo, porque um fechamento 4401 deixa o canal parado.

## Como os dados chegam

1. A tela pede os dados com TanStack Query (`chaves.ts` concentra as chaves).
2. O cliente valida o corpo antes de enviar e a resposta ao receber. As chamadas passam o `signal` do TanStack Query e têm limite de 15 s.
3. O canal de tempo real recebe eventos, descarta os repetidos pelo `id` e avisa a casca.
4. A casca recarrega os panoramas no máximo uma vez a cada 2,5 s, e tudo da operação sempre que o socket volta depois de cair.

Erros que o cliente gera sozinho, além dos que vêm do servidor (`docs/contratos.md`):

| Código              | Quando                                                        |
| ------------------- | ------------------------------------------------------------- |
| `corpo_invalido`    | O painel tentou enviar algo fora do contrato. Nada é enviado. |
| `resposta_invalida` | O servidor respondeu fora do contrato                         |
| `sem_conexao`       | A requisição nem chegou ao servidor                           |
| `tempo_esgotado`    | Passou de 15 s sem resposta                                   |
| `erro_desconhecido` | Status de erro sem o corpo padrão (por exemplo HTML de proxy) |

## Simulação

`MotorSimulado` reproduz o comportamento que o backend vai ter: fila, triagem, setores, atendentes com capacidade, transferência para humano, webhooks repetidos ignorados, custo por modelo e configuração versionada com `Idempotency-Key`. Ele aceita um gerador aleatório com semente, então os testes são determinísticos.

O transporte e o canal simulados também aplicam as regras de acesso: com papel `empresa`, só a empresa do token aparece, inclusive nos eventos, `custo` e `modelo` vêm `null`, e rotas de operador devolvem 403. A idempotência segue o contrato: chave por usuário e rota, corpo diferente com a mesma chave é recusado, e a memória de chaves e mensagens tem limite.

## Testes

```sh
pnpm --filter @nexoia/painel test
```

O painel lê `@nexoia/contratos` direto do código-fonte (condição `source` no Vite e no TypeScript), então não precisa compilar os contratos antes, nem para testar nem no `pnpm dev`.

Cobrem o cliente (contrato, erros, rede, tempo esgotado, cancelamento), o canal (token no subprotocolo, deduplicação, reconexão sem laço, códigos 4401 e 4403), o canal simulado (isolamento por empresa), o hook de tempo real em StrictMode, o motor simulado (idempotência, conflito de versão, paginação estável, versão dos atendimentos) e a navegação do app.

## Entregas

| Entrega | Conteúdo                                                        | Estado    |
| ------- | --------------------------------------------------------------- | --------- |
| F1      | Base, contratos, simulação, casca, números e configuração lida  | Feita     |
| F2      | Mapa da operação, barra de estados, lista virtualizada e log    | A fazer   |
| F3      | Operação por empresa, painel do setor e ficha do cliente        | A fazer   |
| F4      | Componente embutível com token                                  | A fazer   |
| F5      | Edição da configuração do produto com salvar por versão         | A fazer   |
| F6      | Estados de erro e reconexão, celular, acessibilidade e testes   | A fazer   |
