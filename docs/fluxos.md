# Fluxos do RASTRO

## Os quatro rituais

O sistema é desenhado para o Ritual A e **tolera a ausência dos outros**.

### Ritual A — Captura · ~90s · diário
O único obrigatório. Com 1 aula por tarde na grade 2026.2, é **um registro por
dia**, não cinco fragmentados — um hábito único, à noite, no PC.

- Sistema pré-preenche disciplina, data e horário (vem da grade).
- Você preenche: tema + o que aprendi + dúvidas + até 3 neurônios.
- Salvar com **só o tema** é sucesso → `estado = 'rascunho'`.

### Ritual B — Complemento · 10–15 min · semanal
Percorrer aulas em `rascunho`, expandir resumos, promover sementes a
neurônios, criar tarefas implícitas, resolver dúvidas.

### Ritual C — Fechamento de semestre · 1–2h · 2×/ano
Fundir duplicados, apagar órfãos, escrever definições faltantes, marcar
`consolidado`. É aqui que o RASTRO deixa de ser depósito e vira memória.

**Não é dependência.** O painel Atenção substitui ~80% dele automaticamente.

### Ritual D — Consulta · sob demanda
Buscar antes de estudar algo novo. Só funciona se A e B funcionaram.

---

## Agenda semanal

**Não é um calendário.** É a projeção de quatro fontes sobre uma grade fixa:

```
Semana = horario  (grade do semestre)
       + aula     (registros feitos → indicador de estado)
       + tarefa   (prazo caindo na semana)
       + evento   (prova, feriado, entrega)
```

Com 5 blocos/semana, a semana inteira cabe numa tela sem scroll.

```
        SEG 24    TER 25    QUA 26    QUI 27    SEX 28
14:00   ● REC     ◐ FMC     ○ FUP     ○ MAD     ○ INI
        Estrutura Conjuntos  —         —         —
        do artigo

  ⚠ 2 aulas pendentes    ⚠ 1 tarefa atrasada
```

Indicadores: `●` registrada · `◐` rascunho · `○` prevista ·
`⊗` cancelada (cinza) · `·` anterior ao RASTRO (cinza, não cobra).

**Ações:** clicar em bloco não registrado → Captura. Registrado → tela da Aula.
Tarefas do dia numa faixa no topo da coluna. Atrasadas fixas no topo da tela.

**Fora de escopo:** drag-and-drop, recorrência customizada, múltiplos
calendários, integração com Google Calendar. A grade muda 2× por ano; um
formulário de `horario` resolve.

**Integração agenda ↔ tarefas** vem de graça: se `tarefa.prazo` existe, ela
aparece no dia. Não há sincronização — é a mesma consulta.

---

## Registro de aula

O fluxo que decide o projeto. Meta: **90 segundos, PC, uma tela, sem scroll.**

```
┌────────────────────────────────────────────────────────────────┐
│  REGISTRAR AULA                              Esc para sair      │
│  ─────────────────────────────────────────────────────────────  │
│  Matemática Discreta · qui 27/08 · 14:00    [trocar aula ▾]     │
│                                                                  │
│  Tema da aula                                                    │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Lógica proposicional: conectivos e tabela-verdade          │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                  │
│  O que eu aprendi                                    markdown ✓ │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Implicação (p → q) só é falsa quando p é V e q é F.        │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                  │
│  Dúvidas                                              (opcional) │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ Por que antecedente falso torna a implicação verdadeira?   │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                  │
│  Neurônios                                              2 / 3    │
│  [ Lógica proposicional ×] [ Tabela-verdade ×]                   │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ impli▌                                                      │ │
│  ├────────────────────────────────────────────────────────────┤ │
│  │ ↳ nesta disciplina                                          │ │
│  │   Implicação lógica              ●●○  3 reencontros         │ │
│  │ ↳ criar novo                                                │ │
│  │   + "impli" como semente                                    │ │
│  └────────────────────────────────────────────────────────────┘ │
│                                                                  │
│  Material  [ + link ]        Tarefa  [ + criar tarefa daqui ]    │
│  ─────────────────────────────────────────────────────────────  │
│              [ Salvar e ir para a próxima aula pendente ]  ⌘↵    │
└────────────────────────────────────────────────────────────────┘
```

**Decisões embutidas:**

1. **"Salvar e ir para a próxima pendente"** — transforma o registro em fluxo
   contínuo. É o que torna a recuperação de dias acumulados viável **sem tela
   separada**: abre uma vez, passa por 4 aulas.
2. **Autocomplete mostra reencontros** (`●●○`) — desestimula criar novo quando
   já existe um bom.
3. **Autocomplete enviesado** — sugere primeiro neurônios da mesma disciplina,
   depois do semestre, depois globais. Reduz duplicação mais que qualquer regra.
4. **Contador 2/3 visível.**
5. **Dúvida vira `Nota(tipo='duvida')`** automaticamente vinculada à aula.
   Você não escolhe onde salvar.
