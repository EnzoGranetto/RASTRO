# Especificação — Bot de captura (RASTRO v0.2)

> Escrita em 14/12/2026, depois de um semestre de uso real do fluxo antigo.
> Substitui a tela de captura descrita em `fluxos.md` como entrada principal.

---

## 1. Por que esta especificação existe

O RASTRO v0.1 foi desenhado em torno de um ritual: registrar cada aula, todo
dia, no PC, em ~90 segundos. O README já dizia que **o inimigo é o atrito**.

Depois de um semestre, o veredito é claro: **o ritual não pegou.** Não por ser
longo demais, mas por exigir *abrir o computador*. Nenhuma economia de
segundos resolve isso.

Ao mesmo tempo, descobriu-se algo mais importante: **o hábito já existe, em
outro lugar.** Há meses existe um grupo de WhatsApp só com o usuário, chamado
"Agenda", onde ele escreve prazos, provas, conteúdos e ideias — no celular, em
sala, sem esforço.

> O erro do v0.1 não foi o formulário. Foi querer que o usuário trocasse de
> ferramenta. A correção é inverter: **a conversa vira a entrada; o RASTRO
> vira o que processa, conecta e devolve.**

### O que o uso real revelou

| Observação | Consequência de projeto |
|---|---|
| Prazos e provas sempre vão pro grupo | O hábito existe; basta redirecionar |
| O usuário **apaga** o que já foi concluído | Ele apaga porque buscar é ruim — resolver a busca preserva o histórico |
| Resumos de aula nunca foram escritos | Corte: esse ciclo já é resolvido fora do RASTRO |
| Fotos do quadro → Gemini → caderno no tablet | Corte: não duplicar um fluxo que funciona |
| Conteúdo de prova vem listado pelo professor | **Os neurônios saem daqui**, sem ritual de escrita |

---

## 2. Escopo

### Dentro

- Bot de Telegram recebendo **texto solto**, como já se escreve hoje
- Interpretação por IA: data, disciplina, tipo, conceitos
- Pergunta curta quando houver ambiguidade real
- Correção por resposta no próprio chat
- Busca (a dor concreta de hoje)
- Agenda: o que vence, o que passou
- Conclusão sem perda: some da lista, continua no histórico

### Fora, com motivo

| Item | Motivo |
|---|---|
| Foto do quadro / OCR | Já resolvido: fotos → Gemini → caderno no tablet. Duplicar é refazer o que funciona |
| Resumo gerado por IA | Mesmo motivo. E resumo gerado não é entendimento próprio |
| Storage de arquivos | Continua fora, como no v0.1. As fotos já vivem no tablet |
| Registro diário de aula | **Causa da falha do v0.1.** Não volta |
| Interface web | Só depois do bot rodando com dados reais |
| Pergunta semanal de revisão | Boa ideia, mas depende de hábito consolidado. Reavaliar no 3º período |

> **Corte mais importante:** o RASTRO deixa de tentar ser um segundo Obsidian.
> O conteúdo e o entendimento vivem no caderno do tablet. O RASTRO é o
> **índice e o calendário** — a parte que nenhuma ferramenta genérica sabe,
> porque depende da grade, dos prazos e das provas do usuário.

---

## 3. O que o bot aceita

Quatro tipos, todos na mesma caixa de texto. O usuário **não** escolhe o tipo.

### 3.1 Avaliação / prazo

```
01/12 Prova de Fundamentos da Matemática
Prova - 5 pontos
Trabalho - 5 pontos

03/12 Prova de Matemática Discreta
08/12 Prova substitutiva de Matemática Discreta
11/12 Exames finais de Matemática
```

→ **4 eventos, 2 disciplinas, 1 ambiguidade.**

```
📅 01/12 · Prova FMC (5 pts)
📅 01/12 · Trabalho FMC (5 pts)
📅 03/12 · Prova MAD
📅 08/12 · Substitutiva MAD
❓ 11/12 · Exame final — FMC ou Discreta?
```

### 3.2 Trabalho com tópicos

```
Trabalho da teoria dos Grupos entregar para o Professor
Eduardo na quarta-feira.
- tópicos: Definição propriedade e exemplo
```

```
📝 Trabalho · FMC · quarta 16/12
🧠 Teoria dos grupos
```

### 3.3 Conteúdo cobrado (o mais valioso)

```
Descobrir Domínio e imagem
Ver se é injetiva sobrejetiva
Encontrar função inversa
Função composta
Questão 3, 6 · Tem chances: 11,12 · Não vai cair: 4,10
```

```
🧠 MAD · 6 conceitos cobrados
   domínio e imagem · injetiva/sobrejetiva
   função inversa · função composta
📌 texto original guardado
```

> O trecho sobre questões numeradas **não é interpretado**: depende de uma
> lista que o bot não tem. Fica no texto original e pronto.

### 3.4 Ideia

```
Software para gestão de fazenda
IA que transcreva o prontuário
```

→ `Nota(tipo='ideia')`. Vira projeto só quando ganhar uma tarefa concreta
(regra já definida em `fluxos.md`).

> Caso real: *"IA que transcreva o prontuário"* foi escrito em agosto/2026. Em
> dezembro, a mesma ideia reapareceu como proposta de transcrição de quadro —
> sem que o usuário soubesse que já a tivera. Recuperar isso é função do RASTRO.

