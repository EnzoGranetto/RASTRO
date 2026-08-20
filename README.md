# RASTRO

> Memória acadêmica pessoal para a graduação em Engenharia de Software.

**Autor:** Enzo Afonso Quirino Granetto
**Curso:** Engenharia de Software — UFNT, Campus Araguaína
**Início:** 2026.2 (1º período)
**Estado:** pré-implementação — schema e núcleo definidos, interface não iniciada

---

## O problema

O conhecimento adquirido numa graduação se perde. Não porque seja esquecido por
completo, mas porque fica **desconectado**: o que se aprende em Matemática
Discreta no 1º período não se liga visivelmente ao que aparece em Estruturas de
Dados no 3º, nem ao projeto do 6º. Materiais ficam em pastas, anotações em
cadernos, tarefas em aplicativos, e nada disso conversa.

Ferramentas de anotação organizam. Não conectam. Não preservam a **trajetória**.

## O objetivo

Um sistema que responda a duas perguntas, a qualquer momento da graduação:

1. **De onde veio esse conhecimento?**
2. **Onde esse conhecimento está sendo usado agora?**

A tese central: **ORGANIZAR → REGISTRAR → CONECTAR → REVISITAR**.

## O usuário

Usuário único, principal e inicial. Sistema pessoal, não multiusuário.
Não há requisitos de autenticação complexa, permissões ou colaboração.

Objetivo secundário: servir como **projeto de portfólio acadêmico e
profissional**, o que justifica ADRs, migrations versionadas e testes nas
partes críticas — mas não justifica sofisticação técnica sem uso real.

## Princípios

1. **O inimigo é o atrito, não a falta de funcionalidade.**
   O sistema não morre por ser simples. Morre quando registrar uma aula custa
   mais de 90 segundos numa semana de provas.

2. **Registro incompleto é sucesso, não falha.**
   Salvar só o tema é válido. Um sistema que exige completude é abandonado.

3. **O sistema nunca cobra dívida impossível.**
   Aulas anteriores à adesão não contam como pendência. Acumulou três semanas?
   Existe caminho de volta sem culpa.

4. **História não se apaga.**
   Grade muda, disciplina é repetida, aula é cancelada — nada disso destrói
   registro anterior. Aula é snapshot histórico, não ponteiro para a grade.

5. **Os dados sobrevivem ao sistema.**
   Exportação em Markdown legível desde o v0.1. Se o RASTRO morrer no 5º
   período, a pasta abre no Obsidian e a memória continua.

6. **Preferir o geral ao específico.**
   Granularidade fina é irreversível na prática: ninguém funde 200 registros
   retroativamente.

## Escopo do MVP (v0.1)

Núcleo mínimo, ~4 semanas:

- Semestre, Disciplina, Oferta, Horário
- Agenda semanal (grade + tarefas + eventos)
- Aula — geração automática e registro histórico
- Tarefas — hoje / semana / atrasadas
- Notas — resumo, dúvida, ideia, anotação (entidade única)
- Neurônios e vínculos entre eles
- Recursos — apenas link/caminho, **sem upload**
- Busca global (FTS5)
- **Exportação e importação** — requisito de MVP, não opcional

### Fora do MVP (com data prevista)

| Item | Motivo | Quando |
|---|---|---|
| Upload de arquivos | É construir um Google Drive | v0.2 (parcial) |
| Tela de Projetos | Modelo já suporta; tela não urge | v0.2 |
| Dashboard completo | Só "Hoje" no v0.1 | v0.2 |
| Camada de IA | Precisa de dados antes | v0.3 |
| Grafo visual | Valor ~zero com 40 nós | 3º período |
| Timeline da graduação | Query sobre dados inexistentes | 3º período |
| Revisão espaçada | Exige 6+ meses de histórico | 4º período |
| Prioridade em tarefas | Prazo já ordena | Se sentir falta |

## Roadmap

| Versão | Quando | Entrega | Critério de pronto |
|---|---|---|---|
| v0.1 s1 | — | Schema + migrations + seed + geração de aulas | ~84 aulas previstas geradas |
| v0.1 s2 | — | Tela de captura + grade semanal | 5 aulas reais registradas |
| v0.1 s3 | — | Tela do Neurônio + autocomplete + fusão | Um neurônio aparecendo em 2 disciplinas |
| v0.1 s4 | — | Tarefas + busca + **export/import** | Export → banco limpo → import → contagens batem |
| — | +4 semanas | **Uso real, sem escrever código** | Descobrir o que está errado |
| v0.2 | 2026.2 fim | Projetos, arquivos locais, dashboard | — |
| v0.3 | 2027.1 | Camada de IA sobre a base | — |

## Teto de qualidade (portfólio)

**Fazer:** migrations versionadas · README com decisões · ADRs curtos ·
testes em `gerarAulasDoSemestre` e `reconciliarGrade` · commits legíveis.

**Não fazer:** cobertura alta · CI/CD elaborado · testes E2E · Storybook ·
monorepo · i18n · documentação de API.

O que vale num portfólio acadêmico é **um sistema real, usado por anos, com
decisões justificadas** — não sofisticação técnica sem uso.

## Documentação

- [`docs/especificacao-neuronios.md`](docs/especificacao-neuronios.md)
- [`docs/fluxos.md`](docs/fluxos.md)
- [`docs/decisoes/`](docs/decisoes/) — ADRs 001 a 007

## Stack

TypeScript · Next.js (App Router) · Drizzle ORM · SQLite → PostgreSQL
Ver [ADR-005](docs/decisoes/ADR-005-stack.md).