6. **Um único campo de texto livre.** Dois campos (anotação + resumo formal)
   resultariam em zero preenchidos.
7. **Sem validação punitiva.** Só tema → `rascunho`, e isso é sucesso.

### Modo recuperação

Não é tela nova: é o mesmo fluxo com "próxima pendente" encadeada, filtrada por
`estado = 'prevista' AND data < hoje`. Meta: 6 aulas em 10 minutos, preenchendo
só o tema.

---

## Criação de tarefa

**A. A partir de uma aula (dominante)** — botão na tela da Aula. Disciplina e
aula já vinculadas. Você preenche título + prazo. ~15 segundos.

**B. Avulsa** — captura rápida global. Vínculos vêm depois.

Campos v0.1: `titulo, descricao_md?, oferta_id?, prazo?, status`.
Status: `nao_iniciada | em_andamento | concluida`.

**Cortado:** prioridade (prazo já ordena) · subtarefas (crie duas) ·
recorrência.

**Mantido:** vínculo com projeto — custo zero via `vinculo`, e há projeto real
desde o dia 1.

Visualizações: hoje · esta semana · atrasadas · próximas entregas.

---

## Descoberta de um Neurônio

Entrada por busca global ou clique em vínculo. A tela responde, nesta ordem,
às duas perguntas fundamentais do RASTRO:

```
┌──────────────────────────────────────────────┐
│  RECURSÃO                    [conceito] ●●●○ │
│  Ativo · 7 reencontros                       │
├──────────────────────────────────────────────┤
│  MINHA DEFINIÇÃO                    [editar] │
│  "Quando uma função chama a si mesma..."     │
│  ↳ 3 versões · primeira: 04/2026     [ver]   │
├──────────────────────────────────────────────┤
│  DE ONDE VEIO                                │
│  Fund. de Programação · 15/09/2026           │
├──────────────────────────────────────────────┤
│  ONDE APARECEU        (linha do tempo ↓)     │
│  2027.1  Estrutura de Dados · Aulas 3, 9     │
│          Projeto Portal UFNT                 │
│  2026.2  Fund. de Programação · 15/09  ←origem│
├──────────────────────────────────────────────┤
│  CONECTADO A                                 │
│  pré-requisito de → Árvores, Backtracking    │
│  relaciona-se com → Pilha, Indução           │
├──────────────────────────────────────────────┤
│  DÚVIDAS ABERTAS                             │
│  "Quando recursão é pior que iteração?"      │
├──────────────────────────────────────────────┤
│  MATERIAIS                                   │
│  Slides Aula 07 · Cap. 4 (link)              │
└──────────────────────────────────────────────┘
```

O bloco **"Onde apareceu", agrupado por semestre em ordem decrescente**, é o
coração do produto. Não é grafo, não é bonito, e entrega ~80% do valor.

---

## Projetos

Entidade fina no v0.1: existe no modelo, **sem tela própria**. Tudo se liga por
`vinculo`, como qualquer nó.

Estados: `ideia | ativo | pausado | concluido | arquivado`.

> **Regra de promoção:** uma ideia só vira `Projeto` quando tiver **ao menos
> uma tarefa concreta** ligada. Promoção exige passo real, não intenção.
> Sem isso, o painel de projetos vira cemitério e você para de olhar.

**Projeto ativo em 2026.2:** *Análise e Redesign do Portal do Aluno da UFNT* —
artigo em estruturação com professora orientadora, candidato a TCC.

> **Um projeto, não três.** Artigo → redesign → TCC é a mesma linha de
> investigação mudando de `estado`. Fragmentar quebraria exatamente a
> continuidade que justifica o RASTRO.

---

## Dúvidas

`Nota(tipo='duvida', status='aberta')`, vinculada a aula, disciplina, neurônio
ou recurso. Ao resolver: `status='resolvida'` + vínculo com o Neurônio que a
resolveu. **A dúvida não é apagada** — o par dúvida/resolução é registro real
da formação.

## Caixa de ideias

Não é entidade — é uma **tela**. Input único que cria `Nota(tipo='ideia')` sem
vínculos. Depois, promovível a tarefa, neurônio ou projeto. Custo de modelo: zero.

---

## Painel Atenção

Substitui ~80% do Ritual C. Todos os sinais são **consultas**, sem IA:

| Sinal | Regra | Ação |
|---|---|---|
| Aulas pendentes | `estado='prevista'` e `data < hoje` | Modo recuperação |
| Sementes esquecidas | sem `definicao_md` há 21+ dias | Escrever 2 linhas |
| Possíveis duplicados | `similaridade > 0.5` | Fundir |
| Neurônio órfão | 1 vínculo, 30+ dias | Conectar ou apagar |
| Dúvida velha | aberta há 30+ dias | Resolver ou arquivar |
| Neurônio dormente | sem vínculo novo há 180 dias | Revisitar |

Nenhum exige que você lembre de nada.
