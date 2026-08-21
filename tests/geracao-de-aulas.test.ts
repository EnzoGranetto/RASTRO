/**
 * Geracao e reconciliacao contra o banco real, com o seed real de 2026.2.
 *
 * As regras puras ja estao cobertas em regras-grade.test.ts. O que se prova
 * aqui e a integracao: a grade que o seed escreveu produz as aulas certas, e
 * as cinco garantias do ADR-004 valem contra SQLite de verdade.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { gerarAulasDoSemestre, reconciliarGrade } from '../src/lib/dados/aulas';
import { semear2026_2 } from '../seed/2026-2';
import { bancoLimpo, type Conexao } from './apoio';

const INICIO = '2026-08-03';
const FIM = '2026-12-05';
const ADESAO = '2026-08-20';

const FERIADOS = [
  '2026-09-07',
  '2026-10-05',
  '2026-10-12',
  '2026-10-28',
  '2026-11-02',
  '2026-11-20',
];

let conexao: Conexao;
let semestreId: number;
let ofertaPorSigla: Record<string, number>;

/**
 * Conta, por caminho independente da implementacao, quantas vezes um dia da
 * semana ocorre no semestre fora dos feriados.
 */
function ocorrenciasDe(diaGrade: number): number {
  let total = 0;
  for (let t = Date.parse(INICIO); t <= Date.parse(FIM); t += 86_400_000) {
    const iso = new Date(t).toISOString().slice(0, 10);
    const diaJs = new Date(t).getUTCDay();
    const dia = diaJs === 0 ? 7 : diaJs;
    if (dia === diaGrade && !FERIADOS.includes(iso)) total += 1;
  }
  return total;
}

function contar(sql: string, ...params: unknown[]): number {
  return (conexao.sqlite.prepare(sql).get(...params) as { n: number }).n;
}

function aulasDe(sigla: string): { data: string; estado: string; hora_inicio: string; hora_fim: string }[] {
  return conexao.sqlite
    .prepare('SELECT data, estado, hora_inicio, hora_fim FROM aula WHERE oferta_id = ? ORDER BY data')
    .all(ofertaPorSigla[sigla]) as {
    data: string;
    estado: string;
    hora_inicio: string;
    hora_fim: string;
  }[];
}

beforeEach(() => {
  conexao = bancoLimpo();
  const seed = semear2026_2(conexao);
  semestreId = seed.semestreId;
  ofertaPorSigla = seed.ofertaPorSigla;
});

afterEach(() => {
  conexao.sqlite.close();
});

