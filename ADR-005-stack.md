# ADR-005 — Stack: TypeScript, Next.js, Drizzle, SQLite

**Status:** Aceito · 2026-08-20
**Decisor:** Enzo Granetto (delegou a escolha, com critério explícito)

## Contexto

Critério dado pelo usuário: *"as ferramentas que causem menos dores de cabeça
durante o projeto e que sejam mais úteis — mesmo que eu ainda não veja a
linguagem na faculdade, futuramente verei, então serve de incentivo."*

Ou seja, três critérios, nesta ordem:

1. **Menor atrito** durante 4 anos de manutenção solo.
2. **Utilidade fora da graduação** — o que se aprende aqui deve valer no mercado.
3. **Antecipação** — aprender antes do currículo é ganho, não desperdício.

O currículo do 1º período (Fundamentos de Programação, Matemática Discreta) não
restringe a escolha.

> **Nota de honestidade:** até 20/08/2026 esta stack era apenas *recomendação*,
> e não deveria ter sido registrada como decidida. A delegação explícita acima
> é o que a converte em decisão.

## Decisão

| Camada | Escolha |
|---|---|
| Linguagem | **TypeScript** |
| Aplicação | **Next.js (App Router)**, com Server Actions |
| Acesso a dados | **Drizzle ORM** |
| Banco | **SQLite** via `better-sqlite3` → PostgreSQL (ADR-002) |
| Estilo | **Tailwind CSS** |
| Testes | **Vitest**, apenas em geração/reconciliação de aulas e vínculos |

### Justificativas

**TypeScript** — em 4 anos o schema mudará muitas vezes; tipagem estática é o
que transforma refatoração em operação segura em vez de aposta. É também a
linguagem mais empregável do ecossistema web.

**Next.js** — front e back no mesmo projeto, sem API REST separada no v0.1
(Server Actions bastam para usuário único). Roda em `localhost` hoje e faz
deploy sem reescrita (ADR-001). Grande volume de material de aprendizado.

**Drizzle** — a peça que sustenta o ADR-002. A mesma definição de schema serve
para SQLite e PostgreSQL; migrar vira troca de driver. Migrations versionadas
por padrão, o que atende ao objetivo de portfólio. Preferido a Prisma por ser
mais próximo de SQL — o que **ensina SQL** em vez de escondê-lo, relevante para
quem verá Banco de Dados no currículo.

**Tailwind** — evita o problema clássico de CSS pessoal apodrecendo em 4 anos.

### Rejeitados

- **Python/FastAPI** — bom, mas exigiria front separado: dois projetos.
- **Prisma** — mais popular, porém mais mágico e mais pesado; esconde SQL.
- **React Native / Flutter** — dobraria o escopo por ganho marginal (ADR-001).
- **Electron / Tauri** — descartados com a alternativa A do ADR-001.

## Consequências

**Positivas:** um projeto, uma linguagem, do banco à interface · migração de
banco planejada, não improvisada · stack empregável · ferramentas maduras com
documentação abundante.

**Negativas:** ecossistema JavaScript muda rápido — mitigação: **fixar versões
e não atualizar sem motivo**. O maior risco técnico do RASTRO nunca foi a
arquitetura: é reescrever tudo no 2º período por ter descoberto outra
ferramenta. **Projeto longitudinal exige chatice tecnológica.**

**Dívida imediata:** `rastro_core.ts` foi escrito com `better-sqlite3` puro e
**precisa ser adaptado ao Drizzle** — ou mantido deliberadamente como camada
SQL de baixo nível. Decidir na primeira sessão de implementação.

## Revisitar quando

Nunca por curiosidade. Apenas se uma ferramenta for descontinuada ou se um
requisito real se mostrar impossível.
