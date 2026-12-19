# Versionamento

## Branches

| Branch      | Para quê                                                       |
| ----------- | -------------------------------------------------------------- |
| `main`      | O que está em produção. Só recebe merge da `develop`.          |
| `develop`   | Integração. Todo trabalho entra aqui por PR.                   |
| `feat/...`  | Funcionalidade nova                                            |
| `fix/...`   | Correção                                                       |
| `docs/...`  | Só documentação                                                |
| `refactor/` | Mudança de estrutura sem mudar comportamento                   |
| `test/...`  | Só testes                                                      |
| `chore/...` | Dependências, build, CI                                        |

Toda branch sai da `develop` e volta para ela por PR. Nada vai direto para `develop` ou `main`. Um cartão do Trello vira uma branch e um PR.

## Commits

Seguem o [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/), em português e no imperativo:

```
tipo(escopo): descrição curta

Corpo opcional explicando o porquê.
```

- **Tipos**: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `ci`.
- **Escopos**: `painel`, `contratos`, `motor`, `manifesto`, `motor-core`, `pacotes`, `docs`.
- **Quebra de contrato**: `!` depois do escopo e um parágrafo `MUDANÇA INCOMPATÍVEL:` no corpo, dizendo o que quem consome precisa mudar.

Exemplos:

```
feat(painel): adiciona mapa da operação em canvas
fix(contratos): aceita setorId nulo durante a triagem
feat(contratos)!: troca cursor numérico por cursor opaco
```

## Versões dos pacotes

Cada pacote tem a própria versão no `package.json`, no padrão [SemVer](https://semver.org/lang/pt-BR/):

- **patch** (`0.1.1`): correção sem mudar o que o pacote expõe;
- **minor** (`0.2.0`): algo novo, compatível;
- **major** (`1.0.0`): quebra compatibilidade.

Enquanto a versão começar com `0`, quebra de compatibilidade sobe o minor. `@nexoia/contratos` é o pacote mais sensível: qualquer mudança nele que obrigue o motor ou o painel a mudar é quebra.

A versão sobe no mesmo PR que faz a mudança, junto com a entrada no `CHANGELOG.md`.

## Changelog

O `CHANGELOG.md` segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Cada PR adiciona suas linhas em `Não lançado`, separadas em `Adicionado`, `Alterado`, `Corrigido` e `Removido`, com o pacote entre parênteses.

## Lançamento

1. PR da `develop` para a `main` com o título `release: vX.Y.Z`.
2. No PR, a seção `Não lançado` vira `[X.Y.Z] - AAAA-MM-DD`.
3. Depois do merge, tag `vX.Y.Z` na `main`.
