/**
 * Semana letiva — logica pura.
 *
 * Os limites da semana decidem o que a tela inicial mostra. Errar por um dia
 * aqui esconde uma aula inteira sem dar erro nenhum.
 */
import { describe, expect, it } from 'vitest';

import {
  diasDaSemana,
  limitesDaSemana,
  posicaoNoSemestre,
  semanaVisivel,
} from '../src/lib/regras/semana';

const INICIO = '2026-08-03';
const FIM = '2026-12-05';

describe('limitesDaSemana', () => {
  it('vai de segunda a sexta', () => {
    // 2026-09-03 e uma quinta.
    expect(limitesDaSemana('2026-09-03')).toEqual({
      inicio: '2026-08-31',
      fim: '2026-09-04',
    });
  });

  it('a partir da propria segunda devolve a mesma semana', () => {
    expect(limitesDaSemana('2026-08-31').inicio).toBe('2026-08-31');
  });

  it('sabado e domingo pertencem a semana que acabou de passar', () => {
    expect(limitesDaSemana('2026-09-05').inicio).toBe('2026-08-31'); // sabado
    expect(limitesDaSemana('2026-09-06').inicio).toBe('2026-08-31'); // domingo
  });

  it('atravessa a virada de mes', () => {
    expect(limitesDaSemana('2026-09-01')).toEqual({
      inicio: '2026-08-31',
      fim: '2026-09-04',
    });
  });
});

describe('diasDaSemana', () => {
  it('devolve exatamente cinco dias uteis', () => {
    expect(diasDaSemana('2026-08-31')).toEqual([
      '2026-08-31',
      '2026-09-01',
      '2026-09-02',
      '2026-09-03',
      '2026-09-04',
    ]);
  });

  it('nunca inclui fim de semana', () => {
    for (const dia of diasDaSemana('2026-09-03')) {
      const diaJs = new Date(`${dia}T00:00:00Z`).getUTCDay();
      expect(diaJs === 0 || diaJs === 6, dia).toBe(false);
    }
  });
});

describe('posicaoNoSemestre', () => {
  it('a primeira semana do semestre e a de numero 1', () => {
    expect(posicaoNoSemestre(INICIO, INICIO, FIM).semana).toBe(1);
  });

  it('conta semanas corridas', () => {
    expect(posicaoNoSemestre('2026-08-31', INICIO, FIM).semana).toBe(5);
  });

  it('o total cobre o semestre inteiro', () => {
    // 03/08 (segunda) a 30/11 (segunda da semana que contem 05/12) = 17
    // semanas corridas, logo 18 semanas letivas — o "de 18" da especificacao.
    const { total } = posicaoNoSemestre(INICIO, INICIO, FIM);
    expect(total).toBe(18);
    expect(posicaoNoSemestre(FIM, INICIO, FIM).semana).toBe(total);
  });
});

describe('semanaVisivel', () => {
  it('abre na semana de hoje quando hoje esta no semestre', () => {
    expect(semanaVisivel('2026-09-03', INICIO, FIM)).toBe('2026-08-31');
  });

  it('prende na primeira semana quando hoje e anterior ao semestre', () => {
    expect(semanaVisivel('2026-06-10', INICIO, FIM)).toBe('2026-08-03');
  });

  it('prende na ultima semana quando hoje e posterior ao semestre', () => {
    expect(semanaVisivel('2027-02-10', INICIO, FIM)).toBe(
      limitesDaSemana(FIM).inicio,
    );
  });

  it('nunca abre fora do semestre — a tela nao nasce vazia', () => {
    for (const hoje of ['2020-01-01', '2026-08-03', '2026-12-05', '2030-12-31']) {
      const alvo = semanaVisivel(hoje, INICIO, FIM);
      const { semana, total } = posicaoNoSemestre(alvo, INICIO, FIM);
      expect(semana, hoje).toBeGreaterThanOrEqual(1);
      expect(semana, hoje).toBeLessThanOrEqual(total);
    }
  });
});
