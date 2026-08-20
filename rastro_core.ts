/**
 * RASTRO — núcleo v0.1
 *
 *   gerarAulasDoSemestre  — geração idempotente da grade prevista
 *   exportar              — dump JSON (fidelidade) + Markdown (sobrevivência)
 *   importar              — restauração a partir do JSON
 *   similares             — detecção de neurônios duplicados (substitui pg_trgm)
 *
 * Dependências: better-sqlite3, jszip
 */

import type Database from "better-sqlite3";

export const SCHEMA_VERSION = 1;

// ============================================================================
// GERAÇÃO DE AULAS
// ============================================================================

interface ResultadoGeracao {
  criadas: number;
  puladasFeriado: number;
  jaExistentes: number;
  anterioresAoRastro: number;
}

/**
 * Gera as aulas previstas de um semestre a partir da grade.
 *
 * GARANTIAS (não negociáveis — são o que torna seguro rodar de novo):
 *   1. Idempotente: nunca duplica aula existente.
 *   2. Nunca sobrescreve aula com conteúdo.
 *   3. Nunca apaga nada. Mudou o horário? Aulas passadas permanecem: são
 *      histórico, não previsão.
 *   4. Blocos contíguos no mesmo dia (ex.: FMC 14:00-17:30 + 17:30-18:20)
 *      viram UMA aula. Agrupamos por (oferta, data), não por horário.
 *   5. Aulas anteriores a `data_adesao` nascem 'anterior_ao_rastro' e não
 *      contam como pendência — o sistema não nasce cobrando dívida.
 */
export function gerarAulasDoSemestre(
  db: Database.Database,
  semestreId: number
): ResultadoGeracao {
  const sem = db
    .prepare("SELECT inicio, fim, data_adesao FROM semestre WHERE id = ?")
    .get(semestreId) as { inicio: string; fim: string; data_adesao: string | null };

  const feriados = new Set(
    (
      db
        .prepare(
          "SELECT data FROM evento WHERE semestre_id = ? AND tipo = 'feriado'"
        )
        .all(semestreId) as { data: string }[]
    ).map((f) => f.data)
  );

  // Agrupa os blocos por (oferta, dia da semana) -> janela única da aula.
  const blocos = db
    .prepare(
      `SELECT h.oferta_id, h.dia_semana,
              MIN(h.hora_inicio) AS hora_inicio,
              MAX(h.hora_fim)    AS hora_fim
         FROM horario h
         JOIN oferta o ON o.id = h.oferta_id
        WHERE o.semestre_id = ?
        GROUP BY h.oferta_id, h.dia_semana`
    )
    .all(semestreId) as {
    oferta_id: number;
    dia_semana: number;
    hora_inicio: string;
    hora_fim: string;
  }[];

  const existe = db.prepare(
    "SELECT 1 FROM aula WHERE oferta_id = ? AND data = ? AND ordem = 1"
  );
  const inserir = db.prepare(
    `INSERT INTO aula (oferta_id, data, ordem, hora_inicio, hora_fim, estado)
     VALUES (?, ?, 1, ?, ?, ?)`
  );

  const r: ResultadoGeracao = {
    criadas: 0,
    puladasFeriado: 0,
    jaExistentes: 0,
    anterioresAoRastro: 0,
  };

  const executar = db.transaction(() => {
    for (const b of blocos) {
      for (const data of datasDoDiaSemana(sem.inicio, sem.fim, b.dia_semana)) {
        if (feriados.has(data)) {
          r.puladasFeriado++;
          continue;
        }
        if (existe.get(b.oferta_id, data)) {
          r.jaExistentes++;
          continue;
        }
        const anterior = sem.data_adesao !== null && data < sem.data_adesao;
        inserir.run(
          b.oferta_id,
          data,
          b.hora_inicio,
          b.hora_fim,
          anterior ? "anterior_ao_rastro" : "prevista"
        );
        anterior ? r.anterioresAoRastro++ : r.criadas++;
      }
    }
  });

  executar();
  return r;
}

