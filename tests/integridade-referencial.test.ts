/**
 * Integridade referencial.
 *
 * O SQLite desliga chaves estrangeiras por padrao e nao avisa quando estao
 * desligadas — a insercao invalida simplesmente passa. Estes testes existem
 * para que esse silencio nunca seja confundido com "esta funcionando".
 *
 * Cada politica de ON DELETE aqui carrega uma decisao de dominio:
 *   RESTRICT  na disciplina — o catalogo canonico sobrevive aos semestres.
 *   CASCADE   no semestre e na oferta — apagar o container leva o conteudo.
 *   SET NULL  em tarefa e recurso — o registro pessoal sobrevive a oferta.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { bancoLimpo, capturarErro, type Conexao } from './apoio';

let conexao: Conexao;

beforeEach(() => {
  conexao = bancoLimpo();
  conexao.sqlite.exec(`
    INSERT INTO semestre (rotulo, inicio, fim) VALUES ('2026.2', '2026-08-03', '2026-12-05');
    INSERT INTO disciplina (nome, sigla) VALUES ('Matemática Discreta', 'MAD');
    INSERT INTO oferta (disciplina_id, semestre_id) VALUES (1, 1);
    INSERT INTO aula (oferta_id, data) VALUES (1, '2026-09-03');
  `);
});

afterEach(() => {
  conexao.sqlite.close();
});

function contar(tabela: string): number {
  return (conexao.sqlite.prepare(`SELECT count(*) AS n FROM ${tabela}`).get() as { n: number })
    .n;
}

describe('chaves estrangeiras ativas', () => {
  it('o PRAGMA esta ligado nesta conexao', () => {
    expect(conexao.sqlite.pragma('foreign_keys', { simple: true })).toBe(1);
  });

  it('recusa oferta apontando para semestre inexistente', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec('INSERT INTO oferta (disciplina_id, semestre_id) VALUES (1, 999)'),
    );
    expect(erro).toMatch(/FOREIGN KEY constraint failed/i);
  });

  it('recusa aula apontando para oferta inexistente', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(`INSERT INTO aula (oferta_id, data) VALUES (999, '2026-09-03')`),
    );
    expect(erro).toMatch(/FOREIGN KEY constraint failed/i);
  });

  it('nao deixa orfaos apos verificacao global', () => {
    expect(conexao.sqlite.pragma('foreign_key_check')).toEqual([]);
  });
});

describe('ON DELETE RESTRICT — disciplina', () => {
  it('impede apagar disciplina que ainda tem oferta', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec('DELETE FROM disciplina WHERE id = 1'),
    );
    expect(erro).toMatch(/FOREIGN KEY constraint failed/i);
    expect(contar('disciplina')).toBe(1);
  });
});

describe('ON DELETE CASCADE — semestre e oferta', () => {
  it('apagar o semestre leva ofertas e aulas junto', () => {
    conexao.sqlite.exec('DELETE FROM semestre WHERE id = 1');
    expect(contar('oferta')).toBe(0);
    expect(contar('aula')).toBe(0);
    // A disciplina e catalogo canonico: sobrevive ao semestre.
    expect(contar('disciplina')).toBe(1);
  });

  it('apagar a oferta leva horarios e aulas junto', () => {
    conexao.sqlite.exec(
      `INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
       VALUES (1, 4, '14:00', '17:30')`,
    );
    conexao.sqlite.exec('DELETE FROM oferta WHERE id = 1');
    expect(contar('horario')).toBe(0);
    expect(contar('aula')).toBe(0);
  });

  it('apagar a oferta leva os eventos daquela oferta', () => {
    conexao.sqlite.exec(
      `INSERT INTO evento (semestre_id, oferta_id, titulo, tipo, data)
       VALUES (1, 1, 'Prova', 'prova', '2026-09-03')`,
    );
    conexao.sqlite.exec('DELETE FROM oferta WHERE id = 1');
    expect(contar('evento')).toBe(0);
  });

  it('apagar o neuronio leva definicoes e aliases junto', () => {
    conexao.sqlite.exec(`
      INSERT INTO neuronio (nome, slug) VALUES ('Recursão', 'recursao');
      INSERT INTO definicao_versao (neuronio_id, texto_md) VALUES (1, 'v1');
      INSERT INTO neuronio_alias (neuronio_id, texto) VALUES (1, 'recursividade');
    `);
    conexao.sqlite.exec('DELETE FROM neuronio WHERE id = 1');
    expect(contar('definicao_versao')).toBe(0);
    expect(contar('neuronio_alias')).toBe(0);
  });
});

describe('ON DELETE SET NULL — o registro pessoal sobrevive', () => {
  it('tarefa perde a oferta mas continua existindo', () => {
    conexao.sqlite.exec(
      `INSERT INTO tarefa (titulo, oferta_id) VALUES ('Lista 1', 1)`,
    );
    conexao.sqlite.exec('DELETE FROM semestre WHERE id = 1');

    const linha = conexao.sqlite
      .prepare('SELECT titulo, oferta_id FROM tarefa')
      .get() as { titulo: string; oferta_id: number | null };
    expect(linha).toEqual({ titulo: 'Lista 1', oferta_id: null });
  });

  it('recurso perde a aula mas continua existindo', () => {
    conexao.sqlite.exec(
      `INSERT INTO recurso (titulo, url, aula_id, disciplina_id)
       VALUES ('Slide', 'https://exemplo.org/s.pdf', 1, 1)`,
    );
    conexao.sqlite.exec('DELETE FROM aula WHERE id = 1');

    const linha = conexao.sqlite
      .prepare('SELECT aula_id, disciplina_id FROM recurso')
      .get() as { aula_id: number | null; disciplina_id: number | null };
    expect(linha).toEqual({ aula_id: null, disciplina_id: 1 });
  });

  it('definicao_versao perde o semestre mas preserva o texto', () => {
    conexao.sqlite.exec(`
      INSERT INTO neuronio (nome, slug) VALUES ('Recursão', 'recursao');
      INSERT INTO definicao_versao (neuronio_id, texto_md, semestre_id) VALUES (1, 'v1', 1);
    `);
    conexao.sqlite.exec('DELETE FROM semestre WHERE id = 1');

    const linha = conexao.sqlite
      .prepare('SELECT texto_md, semestre_id FROM definicao_versao')
      .get() as { texto_md: string; semestre_id: number | null };
    expect(linha).toEqual({ texto_md: 'v1', semestre_id: null });
  });
});

describe('vinculo polimorfico (ADR-006)', () => {
  it('nao tem FK — o banco nao valida o alvo, e isso e deliberado', () => {
    const fks = conexao.sqlite.pragma('foreign_key_list(vinculo)');
    expect(fks).toEqual([]);
  });

  it('aceita apontar para um id que nao existe', () => {
    // Consequencia aceita no ADR-006: a integridade do vinculo e
    // responsabilidade da aplicacao, nao do banco. O teste registra o
    // comportamento real para que ninguem se surpreenda depois.
    conexao.sqlite.exec(
      `INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
       VALUES ('neuronio', 4242, 'aula', 1)`,
    );
    expect(contar('vinculo')).toBe(1);
  });
});
