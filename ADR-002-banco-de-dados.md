# ADR-002 — SQLite agora, PostgreSQL depois

**Status:** Aceito · 2026-08-20
**Decisor:** Enzo Granetto

## Contexto

A recomendação técnica inicial foi PostgreSQL, por portabilidade (`pg_dump`
funciona em qualquer provedor) e por não amarrar a soluções específicas de
SQLite hospedado.

Contra-argumento decisivo do usuário: **atrito técnico no 1º período é risco
real de projeto**. Docker e administração de banco não podem se tornar
obstáculo antes da primeira linha de interface.

## Decisão

**SQLite no v0.1, com o schema e a camada de acesso preparados para migração
ao PostgreSQL quando o RASTRO for hospedado (ADR-001).**

### Regras de modelagem — obrigatórias

Sem elas a migração deixa de ser configuração e vira reescrita:

1. Datas como `TEXT` ISO `YYYY-MM-DD`; timestamps ISO-8601. **Nunca** epoch.
2. Booleanos como `INTEGER 0/1` com `CHECK`.
3. `PRAGMA foreign_keys = ON` em **toda** conexão — SQLite desliga por padrão
   e corrompe dados silenciosamente.
4. `TEXT + CHECK` em vez de tipo enumerado. Num projeto de 4 anos, alterar um
   `CHECK` é migration trivial; alterar `ENUM` no Postgres é doloroso.
5. Zero SQL cru fora da camada de dados (ver ADR-005, Drizzle).
6. FTS5 isolado em `busca.ts` — é o único trecho que **não** migra.

## Consequências

**Positivas:** banco é um arquivo (backup = copiar) · zero infraestrutura ·
WAL dá desempenho mais que suficiente · **FTS5 resolve a busca global com
muito menos esforço que no Postgres**.

**Negativas:** perde-se `pg_trgm` para detectar neurônios duplicados
automaticamente. Mitigação: similaridade de Jaccard sobre trigramas em
TypeScript (`similaridade`/`duplicadosSuspeitos` em `rastro_core.ts`).
Com ~400 neurônios, comparar todos com todos é instantâneo. **Perda real: ~zero.**

Também: tipagem fraca do SQLite, mitigada por `CHECK` e por Drizzle.

## Revisitar quando

Ao executar o ADR-001 (migração para hospedado). A migração deve ser troca de
driver no Drizzle + `busca.ts` reescrito para `tsvector`.
