# @nexoia/manifesto

Schema em Zod, tipos e validador do manifesto dos pacotes de ramo.

O validador confere duas coisas. Primeiro a forma: campos obrigatórios, tipos, limites e chaves desconhecidas. Depois as referências: toda condição precisa usar nomes do `contexto`, sinais do motor ou `escolha.<ponto>` que exista, todo destino de roteamento precisa ser uma etapa do pacote ou `humano`, e as travas legais não podem ser desligadas.

```bash
pnpm --filter @nexoia/manifesto build
node packages/manifesto/dist/cli.js pacotes/provedor/manifesto.yaml
```

Os erros saem com o caminho exato:

```
pacotes/provedor/manifesto.yaml: 1 problema(s)
  roteamento[5].para: a etapa "ouvidoria" não existe
```

## Condições

As regras usam uma linguagem pequena, a mesma que o motor avalia em tempo de execução:

| Forma           | Exemplo                                               |
| --------------- | ----------------------------------------------------- |
| Nome verdadeiro | `massiva_na_regiao`                                   |
| Comparação      | `humor == irritado`, `tipo_de_cliente != residencial` |
| Lista           | `assunto in [fatura, pix]`                            |
| Combinação      | `risco_de_cancelamento and not setor_aberto`          |
| Grupo           | `(a or b) and c`                                      |

Lista vazia, zero e ausência contam como falso.

Um pacote novo entra como `pacotes/<ramo>/manifesto.yaml` e já passa a ser conferido pelos testes, sem mudar código.
