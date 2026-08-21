-- =============================================================================
-- RASTRO — Schema v0.1  (SQLite 3.38+)
-- Enzo Afonso Quirino Granetto · Engenharia de Software · UFNT Araguaína
--
-- REGRAS PARA MIGRAÇÃO FUTURA AO POSTGRESQL:
--   1. Datas sempre TEXT ISO 'YYYY-MM-DD'; timestamps ISO-8601 UTC.
--   2. Booleanos como INTEGER 0/1 com CHECK.
--   3. Nenhuma função específica do SQLite fora do módulo de busca (FTS5).
--   4. PRAGMA foreign_keys = ON em TODA conexão (SQLite desliga por padrão!).
-- =============================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- =============================================================================
-- ESTRUTURA ACADÊMICA
-- =============================================================================

CREATE TABLE semestre (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    rotulo       TEXT    NOT NULL UNIQUE,        -- '2026.2'
    periodo      INTEGER,                        -- nº do período do curso
    inicio       TEXT    NOT NULL,               -- 'YYYY-MM-DD'
    fim          TEXT    NOT NULL,
    data_adesao  TEXT,                           -- aulas anteriores não viram pendência
    ativo        INTEGER NOT NULL DEFAULT 0 CHECK (ativo IN (0,1)),
    criado_em    TEXT    NOT NULL DEFAULT (datetime('now')),
    CHECK (fim > inicio)
);

CREATE UNIQUE INDEX semestre_um_ativo ON semestre (ativo) WHERE ativo = 1;

-- Catálogo canônico: NÃO pertence a semestre. Sobrevive a repetições.
CREATE TABLE disciplina (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nome      TEXT NOT NULL UNIQUE,
    sigla     TEXT,
    codigo    TEXT,
    criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- A disciplina cursada num semestre específico.
CREATE TABLE oferta (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    disciplina_id INTEGER NOT NULL REFERENCES disciplina(id) ON DELETE RESTRICT,
    semestre_id   INTEGER NOT NULL REFERENCES semestre(id)   ON DELETE CASCADE,
    turma         TEXT,                                       -- 'ESFOT14'
    professor     TEXT,
    situacao      TEXT NOT NULL DEFAULT 'cursando'
                  CHECK (situacao IN ('cursando','aprovado','reprovado','trancado')),
    cor           TEXT,
    criado_em     TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (disciplina_id, semestre_id)
);

-- Blocos da grade. Vários blocos no mesmo dia = UMA aula (ver gerarAulas).
CREATE TABLE horario (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    oferta_id   INTEGER NOT NULL REFERENCES oferta(id) ON DELETE CASCADE,
    dia_semana  INTEGER NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),  -- 1=segunda
    hora_inicio TEXT    NOT NULL,                                     -- 'HH:MM'
    hora_fim    TEXT    NOT NULL,
    local       TEXT,
    CHECK (hora_fim > hora_inicio),
    UNIQUE (oferta_id, dia_semana, hora_inicio)
);

-- =============================================================================
-- AULA
-- =============================================================================