describe('gerarAulasDoSemestre', () => {
  it('recusa semestre inexistente', () => {
    expect(() => gerarAulasDoSemestre(conexao, 999)).toThrow(/nao existe/i);
  });

  it('gera a quantidade certa de aulas por disciplina', () => {
    gerarAulasDoSemestre(conexao, semestreId);

    const dias: Record<string, number> = { REC: 1, FMC: 2, FUP: 3, MAD: 4, INI: 5 };
    for (const [sigla, dia] of Object.entries(dias)) {
      expect(aulasDe(sigla), sigla).toHaveLength(ocorrenciasDe(dia));
    }
  });

  it('nao gera aula em nenhum feriado — nem de outra disciplina', () => {
    gerarAulasDoSemestre(conexao, semestreId);
    for (const feriado of FERIADOS) {
      expect(contar('SELECT count(*) AS n FROM aula WHERE data = ?', feriado), feriado).toBe(
        0,
      );
    }
  });

  it('une os dois blocos de FMC numa aula de 14:00 as 18:20 — garantia 4', () => {
    gerarAulasDoSemestre(conexao, semestreId);
    const fmc = aulasDe('FMC');

    expect(fmc.length).toBeGreaterThan(0);
    for (const a of fmc) {
      expect(a.hora_inicio).toBe('14:00');
      expect(a.hora_fim).toBe('18:20');
    }
    // Uma por data: nenhuma terca com duas aulas fantasma.
    expect(new Set(fmc.map((a) => a.data)).size).toBe(fmc.length);
  });

  it('marca como anterior_ao_rastro so o que antecede a adesao — garantia 5', () => {
    gerarAulasDoSemestre(conexao, semestreId);

    const erradas = contar(
      `SELECT count(*) AS n FROM aula
        WHERE (data <  ? AND estado <> 'anterior_ao_rastro')
           OR (data >= ? AND estado <> 'prevista')`,
      ADESAO,
      ADESAO,
    );
    expect(erradas).toBe(0);
  });

  it('a divida anterior a adesao existe mas nao conta como pendencia', () => {
    const r = gerarAulasDoSemestre(conexao, semestreId);

    expect(r.anterioresAoRastro).toBeGreaterThan(0);
    const pendentesAntesDaAdesao = contar(
      `SELECT count(*) AS n FROM aula WHERE data < ? AND estado = 'prevista'`,
      ADESAO,
    );
    expect(pendentesAntesDaAdesao).toBe(0);
  });

  it('nao gera nada fora do intervalo do semestre', () => {
    gerarAulasDoSemestre(conexao, semestreId);
    expect(contar('SELECT count(*) AS n FROM aula WHERE data < ? OR data > ?', INICIO, FIM)).toBe(
      0,
    );
  });

  it('nao gera aula em fim de semana', () => {
    gerarAulasDoSemestre(conexao, semestreId);
    const total = contar(
      `SELECT count(*) AS n FROM aula WHERE CAST(strftime('%w', data) AS INTEGER) IN (0, 6)`,
    );
    expect(total).toBe(0);
  });

  it('e idempotente — garantia 1', () => {
    const primeira = gerarAulasDoSemestre(conexao, semestreId);
    const totalDepoisDaPrimeira = contar('SELECT count(*) AS n FROM aula');

    const segunda = gerarAulasDoSemestre(conexao, semestreId);

    expect(primeira.criadas).toBeGreaterThan(0);
    expect(segunda.criadas).toBe(0);
    expect(segunda.jaExistiam).toBe(primeira.criadas);
    expect(contar('SELECT count(*) AS n FROM aula')).toBe(totalDepoisDaPrimeira);
  });

  it('nao sobrescreve aula com conteudo — garantia 2', () => {
    gerarAulasDoSemestre(conexao, semestreId);

    conexao.sqlite
      .prepare(
        `UPDATE aula SET tema = 'Indução forte', corpo_md = '# anotações',
                         estado = 'registrada'
          WHERE oferta_id = ? AND data = '2026-09-03'`,
      )
      .run(ofertaPorSigla['MAD']);

    gerarAulasDoSemestre(conexao, semestreId);

    const a = conexao.sqlite
      .prepare(`SELECT tema, corpo_md, estado FROM aula WHERE oferta_id = ? AND data = '2026-09-03'`)
      .get(ofertaPorSigla['MAD']) as { tema: string; corpo_md: string; estado: string };

    expect(a).toEqual({
      tema: 'Indução forte',
      corpo_md: '# anotações',
      estado: 'registrada',
    });
  });

  it('nao apaga nada — garantia 3', () => {
    gerarAulasDoSemestre(conexao, semestreId);

    // Aula avulsa de reposicao, fora da grade (sabado).
    conexao.sqlite
      .prepare(
        `INSERT INTO aula (oferta_id, data, tema, estado)
         VALUES (?, '2026-09-05', 'Reposição', 'registrada')`,
      )
      .run(ofertaPorSigla['MAD']);

    const antes = contar('SELECT count(*) AS n FROM aula');
    gerarAulasDoSemestre(conexao, semestreId);

    expect(contar('SELECT count(*) AS n FROM aula')).toBe(antes);
    expect(
      contar(`SELECT count(*) AS n FROM aula WHERE data = '2026-09-05'`),
    ).toBe(1);
  });

  it('nao deixa orfaos', () => {
    gerarAulasDoSemestre(conexao, semestreId);
    expect(conexao.sqlite.pragma('foreign_key_check')).toEqual([]);
  });

  it('gera zero aulas quando a grade esta vazia', () => {
    conexao.sqlite.exec('DELETE FROM horario');
    const r = gerarAulasDoSemestre(conexao, semestreId);

    expect(r).toEqual({ criadas: 0, jaExistiam: 0, anterioresAoRastro: 0 });
    expect(contar('SELECT count(*) AS n FROM aula')).toBe(0);
  });
});

