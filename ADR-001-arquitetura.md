# ADR-001 — Modelo de execução: aplicação web local

**Status:** Aceito · 2026-08-20
**Decisor:** Enzo Granetto

## Contexto

O RASTRO precisa acompanhar 8 períodos de graduação. O critério dominante não é
desempenho (com ~700 aulas e ~400 neurônios em 4 anos, escala nunca será
problema) e sim **custo de manutenção por um estudante em tempo integral,
sozinho, durante anos**.

Quatro modelos foram avaliados.

## Alternativas

| | Registro no celular | Custo/manutenção | Complexidade | Aprendizado |
|---|---|---|---|---|
| **A.** App desktop (Electron/Tauri) | ✗ | ✓✓ | ✓✓ | ✗ |
| **B.** Web local (localhost) | ~ | ✓✓ | ✓✓ | ~ |
| **C.** Web hospedada | ✓✓ | ~ | ✓ | ✓✓ |
| **D.** Híbrida (local-first + sync) | ✓✓✓ | ~ | ✗✗ | ✓✓ |

**A** foi eliminada: sem acesso móvel, e empacotar desktop não ensina nada
relevante.

**D** é o destino desejável, não o ponto de partida: sincronização com
resolução de conflitos é problema genuinamente difícil. Tentá-la no 1º período
resultaria num sync engine pela metade, não num RASTRO.

**C** foi a preferência inicial, mas traz custo recorrente, risco de plataforma
(camadas gratuitas mudam de política em 4 anos) e latência no registro — se
salvar demora 3s com sinal ruim, o ritual de 90s morre.

## Decisão

**Começar em B (web local, `localhost`), com promoção a C quando houver
necessidade real.**

Determinante: o ritual de registro é **à noite, em casa, no PC**. O uso em
tablet durante a aula foi descartado do v0.1 — com `localhost`, o tablet só
funcionaria na mesma rede, com o PC ligado. Buffer em papel ou app de notas
resolve, sem código.

B e C compartilham **o mesmo código**. Promover é deploy + troca de banco, não
reescrita. Ver ADR-002 e ADR-005.

## Consequências

**Positivas:** zero custo e zero infraestrutura agora · nenhum risco de
plataforma · desenvolvimento e produção idênticos · Docker não é obstáculo.

**Negativas:** sem acesso móvel no v0.1 · registro só com o PC ligado ·
backup em nuvem passa a ser responsabilidade explícita (ADR-007).

**Neutras:** offline deixa de ser problema (é tudo local); volta a ser quando
migrar para C, e aí a mitigação é rascunho em `localStorage` **apenas no
formulário de captura** — não sincronização geral.

## Revisitar quando

- Registrar em sala virar necessidade real e medida.
- O sistema sobreviver a um semestre completo de uso.
- Houver interesse em mostrar o RASTRO funcionando publicamente.