---

## 4. Regras de interpretação

**R1 — Uma mensagem pode virar vários eventos.** A unidade de registro é o
evento, não a mensagem.

**R2 — O texto original é sempre guardado, inteiro e intacto.** A interpretação
pode errar; o original não. É a mesma lógica do princípio 5 do README.

**R3 — Ambiguidade vira pergunta, nunca chute.** Uma pergunta, resposta de uma
palavra. Casos: disciplina indefinida ("Matemática" com duas candidatas), dia
da semana relativo ("quarta-feira"), ano omitido perto da virada.

**R4 — Sem resposta, o evento é salvo como pendente de revisão.** O bot não
bloqueia e não insiste. Silêncio não pode custar o registro.

**R5 — Correção em linguagem natural.** Responder *"é discreta"* ou *"não, dia
12"* ajusta o último evento. Sem comandos, sem sintaxe.

**R6 — Conceitos entram como semente.** Mantém a especificação de neurônios:
sem definição própria, não aparece na busca principal. A diferença é que agora
a semente nasce sozinha, a partir do que o professor cobrou.

**R7 — Nada é apagado.** Concluído sai da lista ativa e permanece no histórico.
É isto que corrige o hábito de apagar para não acumular.

---

## 5. O que o bot devolve

| Comando / pergunta | Resposta |
|---|---|
| `/hoje` | Prazos de hoje e amanhã |
| `/semana` | Semana corrente + atrasados |
| texto livre de busca | Resultados por tipo (FTS5, já implementado) |
| `/ideias` | Caixa de ideias |
| `/conceito <nome>` | Onde apareceu, quando, em qual disciplina |

Busca é a função que resolve a dor real de hoje. Deve existir **desde o
primeiro dia útil do bot**, não depois.

---

## 6. Impacto no que já está construído

### Preservado integralmente

- `src/lib/db/schema.ts` — as 14 tabelas
- `migrations/0000` e `0001` — estrutura, views e FTS5
- `seed/2026-2.ts` — base para o seed de 2027.1
- Especificação de neurônios, ADR-002 a ADR-007

Nada do trabalho de modelagem se perde. Muda a **entrada**, não o modelo.

### Precisa mudar

| O quê | Mudança |
|---|---|
| **ADR-001** | Cai. Bot não funciona em `localhost` com o PC desligado. Exige hospedagem — o cenário C que já estava documentado como destino |
| **ADR-005** | Adendo: dependência de um provedor de LLM |
| **`evento.tipo`** | Adicionar `substitutiva` e `exame_final`. Um `CHECK` a mais. Em 7 períodos, saber em quais disciplinas houve substitutiva é informação real |
| **`fluxos.md`** | A tela de captura deixa de ser a entrada principal |
| **ADR novo (008)** | Interpretação por IA: o que se guarda, o que se infere, o que se pergunta |

### Sobre a camada de IA

O v0.1 adiava a IA para a v0.3, com a justificativa de construir primeiro uma
base de dados sólida. A base existe. E o semestre de uso confirmou o que já se
suspeitava na época: **sem IA, o registro não acontece.** A IA deixa de ser
camada sobre a base e passa a ser a porta de entrada dela.

---

## 7. Riscos

**O usuário escreve no WhatsApp, não no Telegram.** Este é o risco real, e não
tem como contorná-lo: WhatsApp não tem API pessoal viável (a de negócios é paga
e burocrática; bibliotecas não oficiais quebram e violam os termos). A troca é
pequena — mesmo gesto, outro app, conversa fixada no topo — mas é troca. **É a
única hipótese que o projeto precisa testar antes de qualquer outra coisa.**

**Custo recorrente.** Hospedagem + chamadas de LLM. O volume é baixo (dezenas
de mensagens por mês), então o custo também. Mas deixa de ser zero.

**Interpretação errada em silêncio.** Mitigado por R2 (original sempre
guardado) e R5 (correção trivial). Nunca eliminado.

**Disponibilidade.** Se o bot cair, o usuário escreve e nada acontece. A
mensagem fica no Telegram — nada se perde — mas a confiança sim. Reprocessar
mensagens não respondidas deve existir desde o início.

---

## 8. Ordem de construção

Férias de dez/2026 a fev/2027 — e o 2º período começa com o bot já rodando, em
vez de tentar entrar no meio do semestre como em 2026.2.

| # | Etapa | Pronto quando |
|---|---|---|
| 1 | Bot no ar, guardando texto cru | Mensagem enviada aparece no banco |
| 2 | Interpretação por IA | Os 3 exemplos reais da seção 3 saem corretos |
| 3 | Busca | Achar "teoria dos grupos" em 1 mensagem |
| 4 | Agenda e conclusão | `/semana` responde certo |
| 5 | **Teste de 2 semanas sem código novo** | O usuário escreveu lá, não no WhatsApp |
| 6 | Interface web + design | Só depois do item 5 |

> O item 5 não é opcional. Se o teste falhar, nenhuma funcionalidade adicional
> salva o projeto — e a conclusão honesta seria que o RASTRO não deve existir.

### Pendente para o 2º período

- Grade curricular de 2027.1 (disciplinas, dias, horários)
- Calendário acadêmico (início, fim, feriados)
- Seed novo, reaproveitando `seed/2026-2.ts`