CREATE TABLE aula (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    oferta_id     INTEGER NOT NULL REFERENCES oferta(id) ON DELETE CASCADE,
    data          TEXT    NOT NULL,
    ordem         INTEGER NOT NULL DEFAULT 1,
    hora_inicio   TEXT,
    hora_fim      TEXT,
    tema          TEXT,
    corpo_md      TEXT,
    estado        TEXT NOT NULL DEFAULT 'prevista'
                  CHECK (estado IN ('prevista','rascunho','registrada',
                                    'cancelada','anterior_ao_rastro')),
    motivo_cancel TEXT,
    registrada_em TEXT,
    criado_em     TEXT NOT NULL DEFAULT (datetime('now')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (oferta_id, data, ordem)
);

CREATE INDEX aula_data_idx     ON aula (data DESC);
CREATE INDEX aula_pendente_idx ON aula (data) WHERE estado = 'prevista';

-- =============================================================================
-- NEURÔNIO
-- =============================================================================

CREATE TABLE neuronio (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    nome          TEXT NOT NULL UNIQUE,
    slug          TEXT NOT NULL UNIQUE,
    tipo          TEXT NOT NULL DEFAULT 'conceito'
                  CHECK (tipo IN ('conceito','tecnica','tecnologia')),
    definicao_md  TEXT,                       -- vazio/NULL => ainda é semente
    estado        TEXT NOT NULL DEFAULT 'semente'
                  CHECK (estado IN ('semente','ativo','consolidado','dormente')),
    origem_manual TEXT,
    criado_em     TEXT NOT NULL DEFAULT (datetime('now')),
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX neuronio_estado_idx ON neuronio (estado);

-- Evolução do entendimento ao longo dos semestres.
CREATE TABLE definicao_versao (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    neuronio_id INTEGER NOT NULL REFERENCES neuronio(id) ON DELETE CASCADE,
    texto_md    TEXT    NOT NULL,
    semestre_id INTEGER REFERENCES semestre(id) ON DELETE SET NULL,
    criada_em   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX definicao_versao_idx ON definicao_versao (neuronio_id, criada_em DESC);

CREATE TABLE neuronio_alias (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    neuronio_id INTEGER NOT NULL REFERENCES neuronio(id) ON DELETE CASCADE,
    texto       TEXT    NOT NULL UNIQUE
);

-- =============================================================================
-- NOTA · TAREFA · PROJETO · RECURSO · EVENTO
-- =============================================================================

CREATE TABLE nota (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo         TEXT NOT NULL CHECK (tipo IN ('resumo','duvida','ideia','anotacao')),
    titulo       TEXT,
    corpo_md     TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'aberta'
                 CHECK (status IN ('aberta','resolvida','arquivada')),
    resolvida_em TEXT,
    criado_em    TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (status <> 'resolvida' OR resolvida_em IS NOT NULL)
);

CREATE INDEX nota_pendente_idx ON nota (tipo, criado_em) WHERE status = 'aberta';

CREATE TABLE tarefa (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo       TEXT NOT NULL,
    descricao_md TEXT,
    oferta_id    INTEGER REFERENCES oferta(id) ON DELETE SET NULL,
    prazo        TEXT,
    status       TEXT NOT NULL DEFAULT 'nao_iniciada'
                 CHECK (status IN ('nao_iniciada','em_andamento','concluida')),
    concluida_em TEXT,
    criado_em    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX tarefa_prazo_idx ON tarefa (prazo) WHERE status <> 'concluida';

CREATE TABLE projeto (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    nome         TEXT NOT NULL UNIQUE,
    descricao_md TEXT,
    estado       TEXT NOT NULL DEFAULT 'ideia'
                 CHECK (estado IN ('ideia','ativo','pausado','concluido','arquivado')),
    criado_em    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE recurso (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo        TEXT NOT NULL,
    url           TEXT,
    caminho_local TEXT,
    tipo          TEXT CHECK (tipo IN ('slide','pdf','video','artigo','codigo','link','outro')),
    disciplina_id INTEGER REFERENCES disciplina(id) ON DELETE SET NULL,
    aula_id       INTEGER REFERENCES aula(id)       ON DELETE SET NULL,
    criado_em     TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (url IS NOT NULL OR caminho_local IS NOT NULL)
);

CREATE TABLE evento (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    semestre_id INTEGER NOT NULL REFERENCES semestre(id) ON DELETE CASCADE,
    oferta_id   INTEGER REFERENCES oferta(id) ON DELETE CASCADE,
    titulo      TEXT NOT NULL,
    tipo        TEXT NOT NULL CHECK (tipo IN ('prova','entrega','feriado','outro')),
    data        TEXT NOT NULL,
    hora_inicio TEXT,
    observacao  TEXT
);

CREATE INDEX evento_data_idx ON evento (data);

-- =============================================================================
-- VINCULO — o coração do RASTRO
-- =============================================================================

CREATE TABLE vinculo (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    origem_tipo  TEXT NOT NULL CHECK (origem_tipo IN
                 ('aula','neuronio','nota','tarefa','projeto','recurso','disciplina','oferta','evento')),
    origem_id    INTEGER NOT NULL,
    destino_tipo TEXT NOT NULL CHECK (destino_tipo IN
                 ('aula','neuronio','nota','tarefa','projeto','recurso','disciplina','oferta','evento')),
    destino_id   INTEGER NOT NULL,
    rotulo       TEXT NOT NULL DEFAULT 'relaciona_se_com'
                 CHECK (rotulo IN ('relaciona_se_com','pre_requisito_de','parte_de','contrasta_com')),
    fonte        TEXT NOT NULL DEFAULT 'manual'
                 CHECK (fonte IN ('manual','sugerido','importado')),
    criado_em    TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (NOT (origem_tipo = destino_tipo AND origem_id = destino_id))
);

CREATE UNIQUE INDEX vinculo_unico
    ON vinculo (origem_tipo, origem_id, destino_tipo, destino_id, rotulo);
CREATE INDEX vinculo_origem_idx  ON vinculo (origem_tipo, origem_id);
CREATE INDEX vinculo_destino_idx ON vinculo (destino_tipo, destino_id);

-- Rótulos simétricos são gravados UMA vez, em ordem canônica pela aplicação.
CREATE VIEW v_vinculo_bidir AS
    SELECT id, origem_tipo AS a_tipo, origem_id AS a_id,
           destino_tipo AS b_tipo, destino_id AS b_id, rotulo, criado_em
      FROM vinculo
    UNION ALL
    SELECT id, destino_tipo, destino_id, origem_tipo, origem_id, rotulo, criado_em
      FROM vinculo;

-- "Onde este neurônio apareceu" — base da tela do Neurônio.
CREATE VIEW v_neuronio_ocorrencia AS
SELECT v.b_id AS neuronio_id, a.id AS aula_id, a.data, a.tema,
       d.id AS disciplina_id, d.nome AS disciplina, s.rotulo AS semestre
  FROM v_vinculo_bidir v
  JOIN aula       a ON a.id = v.a_id AND v.a_tipo = 'aula'
  JOIN oferta     o ON o.id = a.oferta_id
  JOIN disciplina d ON d.id = o.disciplina_id
  JOIN semestre   s ON s.id = o.semestre_id
 WHERE v.b_tipo = 'neuronio' AND a.estado <> 'cancelada';

-- =============================================================================
-- BUSCA (FTS5) — único trecho específico do SQLite. Isolar em busca.ts.
-- =============================================================================

CREATE VIRTUAL TABLE busca USING fts5(
    entidade_tipo UNINDEXED,
    entidade_id   UNINDEXED,
    titulo,
    corpo,
    tokenize = "unicode61 remove_diacritics 2"
);

-- =============================================================================
-- SEED — 2026.2 · UFNT Araguaína · Engenharia de Software · 1º período
-- =============================================================================

INSERT INTO semestre (rotulo, periodo, inicio, fim, data_adesao, ativo)
VALUES ('2026.2', 1, '2026-08-03', '2026-12-05', '2026-08-20', 1);

INSERT INTO disciplina (nome, sigla) VALUES
    ('Fundamentos de Programação',                 'FUP'),
    ('Fundamentos da Matemática para Computação',  'FMC'),
    ('Redação Científica',                         'REC'),
    ('Matemática Discreta',                        'MAD'),
    ('Inglês Instrumental',                        'INI');

INSERT INTO oferta (disciplina_id, semestre_id, turma, cor)
SELECT d.id, s.id,
       CASE d.sigla WHEN 'FUP' THEN 'ESFOTV11' WHEN 'FMC' THEN 'ESFOT12'
                    WHEN 'REC' THEN 'ESFOT13'  WHEN 'MAD' THEN 'ESFOT14'
                    ELSE 'ESFOT15' END,
       CASE d.sigla WHEN 'FUP' THEN '#059669' WHEN 'FMC' THEN '#2563EB'
                    WHEN 'REC' THEN '#D97706' WHEN 'MAD' THEN '#7C3AED'
                    ELSE '#DC2626' END
  FROM disciplina d, semestre s WHERE s.rotulo = '2026.2';

-- Grade: 1=segunda ... 5=sexta
-- ATENCAO: REC e FUP foram TROCADAS pela professora por causa dos feriados de
-- segunda (07/09, 05/10, 12/10, 02/11). REC assumiu a segunda; FUP foi para a
-- quarta. Registrar isso como Nota vinculada as duas ofertas.
INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
SELECT o.id, 1, '14:00', '17:30' FROM oferta o JOIN disciplina d ON d.id=o.disciplina_id WHERE d.sigla='REC';
-- FMC: dois blocos na terça => a geração os une em UMA aula 14:00-18:20
INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
SELECT o.id, 2, '14:00', '17:30' FROM oferta o JOIN disciplina d ON d.id=o.disciplina_id WHERE d.sigla='FMC';
INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
SELECT o.id, 2, '17:30', '18:20' FROM oferta o JOIN disciplina d ON d.id=o.disciplina_id WHERE d.sigla='FMC';
INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
SELECT o.id, 3, '14:00', '17:30' FROM oferta o JOIN disciplina d ON d.id=o.disciplina_id WHERE d.sigla='FUP';
INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
SELECT o.id, 4, '14:00', '17:30' FROM oferta o JOIN disciplina d ON d.id=o.disciplina_id WHERE d.sigla='MAD';
INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
SELECT o.id, 5, '14:00', '17:30' FROM oferta o JOIN disciplina d ON d.id=o.disciplina_id WHERE d.sigla='INI';

-- Feriados — CONFERIR no calendário acadêmico oficial da UFNT antes de gerar aulas.
INSERT INTO evento (semestre_id, titulo, tipo, data)
SELECT s.id, v.titulo, 'feriado', v.data FROM semestre s,
 (SELECT '2026-09-07' AS data, 'Independência'            AS titulo UNION ALL
  SELECT '2026-10-05',        'Criação do Tocantins'             UNION ALL
  SELECT '2026-10-12',        'N. Sra. Aparecida'                UNION ALL
  SELECT '2026-10-28',        'Dia do Servidor Público'          UNION ALL
  SELECT '2026-11-02',        'Finados'                          UNION ALL
  SELECT '2026-11-20',        'Consciência Negra') v
WHERE s.rotulo = '2026.2';

-- Projeto de pesquisa em estruturação com orientadora.
INSERT INTO projeto (nome, descricao_md, estado) VALUES
 ('Análise e Redesign do Portal do Aluno da UFNT',
  'Artigo científico e proposta de redesign do Portal do Aluno. Em estruturação com professora orientadora; ainda não formalmente aprovado. Candidato a desdobramento em TCC.',
  'ativo');

-- Primeiro vínculo Projeto -> Disciplina (Redação Científica alimenta o artigo).
INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id, rotulo)
SELECT 'projeto', p.id, 'disciplina', d.id, 'relaciona_se_com'
  FROM projeto p, disciplina d
 WHERE p.nome LIKE 'Análise e Redesign%' AND d.sigla = 'REC';

-- Registro historico da troca de dias (informacao real da formacao).
INSERT INTO nota (tipo, titulo, corpo_md)
VALUES ('anotacao', 'Troca de dias: REC <-> FUP',
 'Em 2026.2 a professora trocou os dias de Redacao Cientifica e Fundamentos de Programacao por causa dos feriados de segunda-feira (07/09, 05/10, 12/10, 02/11). REC passou para segunda e FUP para quarta. Efeito: FUP perde 1 aula (28/10) em vez de 4; REC perde 4 em vez de 1.');

INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
SELECT 'nota', n.id, 'oferta', o.id
  FROM nota n, oferta o JOIN disciplina d ON d.id = o.disciplina_id
 WHERE n.titulo LIKE 'Troca de dias%' AND d.sigla IN ('REC','FUP');
