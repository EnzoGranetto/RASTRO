/**
 * Estrutura do banco: as migrations produzem exatamente o schema esperado.
 *
 * Este arquivo e a rede de seguranca contra a divergencia mais cara possivel
 * no RASTRO — schema.ts dizer uma coisa e o banco em disco ser outra.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { bancoLimpo, TABELAS_ESPERADAS, type Conexao } from './apoio';

let conexao: Conexao;

beforeEach(() => {
  conexao = bancoLimpo();
});

afterEach(() => {
  conexao.sqlite.close();
});

function nomesDe(tipo: string): string[] {
  return conexao.sqlite
    .prepare(
      `SELECT name FROM sqlite_master
        WHERE type = ? AND name NOT LIKE 'sqlite_%'
          AND name NOT LIKE '__drizzle%'
        ORDER BY name`,
    )
    .all(tipo)
    .map((linha) => (linha as { name: string }).name);
}

describe('tabelas', () => {
  it('cria as 14 tabelas do dominio', () => {
    const tabelas = nomesDe('table').filter((n) => !n.startsWith('busca'));
    expect(tabelas).toEqual([...TABELAS_ESPERADAS]);
    expect(tabelas).toHaveLength(14);
  });

  it('nao deixa tabela do dominio sem chave primaria', () => {
    for (const tabela of TABELAS_ESPERADAS) {
      const colunas = conexao.sqlite.prepare(`PRAGMA table_info(${tabela})`).all() as {
        name: string;
        pk: number;
      }[];
      const pk = colunas.filter((c) => c.pk > 0);
      expect(pk.map((c) => c.name), `${tabela} deveria ter PK`).toEqual(['id']);
    }
  });
});

describe('views', () => {
  it('cria as duas views da migration custom', () => {
    expect(nomesDe('view')).toEqual(['v_neuronio_ocorrencia', 'v_vinculo_bidir']);
  });

  it('v_vinculo_bidir devolve as duas direcoes de cada vinculo', () => {
    conexao.sqlite.exec(`
      INSERT INTO neuronio (nome, slug) VALUES ('Recursao', 'recursao');
      INSERT INTO projeto  (nome) VALUES ('Projeto X');
      INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
      VALUES ('projeto', 1, 'neuronio', 1);
    `);

    const linhas = conexao.sqlite
      .prepare('SELECT a_tipo, b_tipo FROM v_vinculo_bidir ORDER BY a_tipo')
      .all() as { a_tipo: string; b_tipo: string }[];

    expect(linhas).toEqual([
      { a_tipo: 'neuronio', b_tipo: 'projeto' },
      { a_tipo: 'projeto', b_tipo: 'neuronio' },
    ]);
  });
});

describe('indices', () => {
  const esperados = [
    'aula_data_idx',
    'aula_pendente_idx',
    'aula_unica',
    'definicao_versao_idx',
    'evento_data_idx',
    'horario_unico',
    'neuronio_estado_idx',
    'nota_pendente_idx',
    'oferta_disciplina_semestre',
    'semestre_um_ativo',
    'tarefa_prazo_idx',
    'vinculo_destino_idx',
    'vinculo_origem_idx',
    'vinculo_unico',
  ];

  it('cria todos os indices nomeados do schema', () => {
    const indices = nomesDe('index');
    for (const nome of esperados) {
      expect(indices, `indice ${nome} ausente`).toContain(nome);
    }
  });

  it('mantem os indices parciais como parciais', () => {
    const parciais = conexao.sqlite
      .prepare(
        `SELECT name, sql FROM sqlite_master
          WHERE type = 'index' AND sql LIKE '%WHERE%' ORDER BY name`,
      )
      .all() as { name: string }[];

    expect(parciais.map((p) => p.name)).toEqual([
      'aula_pendente_idx',
      'nota_pendente_idx',
      'semestre_um_ativo',
      'tarefa_prazo_idx',
    ]);
  });
});

describe('pragmas', () => {
  it('liga foreign_keys na conexao', () => {
    expect(conexao.sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
  });
});
