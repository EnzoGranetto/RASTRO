# Fluxo de captura — especificação de UX

**Status:** Aprovado · 2026-08-21
**Escopo:** v0.1 s2 — primeira interface
**Fluxo coberto:** `Agenda semanal → Aula → Registro rápido`

Esta especificação consolida as decisões tomadas antes de escrever a primeira
interface. Ela **não redesenha o produto**: aterrissa os wireframes de
[`fluxos.md`](fluxos.md) sobre o schema real, e registra as decisões que só
aparecem quando se tenta implementar.

Onde houver divergência entre este documento e o wireframe original de
`fluxos.md`, prevalece este — e a divergência está justificada na seção
[Recortes](#recortes-conscientes).

---

## Princípios que governam esta tela

Herdados do README e reafirmados aqui porque cada decisão abaixo apela a eles:

1. **O inimigo é o atrito.** O registro morre se custar mais que ~90 segundos.
2. **Registro incompleto é sucesso.** Salvar só o tema é válido.
3. **O sistema nunca cobra dívida impossível.** Aula anterior à adesão não
   vira pendência.
4. **História não se apaga.** Aula cancelada permanece; grade que muda não
   destrói registro anterior.

---

## Arquitetura das páginas e componentes

Next.js App Router com Server Actions, sem API REST separada (ADR-005). A
interface lê o semestre com `ativo = 1`; o índice parcial `semestre_um_ativo`
garante que só existe um, portanto **não há seletor de semestre**.

```
src/app/
├── layout.tsx                    raiz, tema, atalhos globais
├── page.tsx                      redirect → /semana
├── semana/
│   ├── page.tsx                  Server Component — monta a semana
│   └── acoes.ts                  'use server'
└── aula/[id]/
    ├── page.tsx                  leitura da aula
    ├── registrar/page.tsx        registro rápido
    └── acoes.ts                  'use server' — salvar, cancelar

src/componentes/
├── semana/   FaixaAtencao · NavegacaoSemana · GradeSemana
│             ColunaDia · BlocoAula · IndicadorEstado · MarcaEvento
├── aula/     FormularioRegistro · CampoTema · CampoTextoLongo
│             CampoNeuronios · AcaoCancelar · CabecalhoAula
└── base/     Botao · Campo · Atalho

src/lib/
├── regras/   datas.ts ✓ · grade.ts ✓ · slug.ts ✓
│             semana.ts        novo, puro — limites seg–sex, posição no semestre
│             estados-aula.ts  novo, puro — máquina de estados
└── dados/    aulas.ts ✓ + registrarAula · cancelarAula · proximaPendente
              semana.ts        novo — monta a semana
              neuronios.ts     novo — buscar, criar semente, vincular
              notas.ts         novo — dúvida a partir da aula
```

Mantém-se a separação estabelecida na geração de aulas: **decisão pura em
`regras/`, acesso a banco em `dados/`**. `estados-aula.ts` e `semana.ts` são
testáveis sem SQLite, como `grade.ts`.

`CampoNeuronios` é o **único** Client Component — é o único que precisa de
estado local (chips marcados, lista de sugestões). Todo o resto é Server
Component, e os formulários postam para Server Actions.

---

## Estados e transições da aula

```
                    ┌─────────────────────┐
   geração ────────▶│      prevista       │
   (ADR-004)        └──────────┬──────────┘
                               │ salvar
   geração ────────▶┌──────────┴──────────┐
   (antes da        │ anterior_ao_rastro  │ salvar
    adesão)         └──────────┬──────────┘
                               ▼
                    ┌─────────────────────┐
              ┌────▶│      rascunho       │   só tema
              │     └──────────┬──────────┘
              │                │ preencher "o que eu aprendi"
              │                ▼
              │     ┌─────────────────────┐
              └─────│     registrada      │   tema + corpo_md
   (não há demoção) └──────────┬──────────┘   registrada_em gravado aqui
                               │ cancelar + motivo
                               ▼
                    ┌─────────────────────┐
                    │      cancelada      │──── reverter ──▶ estado anterior
                    └─────────────────────┘
```

### Regra de transição — decisão de MVP

> **Somente `tema` preenchido → `rascunho`.**
> **`tema` + `corpo_md` preenchidos → `registrada`.**
>
> Dúvidas, neurônios e materiais **não** influenciam o estado. Se
> influenciassem, tornar-se-iam obrigatórios de fato, contra o princípio 2.
>
> **Esta é uma regra do MVP.** Foi escolhida por ser trivial de explicar e de
> implementar, e pode ser refinada quando houver uso real — por exemplo, se na
> prática muitas aulas ficarem presas em `rascunho` por falta de dois minutos
> de escrita.

### Sem demoção automática

Apagar `corpo_md` de uma aula já `registrada` **não** a devolve a `rascunho`.
Demover apagaria um fato — a aula foi registrada — e faria `registrada_em`
mentir. É o único ponto da máquina que não é reversível por edição de campo, e
isso é deliberado.

### Timestamps

| Coluna | Quando é escrita |
|---|---|
| `registrada_em` | **Apenas na primeira** transição para `registrada`. Nunca sobrescrita. |
| `atualizado_em` | A cada gravação ou edição, sem exceção. |

`registrada_em` **não** é escrita na simples saída de `prevista`: a transição
`prevista → rascunho` existe e não é registro concluído. Ambas são escritas
pela aplicação, não por trigger — o banco não muda nesta etapa.

### Pendência

> Pendência é `estado = 'prevista' AND data < hoje`. Nada mais.

| Estado | Conta como pendência? |
|---|---|
| `prevista` com `data < hoje` | **Sim** |
| `prevista` com `data >= hoje` | Não — ainda não aconteceu |
| `rascunho` | **Não** — salvar só o tema é sucesso; completar é Ritual B |
| `registrada` | Não |
| `cancelada` | Não |
| `anterior_ao_rastro` | **Nunca** — princípio 3 |

Se `rascunho` cobrasse, o sistema puniria exatamente o comportamento que quer
incentivar.

---

## Fluxo do registro rápido

```
Semana → clique no bloco
   │
   ├─ prevista / anterior_ao_rastro → /aula/{id}/registrar   vazio
   ├─ rascunho                      → /aula/{id}/registrar   preenchido
   ├─ registrada                    → /aula/{id}             leitura
   └─ cancelada                     → /aula/{id}             motivo + reverter

Em /aula/{id}/registrar:
   1. foco automático em "Tema"
   2. digitar tema             → botão Salvar habilita
   3. digitar o que aprendi    → define 'registrada' ao salvar
   4. digitar dúvida           → Nota(tipo='duvida') + vinculo nota→aula
   5. marcar até 3 neurônios   → vinculo aula→neuronio
   6. Ctrl+Enter               → salvar

Gravação, em UMA transação:
   • UPDATE aula     tema, corpo_md, estado, atualizado_em
                     registrada_em ← só se primeira vez em 'registrada'
   • INSERT nota     se a dúvida tem texto
   • INSERT vinculo  nota→aula
   • INSERT neuronio para cada termo novo — estado 'semente', slug via gerarSlug
   • INSERT vinculo  aula→neuronio, para cada um dos até 3
   • INSERT recurso  se houver link de material

Depois:
   [ Salvar ]                    → volta para a Semana
   [ Salvar e próxima pendente ] → próxima pendente, ou Semana se não houver
```

### Próxima pendente

```sql
estado = 'prevista' AND data <= hoje
ORDER BY data ASC, ordem ASC
```

Ficam **de fora**: `rascunho`, `anterior_ao_rastro`, `cancelada`,
`registrada`.

Isto é o **modo recuperação** de `fluxos.md`: não é tela nova, é o mesmo
formulário encadeado. Abrir uma vez e passar por quatro aulas é o que torna
viável recuperar dias acumulados.

### Rascunho local

O ADR-001 autoriza `localStorage` **apenas no formulário de captura**. Usa-se
para preservar texto não gravado se a aba fechar: ao reabrir a mesma aula, o
texto volta, e é descartado após gravação bem-sucedida. Não é sincronização.

---

## Tela Semana

Projeção de quatro fontes sobre a grade fixa, conforme `fluxos.md`:

```
Semana = horario  (grade do semestre)
       + aula     (estado de cada encontro)
       + tarefa   (prazo caindo na semana)
       + evento   (prova, feriado, entrega)
```

Um bloco por `(oferta, data)` — **nunca por linha de `horario`**. É a garantia
4 do ADR-004 chegando na interface: FMC aparece uma vez na terça,
`14:00–18:20`, não duas.

```
┌────────────────────────────────────────────────────────────────────────────────┐
│  RASTRO                                                  2026.2 · 1º período   │
│                                                                                │
│  ⚠ 3 aulas pendentes                              [ registrar agora ]  (R)     │
│ ────────────────────────────────────────────────────────────────────────────── │
│   ‹  (←)        Semana de 31/ago a 04/set  ·  5 de 18          (→)  ›          │
│                                                                                │
│        SEG 31        TER 01        QUA 02        QUI 03  ◂hoje  SEX 04         │
│        ──────────    ──────────    ──────────    ──────────     ──────────     │
│                                                  📌 Prova                      │
│                                                                                │
│  14:00  ● REC         ◐ FMC         ○ FUP         ○ MAD          ○ INI         │
│         Estrutura     Conjuntos     —             —              —             │
│         do artigo     e relações                                               │
│         14:00–17:30   14:00–18:20   14:00–17:30   14:00–17:30    14:00–17:30   │
│         ▔▔▔▔▔▔▔▔▔▔    ▔▔▔▔▔▔▔▔▔▔    ▔▔▔▔▔▔▔▔▔▔    ▔▔▔▔▔▔▔▔▔▔     ▔▔▔▔▔▔▔▔▔▔     │
│                                                                                │
│ ────────────────────────────────────────────────────────────────────────────── │
│  ● registrada   ◐ rascunho   ○ prevista   ⊗ cancelada   · anterior ao RASTRO   │
└────────────────────────────────────────────────────────────────────────────────┘
```

A barra sob cada bloco usa `oferta.cor`, já preenchida pelo seed. Sem tema, um
travessão: a ausência precisa ser visível, senão não incomoda.

### Indicadores

| Estado | Marca | Tratamento visual |
|---|---|---|
| `registrada` | `●` | cor da disciplina |
| `rascunho` | `◐` | cor da disciplina |
| `prevista` | `○` | cor da disciplina |
| `cancelada` | `⊗` | cinza, tema riscado |
| `anterior_ao_rastro` | `·` | cinza esmaecido, **clicável** |

`anterior_ao_rastro` não cobra, mas **abre normalmente**. Cinza significa "não
te devo nada", não "bloqueado".

### Variações de célula

```
 feriado          cancelada              anterior ao RASTRO      duas aulas
 ──────────       ──────────             ──────────             ──────────
 ⊘ Independência  ⊗ FUP                  · REC                  ○ MAD
 (sem aula)       ̶R̶e̶c̶u̶r̶s̶ã̶o̶ ̶e̶ ̶p̶i̶l̶h̶a̶       Estrutura do artigo    14:00–15:40
                  Professora ausente     (não cobra)            ─────────
                                                                ○ MAD  ²
                                                                16:00–17:30
```

Feriado **não é estado de aula**: a aula não existe naquela data. A célula
mostra o evento, o que explica o vazio em vez de deixá-lo ambíguo.

O caso de duas aulas distintas no mesmo dia (`aula.ordem = 2`) empilha dois
blocos. Não ocorre em 2026.2, mas a coluna existe no schema e a tela não pode
quebrar quando ocorrer.

### Navegação

Padrão: a semana de hoje. Se hoje estiver fora do intervalo do semestre, abre
na primeira ou na última semana — **nunca vazia**.

---

## Tela Registro de Aula

```
┌────────────────────────────────────────────────────────────────────┐
│  REGISTRAR AULA                             pendente 2 de 3 · Esc  │
│  ────────────────────────────────────────────────────────────────  │
│  ▌Matemática Discreta · qui 03/09 · 14:00–17:30   [trocar aula ▾]  │
│   📌 Prova nesta data                                              │
│                                                                    │
│  Tema da aula                                          obrigatório │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ Lógica proposicional: conectivos e tabela-verdade            ▌ ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                    │
│  O que eu aprendi                                       markdown ✓ │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ Implicação (p → q) só é falsa quando p é V e q é F.            ││
│  │                                                                ││
│  └────────────────────────────────────────────────────────────────┘│
│  ↳ preencher aqui marca a aula como registrada                     │
│                                                                    │
│  Dúvidas                                                (opcional) │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ Por que antecedente falso torna a implicação verdadeira?       ││
│  └────────────────────────────────────────────────────────────────┘│
│  ↳ vira uma dúvida ligada a esta aula                              │
│                                                                    │
│  Neurônios                                                   2 / 3 │
│  [ Lógica proposicional × ]  [ Tabela-verdade × ]                  │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ impli▌                                                         ││
│  ├────────────────────────────────────────────────────────────────┤│
│  │   Implicação lógica                                    ↵       ││
│  │   Implicação material                                          ││
│  │ ─────────────────────────────────────────────────────────────  ││
│  │ + criar "impli" como semente                                   ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                    │
│  Material  [ + link ]                                              │
│  ────────────────────────────────────────────────────────────────  │
│  [ Salvar ]        [ Salvar e ir para a próxima pendente ]  Ctrl+↵ │
└────────────────────────────────────────────────────────────────────┘
```

### Campos

| Campo | Obrigatório | Efeito |
|---|---|---|
| Tema | **Sim — o único** | Habilita salvar; define `rascunho` |
| O que eu aprendi | Não | Define `registrada` |
| Dúvidas | Não | Cria `Nota(tipo='duvida')` vinculada à aula |
| Neurônios | Não, máx. 3 | Cria `vinculo` aula→neurônio |
| Material | Não | Cria `recurso` com link |

Não há validação punitiva: nenhum campo vermelho, nenhum diálogo de
confirmação, nenhum bloqueio. O botão Salvar só fica inativo antes de o tema
ter conteúdo, e apenas para evitar aula vazia acidental.

### Neurônios — versão mínima do MVP

**Dentro:** autocomplete por `neuronio.nome` e por `neuronio_alias.texto`,
seleção de existente, criação rápida de semente, **limite de 3**, contador
visível, vínculo automático aula→neurônio.

**Fora, para etapa posterior:** sugestões inteligentes, viés por
disciplina/semestre/global, contadores de reencontro `●●○`, fusão, grafo
visual.

Ao chegar em 3, o campo de entrada desabilita e o contador exibe `3 / 3`. O
teto é disciplina de produto, não limitação técnica: quem marca 8 conceitos por
aula está fazendo tagging, não aprendizado.

Neurônio criado aqui nasce `estado = 'semente'`, com `slug` gerado por
`gerarSlug`. Semente não aparece na busca principal até ter `definicao_md` —
isso separa captura de curadoria.

### Cancelamento

Ação **secundária** na tela da Aula:

```
Cancelar aula → informar motivo → confirmar
```

A aula permanece no histórico com `estado = 'cancelada'` e `motivo_cancel`
preenchido, visível em cinza na grade, fora da contagem de pendências. "Não
teve aula em 14/10" é informação histórica real.

---

## Dados: leitura e edição

**Somente leitura — vem da grade e da geração, nunca digitado:**

| Campo | Origem |
|---|---|
| disciplina, sigla, cor | `disciplina`, `oferta` |
| data, hora_inicio, hora_fim, ordem | `aula`, gerada de `horario` |
| eventos do dia | `evento` |
| limites da semana, posição no semestre | calculado de `semestre` |

**Editável pelo usuário:**

| Campo na tela | Destino |
|---|---|
| Tema | `aula.tema` |
| O que eu aprendi | `aula.corpo_md` |
| Dúvidas | `nota.corpo_md` + `vinculo` nota→aula |
| Neurônios | `neuronio` se novo + `vinculo` aula→neuronio |
| Material | `recurso.url` ou `recurso.caminho_local` |
| Motivo do cancelamento | `aula.motivo_cancel` |

**Derivado — nunca digitado:**

`aula.estado` · `aula.registrada_em` · `aula.atualizado_em` · `neuronio.slug` ·
`neuronio.estado` · todos os registros de `vinculo`.

---

## Responsividade

O ADR-001 tira o **mobile como produto** do v0.1: o ritual é à noite, em casa,
no PC, e com `localhost` um tablet só funcionaria na mesma rede com o PC
ligado. Não se projeta experiência mobile agora.

Isso **não** autoriza uma arquitetura desktop-only. A interface é responsiva
desde a primeira linha, para que telas menores funcionem corretamente e para
que promover o RASTRO a hospedado (ADR-001, alternativa C) não exija
refatoração de layout.

**Regras:**

- Layout fluido desde o início: unidades relativas, sem largura fixa em pixels,
  sem posicionamento absoluto para montar a grade.
- Abaixo de **~900px**, a grade de 5 colunas degrada para **lista vertical** de
  dias, cada um com seu bloco. Nada some, nada quebra.
- O formulário de registro é coluna única por natureza e deve funcionar
  adequadamente em tela estreita, sem alteração de estrutura.
- Alvos de toque com no mínimo 44px de altura em blocos e botões.

**Explicitamente fora do MVP:** experiência mobile dedicada, PWA, offline,
gestos de swipe, navegação inferior. Entram se e quando o ADR-001 for
revisitado — ele lista as três condições.

---

## Teclado

O registro precisa caber em 1–2 minutos, e o gargalo não é a quantidade de
campos: é quantos movimentos de mão o fluxo exige.

**Semana**

| Tecla | Ação |
|---|---|
| `←` `→` | semana anterior / próxima |
| `Tab` `Shift+Tab` | percorre os blocos, de segunda a sexta |
| `Enter` / `Espaço` | abre o bloco em foco |
| `R` | vai direto para a próxima pendente |
| `H` | volta para a semana de hoje |

**Registro de aula**

| Tecla | Ação |
|---|---|
| — | foco automático em **Tema** ao abrir |
| `Tab` `Shift+Tab` | tema → aprendi → dúvidas → neurônios → material → botões |
| `Ctrl+Enter` | Salvar e ir para a próxima pendente |
| `Esc` | sai; texto não gravado fica no rascunho local |

**Dentro do campo Neurônios**

| Tecla | Ação |
|---|---|
| `↑` `↓` | percorre as sugestões |
| `Enter` | marca a sugestão em foco |
| `Esc` | fecha a lista — **não** sai da tela |
| `Backspace` com campo vazio | remove o último neurônio marcado |

`Tab` dentro de campo de texto longo move o foco, não insere tabulação: sair do
formulário pelo teclado precisa ser previsível.

---

## Escopo do MVP da interface

**Dentro:**

- Tela Semana com dados reais: grade, estados, feriados, provas, tarefas com
  prazo na semana, navegação, contador de pendentes
- Roteamento por estado da aula
- Registro rápido: tema, o que aprendi, dúvidas, neurônios em versão mínima,
  material como link
- Salvar · Salvar e próxima pendente — o modo recuperação sai daqui de graça
- Tela da Aula em leitura, com editar e cancelar com motivo
- Rascunho local no formulário de captura
- Responsividade conforme a seção acima
- Teclado completo conforme a seção acima

**Fora, com destino:**

| Item | Onde entra |
|---|---|
| Autocomplete enviesado, `●●○`, fusão | s3 |
| Tela do Neurônio | s3 |
| Busca global (FTS5) | s4 |
| Criar tarefa a partir da aula | s4 |
| Painel Atenção completo | s4 / v0.2 |
| Tela de Projetos, dashboard, upload de arquivos | v0.2 |
| Grafo, timeline, revisão espaçada | 3º–4º período |

### Recortes conscientes

Dois pontos em que este documento diverge do wireframe de `fluxos.md`, com a
justificativa:

**Material fica dentro.** O ADR-007 proíbe upload — `recurso` é ponteiro, não
arquivo. Então "+ link" é um campo de texto e um `INSERT`. Custo praticamente
zero, e sem ele o slide da aula se perde no único dia em que estava em mãos.

**"Criar tarefa daqui" fica fora.** O botão aparece no wireframe original, mas
uma tarefa só é útil quando existe onde revê-la — hoje, esta semana, atrasadas
— e essas visualizações são da s4. Entregar o botão agora criaria tarefas que
ninguém revê, o que é pior que não ter o botão. Ele volta na s4, junto com as
listas, e aí a promessa de ~15 segundos se cumpre de verdade.

---

## Conexão com o resto do RASTRO

A ligação já existe no modelo: tudo passa por `vinculo`, e a integridade disso
está coberta por testes desde a fundação do banco. A interface só precisa não
atrapalhar.

- **Neurônios** — cada marcação grava `vinculo(aula → neuronio)`. É esse
  vínculo que alimenta a view `v_neuronio_ocorrencia`, ou seja, o bloco "Onde
  apareceu" da tela do Neurônio. **Registrar aulas agora é o que faz a s3 ter
  conteúdo.** Sem captura, a tela do Neurônio nasce vazia.
- **Tarefas** — a semana já projeta `tarefa.prazo` sem sincronização alguma: é
  a mesma consulta. A criação a partir da aula chega na s4.
- **Projetos** — sem tela no v0.1, por decisão do README. A ligação existe via
  `vinculo`, e o seed já criou o vínculo projeto→REC. Fica latente e correto.

---

## Critério de pronto

O README define, para a v0.1 s2: **5 aulas reais registradas**.

Não é cobertura de teste nem número de componentes. É uso real — que é
exatamente o que este documento tenta proteger ao cortar tudo o que não serve
ao Ritual A.
