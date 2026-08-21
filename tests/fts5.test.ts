/**
 * Busca global (FTS5).
 *
 * ADR-002, item 6: este e o unico trecho do schema que NAO migra para o
 * PostgreSQL. Os testes descrevem o comportamento esperado da busca, nao a
 * implementacao — quando a busca virar `tsvector`, este arquivo continua
 * valendo e vira a especificacao do que a reescrita precisa preservar.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { bancoLimpo, type Conexao } from './apoio';

let conexao: Conexao;

function indexar(
  tipo: string,
  id: number,
  titulo: string,
  corpo: string,
): void {
  conexao.sqlite
    .prepare(
      'INSERT INTO busca (entidade_tipo, entidade_id, titulo, corpo) VALUES (?, ?, ?, ?)',
    )
    .run(tipo, id, titulo, corpo);
}

function buscar(termo: string): { entidade_tipo: string; entidade_id: number }[] {
  return conexao.sqlite
    .prepare(
      `SELECT entidade_tipo, entidade_id FROM busca
        WHERE busca MATCH ? ORDER BY rank`,
    )
    .all(termo) as { entidade_tipo: string; entidade_id: number }[];
}

beforeEach(() => {
  conexao = bancoLimpo();
  indexar('neuronio', 1, 'Recursão', 'Função que chama a si mesma até um caso base.');
  indexar('neuronio', 2, 'Indução matemática', 'Técnica de prova sobre os naturais.');
  indexar('aula', 10, 'Análise combinatória', 'Princípio multiplicativo e permutações.');
  indexar('nota', 20, 'Dúvida sobre grafos', 'Diferença entre árvore e grafo acíclico.');
});

afterEach(() => {
  conexao.sqlite.close();
});

describe('tabela virtual', () => {
  it('existe e usa fts5', () => {
    const linha = conexao.sqlite
      .prepare(`SELECT sql FROM sqlite_master WHERE name = 'busca'`)
      .get() as { sql: string };
    expect(linha.sql).toMatch(/fts5/i);
  });
});

describe('busca por termo', () => {
  it('encontra pelo titulo', () => {
    expect(buscar('recursão')).toEqual([{ entidade_tipo: 'neuronio', entidade_id: 1 }]);
  });

  it('encontra pelo corpo', () => {
    expect(buscar('permutações')).toEqual([{ entidade_tipo: 'aula', entidade_id: 10 }]);
  });

  it('devolve vazio quando nada casa', () => {
    expect(buscar('kubernetes')).toEqual([]);
  });

  it('ignora maiusculas e minusculas', () => {
    expect(buscar('RECURSÃO')).toHaveLength(1);
  });
});

describe('acentos — remove_diacritics 2', () => {
  it('encontra texto acentuado digitando sem acento', () => {
    // O motivo de existir do tokenizer: ninguem digita acento na busca.
    expect(buscar('recursao')).toEqual([{ entidade_tipo: 'neuronio', entidade_id: 1 }]);
    expect(buscar('inducao')).toEqual([{ entidade_tipo: 'neuronio', entidade_id: 2 }]);
    expect(buscar('duvida')).toEqual([{ entidade_tipo: 'nota', entidade_id: 20 }]);
  });

  it('encontra texto sem acento digitando com acento', () => {
    expect(buscar('grafós')).toHaveLength(1);
  });

  it('trata cedilha como c', () => {
    expect(buscar('funcao')).toEqual([{ entidade_tipo: 'neuronio', entidade_id: 1 }]);
  });
});

describe('colunas UNINDEXED', () => {
  it('nao encontra pelo tipo da entidade', () => {
    // entidade_tipo e UNINDEXED: buscar 'neuronio' nao pode devolver todos os
    // neuronios, senao a busca vira listagem.
    expect(buscar('neuronio')).toEqual([]);
  });

  it('mas devolve tipo e id para quem achou pelo texto', () => {
    const achados = buscar('grafo');
    expect(achados[0]).toEqual({ entidade_tipo: 'nota', entidade_id: 20 });
  });
});

describe('consulta com varios termos', () => {
  it('exige todos os termos por padrao', () => {
    expect(buscar('arvore grafo')).toHaveLength(1);
    expect(buscar('arvore recursao')).toHaveLength(0);
  });

  it('aceita prefixo com asterisco', () => {
    expect(buscar('permut*')).toHaveLength(1);
  });
});
