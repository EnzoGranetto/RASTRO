# RASTRO

> Memória acadêmica pessoal para a graduação em Engenharia de Software.

**Autor:** Enzo Afonso Quirino Granetto
**Curso:** Engenharia de Software — UFNT, Campus Araguaína
**Início:** 2026.2 (1º período)
**Estado:** v0.2 em construção — bot de Telegram no ar, guardando mensagens
(etapa 1 de 6). Interface web do v0.1 pausada.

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
   O sistema não morre por ser simples. Morre quando registrar custa mais do
   que o usuário está disposto a pagar numa semana de provas.

2. **Registro incompleto é sucesso, não falha.**
   Salvar só o tema é válido. Um sistema que exige completude é abandonado.

3. **O sistema nunca cobra dívida impossível.**
   Aulas anteriores à adesão não contam como pendência. Acumulou três semanas?
   Existe caminho de volta sem culpa.

4. **História não se apaga.**
   Grade muda, disciplina é repetida, aula é cancelada — nada disso destrói
   registro anterior. Aula é snapshot histórico, não ponteiro para a grade.

5. **Os dados sobrevivem ao sistema.**
   Exportação em Markdown legível. Se o RASTRO morrer no 5º período, a pasta
   abre no Obsidian e a memória continua.

6. **Preferir o geral ao específico.**
   Granularidade fina é irreversível na prática: ninguém funde 200 registros
   retroativamente.

## Mudança de direção: do formulário à conversa

O v0.1 foi desenhado em torno de um ritual: registrar cada aula, todo dia, no
PC. Depois de um semestre de uso real, **o ritual não pegou** — e não por ser
longo, mas por exigir *abrir o computador*.

Ao mesmo tempo, o hábito já existia em outro lugar: um grupo de WhatsApp só do
autor, onde prazos, provas, conteúdos e ideias são escritos pelo celular, em
sala, sem esforço.

> O erro do v0.1 não foi o formulário. Foi querer que o usuário trocasse de
> ferramenta. A correção é inverter: **a conversa vira a entrada; o RASTRO
> vira o que processa, conecta e devolve.**

No v0.2, a entrada é um **bot de Telegram** (o WhatsApp não tem API pessoal
viável). O RASTRO deixa de tentar ser um caderno: o conteúdo vive no caderno do
tablet, e o RASTRO é o **índice e o calendário** — a parte que depende da grade,
dos prazos e das provas, e que nenhuma ferramenta genérica sabe.
Detalhes em [`docs/especificacao-bot.md`](docs/especificacao-bot.md).

## Como funciona hoje

```
celular ──► Telegram ──► bot (long polling) ──► tabela `mensagem`
                                                   texto cru, intacto
                                                        │
                                   (etapa 2) interpretação por IA
                                                        ▼
                                     eventos · tarefas · neurônios · ideias
```

Toda mensagem é guardada **inteira e intacta** antes de qualquer
interpretação (regra R2): a interpretação pode errar, o original não. O bot só
aceita mensagens de um chat autorizado e responde `✓ guardado`.

## Roadmap v0.2

Férias de dez/2026 a fev/2027, para o 2º período começar com o bot rodando.

| # | Etapa | Pronto quando | Estado |
|---|---|---|---|
| 1 | Bot no ar, guardando texto cru | Mensagem enviada aparece no banco | ✅ |
| 2 | Interpretação por IA | Os 3 exemplos reais da especificação saem corretos | — |
| 3 | Busca | Achar "teoria dos grupos" em 1 mensagem | — |
| 4 | Agenda e conclusão | `/semana` responde certo | — |
| 5 | **Teste de 2 semanas sem código novo** | O usuário escreveu lá, não no WhatsApp | — |
| 6 | Interface web + design | Só depois do item 5 | — |

> O item 5 não é opcional. Se o teste falhar, nenhuma funcionalidade adicional
> salva o projeto — e a conclusão honesta seria que o RASTRO não deve existir.

## O que já existe

**Do v0.1, preservado integralmente** — muda a entrada, não o modelo:

- Schema com 15 tabelas, migrations versionadas, views e índice FTS5
  (`src/lib/db/`, `migrations/`)
- Disciplina separada de Oferta, para o histórico sobreviver a repetições
  ([ADR-003](docs/decisoes/ADR-003-disciplina-e-oferta.md))
- Vínculo polimórfico único ligando qualquer entidade a qualquer outra
  ([ADR-006](docs/decisoes/ADR-006-vinculo-polimorfico.md))
- Seed real de 2026.2 e geração idempotente de aulas, com testes
- Interface web: grade semanal e registro de aula com neurônios. Funciona, mas
  está pausada — sustentava o registro diário, que foi cortado

**Do v0.2:** o bot de captura (`src/bot/`) e a tabela `mensagem`.

**Ainda não existe:** exportação e importação (requisito do
[ADR-007](docs/decisoes/ADR-007-exportacao-e-backup.md), hoje só no código
legado) e a função de busca sobre o índice FTS5.

## Como rodar

Requer Node.js 20.11 ou superior.

```bash
npm install
npm run db:preparar        # aplica migrations, semeia 2026.2, gera aulas
cp .env.example .env       # preencha o token do @BotFather
npm run bot                # sem TELEGRAM_CHAT_ID, informa o seu chat id
npm test                   # testes (Vitest, banco em memória)
npm run dev                # interface web do v0.1, em localhost:3000
```

O banco é um arquivo SQLite local (`rastro.db`), fora do git. Por enquanto o
bot roda no próprio PC: mensagens enviadas com ele desligado ficam guardadas
pelo Telegram por até 24h e são processadas quando ele volta.

## Teto de qualidade (portfólio)

**Fazer:** migrations versionadas · README com decisões · ADRs curtos ·
testes nas partes críticas · commits legíveis.

**Não fazer:** cobertura alta · CI/CD elaborado · testes E2E · Storybook ·
monorepo · i18n · documentação de API.

O que vale num portfólio acadêmico é **um sistema real, usado por anos, com
decisões justificadas** — não sofisticação técnica sem uso.

## Documentação

- [`docs/especificacao-bot.md`](docs/especificacao-bot.md) — v0.2, a mais
  recente; onde conflitar com as outras, ela prevalece
- [`docs/especificacao-neuronios.md`](docs/especificacao-neuronios.md)
- [`docs/fluxos.md`](docs/fluxos.md) e
  [`docs/fluxo-captura-ux.md`](docs/fluxo-captura-ux.md) — fluxos do v0.1
- [`docs/decisoes/`](docs/decisoes/) — ADRs 001 a 007. A especificação do bot
  prevê revisar o ADR-001 (o bot exige hospedagem), um adendo ao ADR-005
  (provedor de LLM) e um ADR-008 (interpretação por IA)

## Stack

TypeScript · Drizzle ORM · SQLite (→ PostgreSQL) · Bot API do Telegram via
`fetch`, sem biblioteca · Next.js (App Router) na interface web.
Ver [ADR-005](docs/decisoes/ADR-005-stack.md).
