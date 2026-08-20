# ADR-006 — Tabela `vinculo` polimórfica única

**Status:** Aceito · 2026-08-20
**Decisor:** Enzo Granetto

> Este é o maior trade-off do RASTRO. Se o projeto for defendido publicamente,
> é a primeira decisão a ser questionada.

## Contexto

A proposta central do RASTRO — CONECTAR — exige que praticamente qualquer
entidade se relacione com qualquer outra: aula↔neurônio, neurônio↔neurônio,
tarefa↔projeto, nota↔aula, projeto↔disciplina, recurso↔neurônio, e assim por
diante.

São **9 tipos de nó**. Tabelas de junção dedicadas exigiriam dezenas de
tabelas, e a busca global e a tela do Neurônio teriam de unir todas elas.
Manutenção solo por 4 anos seria inviável.

O extremo oposto — modelo totalmente genérico, EAV, "tudo é nó e aresta" — é a
armadilha clássica: perde-se tipagem, validação e clareza, e as consultas
tornam-se impossíveis de escrever.

## Decisão

**Modelo híbrido:** tabelas concretas e tipadas para as entidades, **uma única
tabela genérica para as conexões**.

```sql
vinculo(origem_tipo, origem_id, destino_tipo, destino_id, rotulo, fonte)
```

- `origem_tipo`/`destino_tipo` restritos por `CHECK` a 9 valores.
- `rotulo` restrito a 4 valores (ver especificação de Neurônios).
- `fonte` distingue `manual` de `sugerido` — preparação para a camada de IA do
  v0.3, sem custo hoje.
- Índice único impede duplicatas; `CHECK` impede vínculo reflexivo.
- Rótulos simétricos gravados **uma vez**, em ordem canônica pela aplicação;
  leitura via view `v_vinculo_bidir`.

`vinculo` é o que responde às duas perguntas fundamentais do sistema:

- *"De onde veio?"* → vínculos com destino no neurônio, ordem crescente.
- *"Onde é usado agora?"* → os mesmos, ordem decrescente.

## Trade-off aceito

**Perde-se integridade referencial declarativa.** Nenhum banco relacional
valida chave estrangeira polimórfica. Um registro apagado pode deixar vínculo
órfão apontando para nada.

### Mitigações

1. `CHECK` nos campos de tipo — impede tipo inválido.
2. Índice único — impede duplicata.
3. Limpeza de órfãos na camada de aplicação ao apagar qualquer entidade.
4. View de auditoria (`v_vinculos_orfaos` no schema Postgres; consulta
   equivalente em `importarJSON`), executada na importação e no Ritual C.
5. **Testes obrigatórios** nesta área — é o ponto onde o modelo pode corromper
   silenciosamente.

## Alternativas

**Tabelas de junção dedicadas** — integridade garantida pelo banco, porém
dezenas de tabelas e consultas transversais inviáveis. Rejeitada por custo de
manutenção.

**Banco de grafos (Neo4j)** — modelagem ideal para o problema, mas adiciona
infraestrutura pesada, contraria o ADR-002 e é desproporcional para ~400 nós.
Rejeitada.

**EAV completo** — rejeitada: perde tipagem e validação de tudo.

## Consequências

**Positivas:** conectar qualquer coisa a qualquer coisa sem migration · busca
global e tela do Neurônio viáveis com poucas consultas · adicionar entidade
nova (ex.: `Livro` no 4º período) custa um valor no `CHECK` · caminho natural
para o grafo visual no 3º período.

**Negativas:** integridade por responsabilidade da aplicação · consultas exigem
filtro por tipo · sem `JOIN` declarativo, o ORM ajuda menos.

## Revisitar quando

- Órfãos aparecerem com frequência apesar das mitigações.
- O número de tipos de nó passar de ~15.
