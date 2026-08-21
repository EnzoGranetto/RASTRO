# ADR-004 — Geração automática de aulas

**Status:** Aceito · 2026-08-20
**Decisor:** Enzo Granetto

## Contexto

Requisito: visualizar quais aulas foram registradas e quais estão pendentes.
Isso exige que a aula **exista antes de ser registrada** — geradas a partir da
grade (`horario`) ao longo do período letivo.

## Decisão

`gerarAulasDoSemestre(db, semestreId)` cria aulas em `estado='prevista'`.

### Garantias — não negociáveis

1. **Idempotente.** Nunca duplica aula existente. Pode rodar de novo sempre.
2. **Nunca sobrescreve** aula com conteúdo.
3. **Nunca apaga.** Mudou o horário? Aulas passadas permanecem — são
   **histórico, não previsão**.
4. **Blocos contíguos no mesmo dia viram UMA aula.** Agrupamento por
   `(oferta, data)`, não por linha de `horario`.
5. Aulas anteriores a `semestre.data_adesao` nascem `anterior_ao_rastro`:
   existem no histórico, aparecem em cinza, **não contam como pendência**.

### O caso FMC de terça-feira

Fundamentos da Matemática para Computação ocupa dois blocos na terça:
`14:00–17:30` e `17:30–18:20`. É **uma aula** de 14:00 às 18:20, com intervalo
administrativo.

O desenho inicial gerava uma aula por linha de `horario` — o que produziria
**duas aulas fantasma de FMC toda terça**, ~18 registros falsos no semestre.
Daí a garantia 4: a geração agrupa por `(oferta, data)` usando
`MIN(hora_inicio)` e `MAX(hora_fim)`.

`aula.ordem` fica reservado para o caso real de duas aulas **distintas** da
mesma disciplina no mesmo dia. Não ocorre em 2026.2, mas a coluna existe desde
já porque adicioná-la depois exigiria alterar a chave única — a migration mais
custosa possível.

### Por que a dívida inicial não é cobrada

O semestre começou em 03/08/2026; a adesão ao RASTRO foi em 20/08. São 13 aulas
já ocorridas. Se o sistema nascesse exibindo "⚠ 13 aulas pendentes", nasceria
como cobrança — e o RASTRO morre por atrito, não por falta de funcionalidade.

O mesmo mecanismo protege o futuro: no 3º período haverá três semanas sem
registro, e a mesma lógica permite voltar sem culpa. **Memória parcial honesta
vale mais que dívida que faz desistir.**

## Cancelamentos, feriados e reposições

- **Feriado:** `evento(tipo='feriado')`. A geração **pula** essas datas.
- **Aula cancelada:** `estado='cancelada'` + `motivo_cancel`. Permanece visível
  na grade em cinza, **fora da contagem de pendências**. "Não teve aula em
  14/10" é informação histórica real.
- **Reposição:** aula avulsa criada manualmente, fora da grade. Não há campo
  especial — `aula` já guarda sua própria data e horário.
- **[DECISÃO PENDENTE]** Vincular explicitamente uma reposição à aula cancelada
  que ela repõe. Não decidido; só vale se acontecer com frequência.

## Mudança de grade no meio do semestre

A geração nunca remove nada, então mudar a grade deixaria previsões obsoletas
cobrando aulas que jamais existirão. `reconciliarGrade` cobre isso:

- Remove **apenas** aula futura, em branco, cujo dia da semana saiu da grade.
- Nunca toca em aula com conteúdo, registrada, ou passada — essas voltam em
  `conflitos` para decisão manual.

**Ordem obrigatória** ao alterar a grade:

```
1. atualizar `horario`
2. reconciliarGrade(db, semestreId)
3. gerarAulasDoSemestre(db, semestreId)
```

Inverter não é destrutivo, mas polui as pendências.

## Consequências

**Positivas:** pendências viram painel de dívida que cobra sem exigir memória ·
mudança de grade é operação segura · a aula é snapshot histórico independente,
o que já se provou necessário na prática.

**Negativas:** duas funções que precisam de teste — e são exatamente as duas
que o teto de qualidade do README manda testar.
