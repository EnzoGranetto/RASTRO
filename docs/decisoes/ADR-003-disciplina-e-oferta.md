# ADR-003 — Disciplina e Oferta são entidades distintas

**Status:** Aceito · 2026-08-20
**Decisor:** Enzo Granetto

## Contexto

Requisito explícito: o RASTRO precisa suportar **histórico da graduação**,
incluindo repetir uma disciplina, trocar horários entre semestres e cursar
disciplinas de outros períodos.

Modelo ingênuo: `disciplina` com `semestre_id`. Cursar Cálculo I duas vezes
produziria dois registros desconectados — "Cálculo I" e "Cálculo I (2027.1)" —
como se fossem matérias diferentes.

Isso destruiria exatamente o que o RASTRO existe para preservar.

## Decisão

Separar em duas entidades:

```
disciplina  = catálogo canônico            (Matemática Discreta)
oferta      = a disciplina num semestre    (MAD · 2026.2 · turma ESFOT14)
```

- `disciplina` **não** tem `semestre_id`. Sobrevive a repetições.
- `oferta` guarda semestre, turma, professor, situação e cor da grade.
- `horario` e `aula` pertencem a `oferta`.
- **Neurônio vincula-se a `disciplina`, nunca a `oferta`.**

O último ponto é o requisito nº 1 do sistema: "Recursão apareceu em Fundamentos
de Programação" precisa atravessar semestres. Amarrar Neurônio a Oferta — ou
pior, Conceito a Disciplina de um semestre — mata o produto.

## Alternativas

**Uma tabela com duplicação por semestre:** mais simples, fragmenta o
histórico. Rejeitada.

**Neurônio ligado a Oferta:** consulta mais direta, mas exigiria agregação
manual por disciplina em toda tela. Rejeitada.

## Consequências

**Positivas:** repetir disciplina preserva o histórico · trocar professor ou
horário entre semestres é natural · disciplinas de outros períodos entram sem
exceção · a pergunta "onde aprendi isso?" tem resposta estável ao longo dos anos.

**Negativas:** um `JOIN` a mais em quase toda consulta. Custo aceito.

## Revisitar quando

Improvável. Se surgir necessidade de agrupar disciplinas por área ou eixo, isso
é uma entidade nova, não alteração desta.