describe('reconciliarGrade', () => {
  const HOJE = '2026-09-15'; // terca, dentro do semestre

  beforeEach(() => {
    gerarAulasDoSemestre(conexao, semestreId);
  });

  it('nao mexe em nada quando a grade nao mudou', () => {
    const antes = contar('SELECT count(*) AS n FROM aula');
    const r = reconciliarGrade(conexao, semestreId, HOJE);

    expect(r).toEqual({ removidas: 0, conflitos: [] });
    expect(contar('SELECT count(*) AS n FROM aula')).toBe(antes);
  });

  it('remove as previsoes futuras em branco do dia que saiu da grade', () => {
    const inglesAntes = aulasDe('INI').length;
    const futurasEmBranco = contar(
      `SELECT count(*) AS n FROM aula WHERE oferta_id = ? AND data > ?`,
      ofertaPorSigla['INI'],
      HOJE,
    );

    // Ingles sai da grade.
    conexao.sqlite.prepare('DELETE FROM horario WHERE oferta_id = ?').run(
      ofertaPorSigla['INI'],
    );

    const r = reconciliarGrade(conexao, semestreId, HOJE);

    expect(r.removidas).toBe(futurasEmBranco);
    expect(aulasDe('INI')).toHaveLength(inglesAntes - futurasEmBranco);
  });

  it('preserva as aulas passadas da disciplina removida', () => {
    conexao.sqlite.prepare('DELETE FROM horario WHERE oferta_id = ?').run(
      ofertaPorSigla['INI'],
    );
    reconciliarGrade(conexao, semestreId, HOJE);

    const passadasRestantes = contar(
      'SELECT count(*) AS n FROM aula WHERE oferta_id = ? AND data <= ?',
      ofertaPorSigla['INI'],
      HOJE,
    );
    expect(passadasRestantes).toBeGreaterThan(0);
  });

  it('devolve conflito em vez de apagar aula futura com conteudo', () => {
    conexao.sqlite
      .prepare(
        `UPDATE aula SET tema = 'Present perfect'
          WHERE oferta_id = ? AND data = '2026-09-18'`,
      )
      .run(ofertaPorSigla['INI']);

    conexao.sqlite.prepare('DELETE FROM horario WHERE oferta_id = ?').run(
      ofertaPorSigla['INI'],
    );

    const r = reconciliarGrade(conexao, semestreId, HOJE);
    const conflito = r.conflitos.find((c) => c.data === '2026-09-18');

    expect(conflito).toMatchObject({ motivo: 'tem_conteudo' });
    expect(
      contar(`SELECT count(*) AS n FROM aula WHERE oferta_id = ? AND data = '2026-09-18'`, ofertaPorSigla['INI']),
    ).toBe(1);
  });

  it('a ordem do ADR-004 devolve a grade a um estado consistente', () => {
    // 1. mudar horario: INI passa de sexta para sabado
    conexao.sqlite
      .prepare('UPDATE horario SET dia_semana = 6 WHERE oferta_id = ?')
      .run(ofertaPorSigla['INI']);

    // 2. reconciliar
    const r = reconciliarGrade(conexao, semestreId, HOJE);
    expect(r.removidas).toBeGreaterThan(0);

    // 3. gerar de novo
    gerarAulasDoSemestre(conexao, semestreId);

    const sextasFuturas = contar(
      `SELECT count(*) AS n FROM aula
        WHERE oferta_id = ? AND data > ? AND CAST(strftime('%w', data) AS INTEGER) = 5`,
      ofertaPorSigla['INI'],
      HOJE,
    );
    const sabadosFuturos = contar(
      `SELECT count(*) AS n FROM aula
        WHERE oferta_id = ? AND data > ? AND CAST(strftime('%w', data) AS INTEGER) = 6`,
      ofertaPorSigla['INI'],
      HOJE,
    );

    expect(sextasFuturas).toBe(0);
    expect(sabadosFuturos).toBeGreaterThan(0);
  });

  it('nao toca em aulas de outras disciplinas', () => {
    const madAntes = aulasDe('MAD').length;
    conexao.sqlite.prepare('DELETE FROM horario WHERE oferta_id = ?').run(
      ofertaPorSigla['INI'],
    );
    reconciliarGrade(conexao, semestreId, HOJE);

    expect(aulasDe('MAD')).toHaveLength(madAntes);
  });

  it('esvaziar a grade nao apaga historico', () => {
    conexao.sqlite.exec('DELETE FROM horario');
    const r = reconciliarGrade(conexao, semestreId, HOJE);

    expect(r.removidas).toBeGreaterThan(0);
    const passadas = contar('SELECT count(*) AS n FROM aula WHERE data <= ?', HOJE);
    expect(passadas).toBeGreaterThan(0);
  });
});
