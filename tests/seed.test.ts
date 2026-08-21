/**
 * Seed de 2026.2.
 *
 * Aqui os testes conferem FATOS da formacao, nao apenas mecanica de insercao.
 * Se a grade real mudar, e este arquivo que deve falhar primeiro.
 *
 * O seed recebe a conexao ja aberta (ver seed/2026-2.ts): abrir ':memory:'
 * dentro do seed criaria um segundo banco, vazio, e o teste conferiria nada.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ROTULO_SEMESTRE, semear2026_2 } from '../seed/2026-2';
import { bancoLimpo, type Conexao } from './apoio';

let conexao: Conexao;
let resultado: ReturnType<typeof semear2026_2>;

beforeEach(() => {
  conexao = bancoLimpo();
  resultado = semear2026_2(conexao);
});

afterEach(() => {
  conexao.sqlite.close();
});

function uma<T>(sql: string, ...params: unknown[]): T {
  return conexao.sqlite.prepare(sql).get(...params) as T;
}

function todas<T>(sql: string, ...params: unknown[]): T[] {
  return conexao.sqlite.prepare(sql).all(...params) as T[];
}

describe('semestre', () => {
  it('registra 2026.2 como o semestre ativo do 1o periodo', () => {
    const s = uma<{
      rotulo: string;
      periodo: number;
      inicio: string;
      fim: string;
      ativo: number;
    }>('SELECT rotulo, periodo, inicio, fim, ativo FROM semestre');

    expect(s).toEqual({
      rotulo: ROTULO_SEMESTRE,
      periodo: 1,
      inicio: '2026-08-03',
      fim: '2026-12-05',
      ativo: 1,
    });
  });

  it('grava a data de adesao em 20/08/2026', () => {
    const s = uma<{ data_adesao: string }>('SELECT data_adesao FROM semestre');
    expect(s.data_adesao).toBe('2026-08-20');
  });

  it('a adesao cai dentro do semestre', () => {
    const s = uma<{ dentro: number }>(
      'SELECT (data_adesao BETWEEN inicio AND fim) AS dentro FROM semestre',
    );
    expect(s.dentro).toBe(1);
  });
});

describe('disciplinas e ofertas', () => {
  it('cria as cinco disciplinas do 1o periodo', () => {
    const siglas = todas<{ sigla: string }>(
      'SELECT sigla FROM disciplina ORDER BY sigla',
    ).map((d) => d.sigla);
    expect(siglas).toEqual(['FMC', 'FUP', 'INI', 'MAD', 'REC']);
  });

  it('liga cada disciplina a uma oferta do semestre', () => {
    const ofertas = todas<{ n: number }>(
      'SELECT count(*) AS n FROM oferta WHERE semestre_id = ?',
      resultado.semestreId,
    );
    expect(ofertas[0]!.n).toBe(5);
  });

  it('toda oferta nasce como cursando e com cor', () => {
    const ofertas = todas<{ situacao: string; cor: string | null; turma: string | null }>(
      'SELECT situacao, cor, turma FROM oferta',
    );
    expect(ofertas).toHaveLength(5);
    for (const o of ofertas) {
      expect(o.situacao).toBe('cursando');
      expect(o.cor).toMatch(/^#[0-9A-F]{6}$/);
      expect(o.turma).toBeTruthy();
    }
  });

  it('devolve o mapa sigla -> oferta_id', () => {
    expect(Object.keys(resultado.ofertaPorSigla).sort()).toEqual([
      'FMC',
      'FUP',
      'INI',
      'MAD',
      'REC',
    ]);
  });
});

describe('grade horaria', () => {
  function diasDe(sigla: string): number[] {
    return todas<{ dia_semana: number }>(
      `SELECT DISTINCT h.dia_semana FROM horario h
         JOIN oferta o     ON o.id = h.oferta_id
         JOIN disciplina d ON d.id = o.disciplina_id
        WHERE d.sigla = ? ORDER BY h.dia_semana`,
      sigla,
    ).map((h) => h.dia_semana);
  }

  it('poe cada disciplina no seu dia real de 2026.2', () => {
    // 1=segunda ... 5=sexta
    expect(diasDe('REC')).toEqual([1]);
    expect(diasDe('FMC')).toEqual([2]);
    expect(diasDe('FUP')).toEqual([3]);
    expect(diasDe('MAD')).toEqual([4]);
    expect(diasDe('INI')).toEqual([5]);
  });

  it('nao coloca duas disciplinas no mesmo dia', () => {
    const colisoes = todas<{ dia_semana: number; n: number }>(
      `SELECT h.dia_semana, count(DISTINCT o.disciplina_id) AS n
         FROM horario h JOIN oferta o ON o.id = h.oferta_id
        GROUP BY h.dia_semana HAVING n > 1`,
    );
    expect(colisoes).toEqual([]);
  });

  it('da a FMC os dois blocos de terca que a geracao vai unir', () => {
    const blocos = todas<{ hora_inicio: string; hora_fim: string }>(
      `SELECT h.hora_inicio, h.hora_fim FROM horario h
         JOIN oferta o     ON o.id = h.oferta_id
         JOIN disciplina d ON d.id = o.disciplina_id
        WHERE d.sigla = 'FMC' ORDER BY h.hora_inicio`,
    );
    expect(blocos).toEqual([
      { hora_inicio: '14:00', hora_fim: '17:30' },
      { hora_inicio: '17:30', hora_fim: '18:20' },
    ]);
  });

  it('cria seis blocos no total — cinco disciplinas, FMC com dois', () => {
    const total = uma<{ n: number }>('SELECT count(*) AS n FROM horario');
    expect(total.n).toBe(6);
  });
});

describe('eventos', () => {
  it('registra os seis feriados do semestre', () => {
    const feriados = todas<{ data: string }>(
      `SELECT data FROM evento WHERE tipo = 'feriado' ORDER BY data`,
    ).map((f) => f.data);

    expect(feriados).toEqual([
      '2026-09-07',
      '2026-10-05',
      '2026-10-12',
      '2026-10-28',
      '2026-11-02',
      '2026-11-20',
    ]);
  });

  it('registra a prova de Matematica Discreta em 03/09/2026', () => {
    const prova = uma<{ titulo: string; data: string; oferta_id: number }>(
      `SELECT titulo, data, oferta_id FROM evento WHERE tipo = 'prova'`,
    );
    expect(prova.data).toBe('2026-09-03');
    expect(prova.titulo).toMatch(/Matemática Discreta/);
    expect(prova.oferta_id).toBe(resultado.ofertaPorSigla['MAD']);
  });

  it('a prova cai numa quinta — o dia de MAD na grade', () => {
    // getUTCDay: 0=domingo ... 4=quinta. A grade usa 1=segunda ... 4=quinta.
    const diaJs = new Date('2026-09-03T00:00:00Z').getUTCDay();
    expect(diaJs).toBe(4);

    const diaDaGrade = uma<{ dia_semana: number }>(
      `SELECT h.dia_semana FROM horario h
         JOIN oferta o     ON o.id = h.oferta_id
         JOIN disciplina d ON d.id = o.disciplina_id
        WHERE d.sigla = 'MAD'`,
    );
    expect(diaDaGrade.dia_semana).toBe(4);
  });

  it('todos os eventos pertencem ao semestre semeado', () => {
    const fora = uma<{ n: number }>(
      'SELECT count(*) AS n FROM evento WHERE semestre_id <> ?',
      resultado.semestreId,
    );
    expect(fora.n).toBe(0);
  });
});

describe('a troca REC <-> FUP nao vira registro historico', () => {
  it('nao cria nota alguma', () => {
    const total = uma<{ n: number }>('SELECT count(*) AS n FROM nota');
    expect(total.n).toBe(0);
  });

  it('a grade guarda so o estado final, sem vestigio da troca', () => {
    const vestigios = uma<{ n: number }>(
      `SELECT count(*) AS n FROM vinculo WHERE origem_tipo = 'nota' OR destino_tipo = 'nota'`,
    );
    expect(vestigios.n).toBe(0);
  });
});

describe('projeto', () => {
  it('cria o projeto de pesquisa como ativo', () => {
    const p = uma<{ nome: string; estado: string }>('SELECT nome, estado FROM projeto');
    expect(p.estado).toBe('ativo');
    expect(p.nome).toMatch(/Portal do Aluno/);
  });

  it('vincula o projeto a Redacao Cientifica', () => {
    const v = uma<{ origem_tipo: string; destino_tipo: string; rotulo: string }>(
      'SELECT origem_tipo, destino_tipo, rotulo FROM vinculo',
    );
    expect(v).toEqual({
      origem_tipo: 'projeto',
      destino_tipo: 'disciplina',
      rotulo: 'relaciona_se_com',
    });

    const alvo = uma<{ sigla: string }>(
      `SELECT d.sigla FROM vinculo v JOIN disciplina d ON d.id = v.destino_id
        WHERE v.destino_tipo = 'disciplina'`,
    );
    expect(alvo.sigla).toBe('REC');
  });
});

describe('integridade apos o seed', () => {
  it('nao deixa nenhum orfao', () => {
    expect(conexao.sqlite.pragma('foreign_key_check')).toEqual([]);
  });

  it('nao gera aula nenhuma — isso e da proxima etapa', () => {
    const total = uma<{ n: number }>('SELECT count(*) AS n FROM aula');
    expect(total.n).toBe(0);
  });
});

describe('semear duas vezes', () => {
  it('recusa em vez de duplicar a grade', () => {
    expect(() => semear2026_2(conexao)).toThrow(/ja esta semeado/i);
  });

  it('nao deixa residuo apos a recusa', () => {
    try {
      semear2026_2(conexao);
    } catch {
      // esperado
    }
    const total = uma<{ n: number }>('SELECT count(*) AS n FROM semestre');
    expect(total.n).toBe(1);
  });
});

describe('conexao ja aberta (P6)', () => {
  it('semeia o mesmo banco que o teste inspeciona', () => {
    // O ponto do ajuste: o seed nao abre banco proprio. Uma segunda conexao
    // em memoria seria outro banco — este teste falharia se o seed voltasse a
    // abrir a conexao por conta propria.
    const outro = bancoLimpo();
    try {
      const antes = outro.sqlite
        .prepare('SELECT count(*) AS n FROM semestre')
        .get() as { n: number };
      expect(antes.n).toBe(0);

      semear2026_2(outro);

      const depois = outro.sqlite
        .prepare('SELECT count(*) AS n FROM semestre')
        .get() as { n: number };
      expect(depois.n).toBe(1);
    } finally {
      outro.sqlite.close();
    }
  });
});
