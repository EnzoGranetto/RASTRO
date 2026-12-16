/**
 * RASTRO — Schema Drizzle (SQLite)
 *
 * FONTE DE VERDADE da estrutura do banco.
 *
 * Traduzido de docs/decisoes/anexos/rastro_schema_sqlite_v0_1-referencia.sql,
 * que permanece apenas como referencia historica/tecnica e NAO e aplicado.
 *
 * Regras herdadas do ADR-002 (migracao futura ao PostgreSQL):
 *   1. Datas sempre TEXT ISO 'YYYY-MM-DD'; timestamps ISO-8601.
 *   2. Booleanos como INTEGER 0/1 com CHECK.
 *   3. Nenhuma funcao especifica do SQLite fora do modulo de busca (FTS5).
 *   4. PRAGMA foreign_keys = ON em TODA conexao — ver src/lib/db/index.ts.
 *
 * As views (v_vinculo_bidir, v_neuronio_ocorrencia) e a tabela virtual FTS5
 * (busca) nao sao expressaveis no DSL do Drizzle e vivem na migration custom
 * 0001. Elas sao parte do schema mesmo assim.
 */
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/** `datetime('now')` como default de coluna. */
const agora = sql`(datetime('now'))`;

// =============================================================================
// ESTRUTURA ACADEMICA
// =============================================================================

export const semestre = sqliteTable(
  'semestre',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    rotulo: text('rotulo').notNull().unique(), // '2026.2'
    periodo: integer('periodo'), // numero do periodo do curso
    inicio: text('inicio').notNull(), // 'YYYY-MM-DD'
    fim: text('fim').notNull(),
    dataAdesao: text('data_adesao'), // aulas anteriores nao viram pendencia
    ativo: integer('ativo').notNull().default(0),
    criadoEm: text('criado_em').notNull().default(agora),
  },
  (t) => [
    check('semestre_ativo_bool', sql`${t.ativo} IN (0,1)`),
    check('semestre_periodo_valido', sql`${t.fim} > ${t.inicio}`),
    // No maximo um semestre ativo em todo o banco.
    uniqueIndex('semestre_um_ativo').on(t.ativo).where(sql`${t.ativo} = 1`),
  ],
);

/** Catalogo canonico: NAO pertence a semestre. Sobrevive a repeticoes. */
export const disciplina = sqliteTable('disciplina', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull().unique(),
  sigla: text('sigla'),
  codigo: text('codigo'),
  criadoEm: text('criado_em').notNull().default(agora),
});

/** A disciplina cursada num semestre especifico. */
export const oferta = sqliteTable(
  'oferta',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    disciplinaId: integer('disciplina_id')
      .notNull()
      .references(() => disciplina.id, { onDelete: 'restrict' }),
    semestreId: integer('semestre_id')
      .notNull()
      .references(() => semestre.id, { onDelete: 'cascade' }),
    turma: text('turma'), // 'ESFOT14'
    professor: text('professor'),
    situacao: text('situacao').notNull().default('cursando'),
    cor: text('cor'),
    criadoEm: text('criado_em').notNull().default(agora),
  },
  (t) => [
    check(
      'oferta_situacao_valida',
      sql`${t.situacao} IN ('cursando','aprovado','reprovado','trancado')`,
    ),
    uniqueIndex('oferta_disciplina_semestre').on(t.disciplinaId, t.semestreId),
  ],
);

/** Blocos da grade. Varios blocos no mesmo dia = UMA aula (ver ADR-004). */
export const horario = sqliteTable(
  'horario',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    ofertaId: integer('oferta_id')
      .notNull()
      .references(() => oferta.id, { onDelete: 'cascade' }),
    diaSemana: integer('dia_semana').notNull(), // 1=segunda ... 7=domingo
    horaInicio: text('hora_inicio').notNull(), // 'HH:MM'
    horaFim: text('hora_fim').notNull(),
    local: text('local'),
  },
  (t) => [
    check('horario_dia_valido', sql`${t.diaSemana} BETWEEN 1 AND 7`),
    check('horario_intervalo_valido', sql`${t.horaFim} > ${t.horaInicio}`),
    uniqueIndex('horario_unico').on(t.ofertaId, t.diaSemana, t.horaInicio),
  ],
);

// =============================================================================
// AULA
// =============================================================================

