# ADR-007 — Exportação e backup como requisito de MVP

**Status:** Aceito · 2026-08-20
**Decisor:** Enzo Granetto

## Contexto

O RASTRO pretende guardar 4 anos de formação. Dois riscos são reais e devem ser
assumidos abertamente:

1. **O sistema pode ser abandonado.** A maioria dos projetos pessoais é. Se
   isso ocorrer no 3º período, os dados não podem morrer junto.
2. **O schema vai mudar muito.** Sem uma saída confiável, o medo de refatorar
   congela o projeto.

Princípio adotado: **o RASTRO pode morrer; os dados não.**

## Decisão

Exportação e importação são **requisitos do v0.1**, não melhorias futuras.

### Dois formatos, gerados juntos num `.zip`

**1. `rastro.json` — fidelidade total.** Dump completo com IDs originais.
Preserva os vínculos polimórficos, que **não sobrevivem a remapeamento de ID**
(ADR-006). Campo `schema_version` no topo: a importação recusa versão
incompatível em vez de corromper.

**2. Árvore de Markdown — legibilidade e sobrevivência.**

```
export-2026-08-20/
  rastro.json
  neuronios/recursao.md
  aulas/2026.2/matematica-discreta/2026-09-03.md
  notas/  projetos/  tarefas.md
```

Cada arquivo com frontmatter YAML e links `[[wiki]]`.

> **A pasta abre no Obsidian.** Se o RASTRO morrer no 5º período, nada se
> perde: abre-se a pasta e continua. Isso não é derrota — é o seguro que dá
> coragem de refatorar o schema sem medo.

### Backup — três camadas

| Camada | O quê | Frequência |
|---|---|---|
| 1 | Cópia do arquivo `.db` (SQLite) | Diária, retenção 30 dias |
| 2 | ZIP completo (JSON + Markdown) | Semanal |
| 3 | ZIP em nuvem pessoal (Drive/Dropbox) | Mensal + fim de semestre |

> **Regra não negociável:** a camada 3 fica em conta pessoal, **fora da
> infraestrutura do RASTRO**. Backup no mesmo lugar do sistema não é backup.

Com o ADR-001 (execução local), as camadas 1 e 2 passam a ser responsabilidade
explícita do usuário — não há provedor gerenciando nada.

### Recuperação

`importarJSON` foi implementada **junto** com a exportação, deliberadamente.

> **Um export nunca testado não é backup — é esperança.**

Verificação obrigatória **uma vez por semestre**: banco `.db` limpo → importar
o ZIP → conferir contagens por tabela e o total de vínculos órfãos (deve ser 0).

## Consequências

**Positivas:** liberdade para refatorar · dados sobrevivem ao sistema ·
migração para PostgreSQL (ADR-002) ganha um caminho alternativo · saída sem
aprisionamento.

**Negativas:** exportador de Markdown precisa acompanhar mudanças de schema ·
`importarJSON` exige banco vazio (não faz merge) — aceitável para restauração.

**[DECISÃO PENDENTE]** Automatizar as camadas 1 e 2 (script agendado, ou
comando manual). Não decidido; não bloqueia o v0.1.
