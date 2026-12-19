# nexoIA

Produto de atendimento por IA. Roda ao lado do nexochat e é conectado e administrado pelo Nexohub por MCP.

## O que tem aqui

- `apps/painel`: painel do nexoIA (operação, configuração do produto). Roda com dados simulados até o motor existir.
- `packages/contratos`: schemas e tipos da API e dos eventos em tempo real, usados pelo painel e pelo motor.
- `packages/manifesto`: schema, tipos e validador do manifesto dos pacotes.
- `packages/motor-core`: regras do atendimento (roteamento, transferências, travas e jeito de conversar).
- `pacotes/provedor`: manifesto do pacote de provedor de internet.
- `docs/pacotes/provedor.md`: como as regras dos prompts antigos foram separadas entre motor, conectores e prompt.
- `docs/desenho-nexoia.md`: desenho atual do produto: fluxo com nexochat e Nexohub, motor, estados, contexto, memória, painel e o que é configuração da empresa ou do produto.
- `docs/prototipo/operacao.html`: protótipo da Operação e da Configuração do produto, com dados simulados. Abre direto no navegador.
- `docs/documentacao.md` e `docs/arquitetura.md`: documentação escrita quando o atendimento ainda fazia parte do Nexohub. Vale como origem dos requisitos; o que é da central continua no repositório do Nexohub.
- `telas/`: imagens das telas do atendimento, as K do nexochat e as do painel que tratam de pacotes, habilidades, simulador e jeito de conversar.
- `docs/contratos.md`: cada rota e evento, com exemplos e o checklist para implementar o backend.
- `docs/frontend.md`: como o painel está organizado e como ligá-lo no backend.
- `docs/versionamento.md`: branches, commits, versões e changelog.

## Rodando

```sh
pnpm install
pnpm dev
pnpm build
pnpm test
```

`pnpm dev` abre o painel em `http://localhost:5174`.

Node 22 e pnpm 10.