export const aula = sqliteTable(
  'aula',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    ofertaId: integer('oferta_id')
      .notNull()
      .references(() => oferta.id, { onDelete: 'cascade' }),
    data: text('data').notNull(),
    ordem: integer('ordem').notNull().default(1),
    horaInicio: text('hora_inicio'),
    horaFim: text('hora_fim'),
    tema: text('tema'),
    corpoMd: text('corpo_md'),
    estado: text('estado').notNull().default('prevista'),
    motivoCancel: text('motivo_cancel'),
    registradaEm: text('registrada_em'),
    criadoEm: text('criado_em').notNull().default(agora),
    atualizadoEm: text('atualizado_em').notNull().default(agora),
  },
  (t) => [
    check(
      'aula_estado_valido',
      sql`${t.estado} IN ('prevista','rascunho','registrada','cancelada','anterior_ao_rastro')`,
    ),
    uniqueIndex('aula_unica').on(t.ofertaId, t.data, t.ordem),
    index('aula_data_idx').on(sql`${t.data} DESC`),
    index('aula_pendente_idx').on(t.data).where(sql`${t.estado} = 'prevista'`),
  ],
);

// =============================================================================
// NEURONIO
// =============================================================================

export const neuronio = sqliteTable(
  'neuronio',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    nome: text('nome').notNull().unique(),
    slug: text('slug').notNull().unique(),
    tipo: text('tipo').notNull().default('conceito'),
    definicaoMd: text('definicao_md'), // vazio/NULL => ainda e semente
    estado: text('estado').notNull().default('semente'),
    origemManual: text('origem_manual'),
    criadoEm: text('criado_em').notNull().default(agora),
    atualizadoEm: text('atualizado_em').notNull().default(agora),
  },
  (t) => [
    check('neuronio_tipo_valido', sql`${t.tipo} IN ('conceito','tecnica','tecnologia')`),
    check(
      'neuronio_estado_valido',
      sql`${t.estado} IN ('semente','ativo','consolidado','dormente')`,
    ),
    index('neuronio_estado_idx').on(t.estado),
  ],
);

/** Evolucao do entendimento ao longo dos semestres. */
export const definicaoVersao = sqliteTable(
  'definicao_versao',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    neuronioId: integer('neuronio_id')
      .notNull()
      .references(() => neuronio.id, { onDelete: 'cascade' }),
    textoMd: text('texto_md').notNull(),
    semestreId: integer('semestre_id').references(() => semestre.id, {
      onDelete: 'set null',
    }),
    criadaEm: text('criada_em').notNull().default(agora),
  },
  (t) => [index('definicao_versao_idx').on(t.neuronioId, sql`${t.criadaEm} DESC`)],
);

export const neuronioAlias = sqliteTable('neuronio_alias', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  neuronioId: integer('neuronio_id')
    .notNull()
    .references(() => neuronio.id, { onDelete: 'cascade' }),
  texto: text('texto').notNull().unique(),
});

// =============================================================================
// NOTA · TAREFA · PROJETO · RECURSO · EVENTO
// =============================================================================

export const nota = sqliteTable(
  'nota',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tipo: text('tipo').notNull(),
    titulo: text('titulo'),
    corpoMd: text('corpo_md').notNull(),
    status: text('status').notNull().default('aberta'),
    resolvidaEm: text('resolvida_em'),
    criadoEm: text('criado_em').notNull().default(agora),
  },
  (t) => [
    check('nota_tipo_valido', sql`${t.tipo} IN ('resumo','duvida','ideia','anotacao')`),
    check('nota_status_valido', sql`${t.status} IN ('aberta','resolvida','arquivada')`),
    check(
      'nota_resolvida_tem_data',
      sql`${t.status} <> 'resolvida' OR ${t.resolvidaEm} IS NOT NULL`,
    ),
    index('nota_pendente_idx').on(t.tipo, t.criadoEm).where(sql`${t.status} = 'aberta'`),
  ],
);

export const tarefa = sqliteTable(
  'tarefa',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    titulo: text('titulo').notNull(),
    descricaoMd: text('descricao_md'),
    ofertaId: integer('oferta_id').references(() => oferta.id, { onDelete: 'set null' }),
    prazo: text('prazo'),
    status: text('status').notNull().default('nao_iniciada'),
    concluidaEm: text('concluida_em'),
    criadoEm: text('criado_em').notNull().default(agora),
  },
  (t) => [
    check(
      'tarefa_status_valido',
      sql`${t.status} IN ('nao_iniciada','em_andamento','concluida')`,
    ),
    index('tarefa_prazo_idx').on(t.prazo).where(sql`${t.status} <> 'concluida'`),
  ],
);

export const projeto = sqliteTable(
  'projeto',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    nome: text('nome').notNull().unique(),
    descricaoMd: text('descricao_md'),
    estado: text('estado').notNull().default('ideia'),
    criadoEm: text('criado_em').notNull().default(agora),
  },
  (t) => [
    check(
      'projeto_estado_valido',
      sql`${t.estado} IN ('ideia','ativo','pausado','concluido','arquivado')`,
    ),
  ],
);

