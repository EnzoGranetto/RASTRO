-- Views e busca FTS5 — objetos que o DSL do Drizzle nao expressa.
--
-- Fazem parte do schema tanto quanto as tabelas de 0000; vivem aqui porque
-- drizzle-kit nao os gera. Alterar estes objetos exige uma NOVA migration
-- custom, nunca editar esta.
--
-- ADR-002, item 6: o FTS5 e o unico trecho que nao migra para PostgreSQL.
-- Na migracao ele vira `tsvector` e so `busca.ts` e reescrito.

-- Rotulos simetricos sao gravados UMA vez, em ordem canonica pela aplicacao.
-- Esta view devolve as duas direcoes para quem le (ADR-006).
CREATE VIEW v_vinculo_bidir AS
    SELECT id, origem_tipo AS a_tipo, origem_id AS a_id,
           destino_tipo AS b_tipo, destino_id AS b_id, rotulo, criado_em
      FROM vinculo
    UNION ALL
    SELECT id, destino_tipo, destino_id, origem_tipo, origem_id, rotulo, criado_em
      FROM vinculo;
--> statement-breakpoint

-- "Onde este neuronio apareceu" — base da tela do Neuronio.
CREATE VIEW v_neuronio_ocorrencia AS
SELECT v.b_id AS neuronio_id, a.id AS aula_id, a.data, a.tema,
       d.id AS disciplina_id, d.nome AS disciplina, s.rotulo AS semestre
  FROM v_vinculo_bidir v
  JOIN aula       a ON a.id = v.a_id AND v.a_tipo = 'aula'
  JOIN oferta     o ON o.id = a.oferta_id
  JOIN disciplina d ON d.id = o.disciplina_id
  JOIN semestre   s ON s.id = o.semestre_id
 WHERE v.b_tipo = 'neuronio' AND a.estado <> 'cancelada';
--> statement-breakpoint

-- Busca global. `remove_diacritics 2` faz "grafo" encontrar "gráfico" e
-- "recursao" encontrar "recursão" — indispensavel para digitacao em portugues.
CREATE VIRTUAL TABLE busca USING fts5(
    entidade_tipo UNINDEXED,
    entidade_id   UNINDEXED,
    titulo,
    corpo,
    tokenize = "unicode61 remove_diacritics 2"
);