/** Datas ISO de um dia da semana (1=segunda) dentro de um intervalo. */
function datasDoDiaSemana(inicio: string, fim: string, dia: number): string[] {
  const out: string[] = [];
  const d = new Date(`${inicio}T12:00:00Z`); // meio-dia evita erro de fuso
  const ate = new Date(`${fim}T12:00:00Z`);
  while (d <= ate) {
    const iso = ((d.getUTCDay() + 6) % 7) + 1; // domingo=0 -> 7
    if (iso === dia) out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

// ============================================================================
// DETECÇÃO DE DUPLICADOS  (substitui pg_trgm no SQLite)
// ============================================================================

function trigramas(s: string): Set<string> {
  const t = ` ${s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")} `;
  const g = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) g.add(t.slice(i, i + 3));
  return g;
}

/** Similaridade de Jaccard entre trigramas. 0 = nada em comum, 1 = idêntico. */
export function similaridade(a: string, b: string): number {
  const ga = trigramas(a);
  const gb = trigramas(b);
  let inter = 0;
  for (const g of ga) if (gb.has(g)) inter++;
  return inter / (ga.size + gb.size - inter);
}

/** Pares de neurônios suspeitos de serem o mesmo. Alimenta o painel Atenção. */
export function duplicadosSuspeitos(db: Database.Database, limiar = 0.5) {
  const ns = db.prepare("SELECT id, nome FROM neuronio").all() as {
    id: number;
    nome: string;
  }[];
  const pares = [];
  for (let i = 0; i < ns.length; i++)
    for (let j = i + 1; j < ns.length; j++) {
      const s = similaridade(ns[i].nome, ns[j].nome);
      if (s >= limiar) pares.push({ a: ns[i], b: ns[j], score: s });
    }
  return pares.sort((x, y) => y.score - x.score);
}

// ============================================================================
// EXPORTAÇÃO
// ============================================================================

const TABELAS = [
  "semestre", "disciplina", "oferta", "horario", "aula",
  "neuronio", "definicao_versao", "neuronio_alias",
  "nota", "tarefa", "projeto", "recurso", "evento", "vinculo",
] as const;

/** Dump completo com IDs. É o que permite reimportar sem perda. */
export function exportarJSON(db: Database.Database) {
  const dados: Record<string, unknown[]> = {};
  for (const t of TABELAS) dados[t] = db.prepare(`SELECT * FROM ${t}`).all();
  return {
    schema_version: SCHEMA_VERSION,
    exportado_em: new Date().toISOString(),
    dados,
  };
}

/**
 * Árvore de Markdown com frontmatter e links [[wiki]].
 * Abre direto no Obsidian. É o seguro contra o RASTRO morrer:
 * se o sistema acabar, você não perde nada — abre a pasta e continua.
 */
export function exportarMarkdown(db: Database.Database): Map<string, string> {
  const arquivos = new Map<string, string>();

  const neuronios = db.prepare("SELECT * FROM neuronio ORDER BY nome").all() as any[];
  for (const n of neuronios) {
    const ocorr = db
      .prepare(
        `SELECT data, tema, disciplina, semestre FROM v_neuronio_ocorrencia
          WHERE neuronio_id = ? ORDER BY data`
      )
      .all(n.id) as any[];
    const conex = db
      .prepare(
        `SELECT x.nome, v.rotulo FROM v_vinculo_bidir v
           JOIN neuronio x ON x.id = v.b_id
          WHERE v.a_tipo='neuronio' AND v.a_id=? AND v.b_tipo='neuronio'`
      )
      .all(n.id) as any[];

    arquivos.set(
      `neuronios/${n.slug}.md`,
      [
        "---",
        `tipo: neuronio`,
        `nome: ${n.nome}`,
        `categoria: ${n.tipo}`,
        `estado: ${n.estado}`,
        `origem: ${ocorr[0] ? `${ocorr[0].data} ${ocorr[0].disciplina}` : n.origem_manual ?? "—"}`,
        "---",
        "",
        n.definicao_md ?? "_Ainda é uma semente: sem definição própria._",
        "",
        "## Onde apareceu",
        ...ocorr.map((o) => `- ${o.data} · ${o.disciplina} · ${o.tema ?? "—"}`),
        "",
        "## Conectado a",
        ...conex.map((c) => `- [[${c.nome}]] (${c.rotulo})`),
      ].join("\n")
    );
  }

  const aulas = db
    .prepare(
      `SELECT a.*, d.nome AS disciplina, d.sigla, s.rotulo AS semestre
         FROM aula a
         JOIN oferta o ON o.id = a.oferta_id
         JOIN disciplina d ON d.id = o.disciplina_id
         JOIN semestre s ON s.id = o.semestre_id
        WHERE a.estado IN ('rascunho','registrada')
        ORDER BY a.data`
    )
    .all() as any[];

  for (const a of aulas) {
    const neus = db
      .prepare(
        `SELECT n.nome FROM v_vinculo_bidir v JOIN neuronio n ON n.id = v.b_id
          WHERE v.a_tipo='aula' AND v.a_id=? AND v.b_tipo='neuronio'`
      )
      .all(a.id) as any[];
    const slug = a.disciplina.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    arquivos.set(
      `aulas/${a.semestre}/${slug}/${a.data}.md`,
      [
        "---",
        `tipo: aula`,
        `data: ${a.data}`,
        `disciplina: ${a.disciplina}`,
        `estado: ${a.estado}`,
        "---",
        "",
        `# ${a.tema ?? "(sem tema)"}`,
        "",
        a.corpo_md ?? "",
        "",
        "## Neurônios",
        ...neus.map((n) => `- [[${n.nome}]]`),
      ].join("\n")
    );
  }

  return arquivos;
}

// ============================================================================
// IMPORTAÇÃO
// ============================================================================

/**
 * Restaura a partir do JSON. Escreve os IDs originais para preservar os
 * vínculos (que são polimórficos e não sobrevivem a remapeamento).
 *
 * Exige banco VAZIO. Um export nunca testado não é backup, é esperança:
 * rode isto uma vez por semestre num arquivo .db limpo e confira as contagens.
 */
export function importarJSON(
  db: Database.Database,
  pacote: ReturnType<typeof exportarJSON>
) {
  if (pacote.schema_version !== SCHEMA_VERSION)
    throw new Error(
      `Schema incompatível: arquivo v${pacote.schema_version}, sistema v${SCHEMA_VERSION}. Migre antes de importar.`
    );

  const contagens: Record<string, number> = {};

  db.transaction(() => {
    db.pragma("foreign_keys = OFF"); // ordem de inserção não importa dentro da transação
    for (const t of TABELAS) {
      const linhas = (pacote.dados[t] ?? []) as Record<string, unknown>[];
      if (!linhas.length) {
        contagens[t] = 0;
        continue;
      }
      const cols = Object.keys(linhas[0]);
      const stmt = db.prepare(
        `INSERT INTO ${t} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`
      );
      for (const l of linhas) stmt.run(cols.map((c) => l[c] as never));
      contagens[t] = linhas.length;
    }
    db.pragma("foreign_keys = ON");
  })();

  const orfaos = db
    .prepare(
      `SELECT COUNT(*) AS n FROM vinculo v
        WHERE (v.origem_tipo='neuronio'
               AND NOT EXISTS (SELECT 1 FROM neuronio x WHERE x.id=v.origem_id))
           OR (v.destino_tipo='neuronio'
               AND NOT EXISTS (SELECT 1 FROM neuronio x WHERE x.id=v.destino_id))
           OR (v.origem_tipo='aula'
               AND NOT EXISTS (SELECT 1 FROM aula x WHERE x.id=v.origem_id))
           OR (v.destino_tipo='aula'
               AND NOT EXISTS (SELECT 1 FROM aula x WHERE x.id=v.destino_id))`
    )
    .get() as { n: number };

  return { contagens, vinculosOrfaos: orfaos.n };
}
