# Especificação — Neurônios

> `Neurônio` é o nome do conceito na interface. No banco, a tabela é
> `neuronio`. São a mesma entidade — não existe "Conceito" separado.

## Definição

> **Um Neurônio é uma unidade de conhecimento que você consegue explicar com
> as suas próprias palavras e que espera reencontrar em outro momento da
> graduação.**

Três cláusulas, cada uma excluindo algo:

| Cláusula | Exclui |
|---|---|
| **unidade de conhecimento** | Eventos, arquivos, tarefas, disciplinas. "Aula de 12/03" não é neurônio. |
| **que você consegue explicar** | Tags. Sem 2 linhas próprias, é *semente*, não neurônio. |
| **que espera reencontrar** | Trivialidades. "Ponto e vírgula em Java" não é neurônio. |

**Teste operacional:**
> *"Se eu vir esse nome daqui a 2 anos, ele me devolve alguma coisa — ou é só
> uma palavra?"*

## Tipos

Três, e apenas três. Só três se comportam de forma diferente.

| Tipo | O que é | Exemplos |
|---|---|---|
| `conceito` | Ideia abstrata | Recursão, complexidade assintótica, acoplamento |
| `tecnica` | Algo que se *faz* | Análise de complexidade, modelagem de casos de uso |
| `tecnologia` | Algo concreto e versionável | Python, Git, Figma, SQLite |

**Descartados e por quê:** *Disciplina* e *Projeto* já são entidades —
duplicar quebraria a integridade. *Dúvida* e *Ideia* são `Nota` com status.
*Algoritmo, Linguagem, Ferramenta, Método, Princípio* colapsam nos três acima:
distinção sem diferença funcional.

Começar apertado é deliberado — dividir depois é fácil; fundir 300 registros
mal classificados, não.

## Estados

| Estado | Significado | Como muda |
|---|---|---|
| `semente` | Apareceu, sem definição própria | Automático na criação |
| `ativo` | Tem definição própria + ≥1 vínculo | Automático ao escrever a definição |
| `consolidado` | Você sente que domina | **Manual apenas** |
| `dormente` | Sem vínculo novo há 180+ dias | Calculado |

`consolidado` **nunca** é automático. Automatizar significaria medir domínio
por contagem de vínculos, o que é falso.

## Regras de criação

Ordem de decisão durante a captura:

```
Termo digitado
  → existe neurônio com esse nome ou alias?  → VINCULA
  → existe algo muito parecido?              → VINCULA + adiciona alias
  → é caso específico de algo que existe?    → VINCULA ao geral
  → é realmente novo?                        → CRIA SEMENTE
```

O terceiro caso é o que mais gera lixo. "Requisito funcional" e "requisito não
funcional" **não** são dois neurônios — são um ("Requisitos de software").
Separe depois, se a distinção ficar rica.

> **Regra prática:** prefira o neurônio mais geral que ainda seja útil.

### Semente ≠ Neurônio

Criar semente custa 2 segundos — intencionalmente barato, porque captura tem
que ser barata. Mas a semente **não aparece na busca principal** nem no futuro
grafo até ter `definicao_md`. Isso separa captura de curadoria.

### Teto: 3 neurônios por aula

Não é limitação técnica. É disciplina de produto. Quem marca 8 conceitos por
aula está fazendo tagging, não aprendizado. O contador fica **visível** (`2/3`)
— restrição sentida, não escondida.

Isto importa mais em Matemática Discreta, que tenta gerar 40 neurônios num
semestre. Prefira "Lógica proposicional" a criar conjunção, disjunção,
implicação e tabela-verdade separadamente.

## Origem e uso

Ambos derivam da mesma tabela `vinculo`. **Não existem campos separados.**

- **Origem** = vínculo mais antigo entre o neurônio e uma Aula. Calculado.
  Campo `origem_manual` cobre o caso "eu já sabia isso antes da graduação".
- **Uso** = todos os demais vínculos, em ordem decrescente.

A view `v_neuronio_ocorrencia` implementa isso.

## Conexões

Vínculo neurônio↔neurônio, **quatro rótulos apenas**:

| Rótulo | Direcional? | Uso |
|---|---|---|
| `pre_requisito_de` | Sim | Única que carrega ordem de aprendizado |
| `parte_de` | Sim | Hierarquia |
| `relaciona_se_com` | Não | Padrão |
| `contrasta_com` | Não | Útil para estudo |

Rótulos simétricos são gravados **uma vez**, em ordem canônica pela aplicação.
Consultas usam a view `v_vinculo_bidir`.

> Todo sistema que inventa 15 tipos de relação acaba com 95% dos vínculos no
> tipo genérico. Quatro basta.

## Evolução ao longo dos semestres

`definicao_md` é **versionada** na tabela `definicao_versao`, com data e
semestre. Ver sua definição de "recursão" do 1º período ao lado da do 5º é,
provavelmente, a coisa mais valiosa que o RASTRO entrega — mais que o grafo.

## Mecanismos anti-tag

Cinco, todos no MVP:

1. **Semente ≠ neurônio** — sem definição, fora da busca principal.
2. **Fusão** — obrigatória. Um vira alias do outro, vínculos migram.
   Você **vai** criar duplicados; o sistema precisa perdoar.
3. **Painel de higiene** — sementes esquecidas, órfãos, nomes similares
   (via `duplicadosSuspeitos`, já que SQLite não tem `pg_trgm`).
4. **Teto de 3 por aula.**
5. **Contador de reencontros visível** (`●●○`). Feedback visual desestimula
   proliferação melhor que qualquer regra.

## Calibragem esperada — 2026.2

Disciplinas não são iguais, e o sistema **não deve exigir simetria**:

| Disciplina | Densidade | Papel |
|---|---|---|
| Matemática Discreta | Alta, hierárquica | Teste de `pre_requisito_de` |
| Fund. Matemática p/ Computação | Alta, sobreposta a MAD | **Teste de deduplicação** |
| Fundamentos de Programação | Média-alta, prática | Teste de `tecnica`/`tecnologia` |
| Redação Científica | Baixa | Teste de vínculo Neurônio→Projeto |
| Inglês Instrumental | Muito baixa | **Teste de contenção: 2–3 no semestre inteiro** |

Inglês Instrumental gerar quase nada é **correto**, não falha. Um sistema que
exige o mesmo esforço de toda disciplina é abandonado por causa da mais chata.

MAD e FMC vão se sobrepor — é o primeiro caso real de "mesmo neurônio em duas
disciplinas", a tese central do RASTRO. Se não ficar óbvio no primeiro mês, o
desenho está errado.
