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
| `VITE_SIMULACAO` | `true`                  | `false` liga o painel no backend de verdade                  |
| `VITE_API_URL`   | `http://localhost:3333` | Endereço do motor. O WebSocket usa o mesmo endereço com `ws` |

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

Trocar simulação por backend real é só `VITE_SIMULACAO=false`. Nenhuma tela muda.

## Como os dados chegam

1. A tela pede os dados com TanStack Query (`chaves.ts` concentra as chaves).
2. O cliente valida a resposta com o schema da rota. Fora do contrato vira `ErroDaApi` com código `resposta_invalida`, e a tela mostra o aviso de erro.
3. O canal de tempo real recebe eventos, descarta os repetidos pelo `id` e avisa a casca.
4. A casca recarrega as consultas da operação no máximo uma vez por segundo, e de novo sempre que o socket volta depois de cair.

## Simulação

`MotorSimulado` reproduz o comportamento que o backend vai ter: fila, triagem, setores, atendentes com capacidade, transferência para humano, webhooks repetidos ignorados, custo por modelo e configuração versionada com `Idempotency-Key`. Ele aceita um gerador aleatório com semente, então os testes são determinísticos.

O transporte simulado também aplica as regras de acesso: com papel `empresa`, só a empresa do token aparece, `custo` e `modelo` vêm `null`, e rotas de operador devolvem 403.

## Testes

```sh
pnpm --filter @nexoia/painel test
```

Cobrem o cliente (contrato, erros, rede), o canal (deduplicação, mensagem inválida, reconexão com espera crescente), o motor simulado (idempotência, conflito de versão, isolamento por empresa, paginação) e a navegação do app.

## Entregas

| Entrega | Conteúdo                                                        | Estado    |
| ------- | --------------------------------------------------------------- | --------- |
| F1      | Base, contratos, simulação, casca, números e configuração lida  | Feita     |
| F2      | Mapa da operação, barra de estados, lista virtualizada e log    | A fazer   |
| F3      | Operação por empresa, painel do setor e ficha do cliente        | A fazer   |
| F4      | Componente embutível com token                                  | A fazer   |
| F5      | Edição da configuração do produto com salvar por versão         | A fazer   |
| F6      | Estados de erro e reconexão, celular, acessibilidade e testes   | A fazer   |