export const recurso = sqliteTable(
  'recurso',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    titulo: text('titulo').notNull(),
    url: text('url'),
    caminhoLocal: text('caminho_local'),
    tipo: text('tipo'),
    disciplinaId: integer('disciplina_id').references(() => disciplina.id, {
      onDelete: 'set null',
    }),
    aulaId: integer('aula_id').references(() => aula.id, { onDelete: 'set null' }),
    criadoEm: text('criado_em').notNull().default(agora),
  },
  (t) => [
    check(
      'recurso_tipo_valido',
      sql`${t.tipo} IN ('slide','pdf','video','artigo','codigo','link','outro')`,
    ),
    // ADR-007: recurso e ponteiro, nunca upload — precisa de ao menos um endereco.
    check(
      'recurso_tem_endereco',
      sql`${t.url} IS NOT NULL OR ${t.caminhoLocal} IS NOT NULL`,
    ),
  ],
);

export const evento = sqliteTable(
  'evento',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    semestreId: integer('semestre_id')
      .notNull()
      .references(() => semestre.id, { onDelete: 'cascade' }),
    ofertaId: integer('oferta_id').references(() => oferta.id, { onDelete: 'cascade' }),
    titulo: text('titulo').notNull(),
    tipo: text('tipo').notNull(),
    data: text('data').notNull(),
    horaInicio: text('hora_inicio'),
    observacao: text('observacao'),
  },
  (t) => [
    check('evento_tipo_valido', sql`${t.tipo} IN ('prova','entrega','feriado','outro')`),
    index('evento_data_idx').on(t.data),
  ],
);

// =============================================================================
// VINCULO — o coracao do RASTRO (ADR-006)
// =============================================================================

/** Entidades que podem estar nas duas pontas de um vinculo. */
export const TIPOS_VINCULAVEIS = [
  'aula',
  'neuronio',
  'nota',
  'tarefa',
  'projeto',
  'recurso',
  'disciplina',
  'oferta',
  'evento',
] as const;

export type TipoVinculavel = (typeof TIPOS_VINCULAVEIS)[number];

const listaTipos = sql.raw(TIPOS_VINCULAVEIS.map((t) => `'${t}'`).join(','));

export const vinculo = sqliteTable(
  'vinculo',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    origemTipo: text('origem_tipo').$type<TipoVinculavel>().notNull(),
    origemId: integer('origem_id').notNull(),
    destinoTipo: text('destino_tipo').$type<TipoVinculavel>().notNull(),
    destinoId: integer('destino_id').notNull(),
    rotulo: text('rotulo').notNull().default('relaciona_se_com'),
    fonte: text('fonte').notNull().default('manual'),
    criadoEm: text('criado_em').notNull().default(agora),
  },
  (t) => [
    check('vinculo_origem_tipo_valido', sql`${t.origemTipo} IN (${listaTipos})`),
    check('vinculo_destino_tipo_valido', sql`${t.destinoTipo} IN (${listaTipos})`),
    check(
      'vinculo_rotulo_valido',
      sql`${t.rotulo} IN ('relaciona_se_com','pre_requisito_de','parte_de','contrasta_com')`,
    ),
    check('vinculo_fonte_valida', sql`${t.fonte} IN ('manual','sugerido','importado')`),
    // Nada se vincula a si mesmo.
    check(
      'vinculo_sem_laco',
      sql`NOT (${t.origemTipo} = ${t.destinoTipo} AND ${t.origemId} = ${t.destinoId})`,
    ),
    uniqueIndex('vinculo_unico').on(
      t.origemTipo,
      t.origemId,
      t.destinoTipo,
      t.destinoId,
      t.rotulo,
    ),
    index('vinculo_origem_idx').on(t.origemTipo, t.origemId),
    index('vinculo_destino_idx').on(t.destinoTipo, t.destinoId),
  ],
);

// =============================================================================
// MENSAGEM — entrada crua do bot (docs/especificacao-bot.md)
// =============================================================================

/**
 * O texto exatamente como chegou, antes de qualquer interpretacao.
 *
 * Regra R2 da especificacao do bot: o original e guardado inteiro e intacto,
 * porque a interpretacao pode errar. Os eventos, tarefas e neuronios que vierem
 * a ser extraidos daqui sao derivados; esta linha e a evidencia.
 */
export const mensagem = sqliteTable(
  'mensagem',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    origem: text('origem'),
    origemMensagemId: text('origem_mensagem_id'), // message_id do Telegram
    texto: text('texto').notNull(),
    recebidaEm: text('recebida_em').notNull(), // ISO-8601
    processadaEm: text('processada_em'),
    estado: text('estado').default('crua'),
  },
  (t) => [
    check('mensagem_origem_valida', sql`${t.origem} IN ('telegram')`),
    check(
      'mensagem_estado_valido',
      sql`${t.estado} IN ('crua','interpretada','ignorada')`,
    ),
  ],
);
