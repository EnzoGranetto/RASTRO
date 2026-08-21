/**
 * Datas ISO em UTC.
 *
 * Araguaina esta em UTC-3. Se a conversao escorregar para o horario local, uma
 * aula de segunda vira domingo e a grade inteira anda um dia. Estes testes
 * existem para que esse escorregao apareca aqui, e nao numa agenda errada.
 */
import { describe, expect, it } from 'vitest';

import { diaDaSemana, ehAnterior, listarDatas, somarDias } from '../src/lib/regras/datas';

describe('diaDaSemana', () => {
  it('usa a convencao da grade: 1=segunda ... 7=domingo', () => {
    expect(diaDaSemana('2026-08-03')).toBe(1); // segunda
    expect(diaDaSemana('2026-09-01')).toBe(2); // terca
    expect(diaDaSemana('2026-09-02')).toBe(3); // quarta
    expect(diaDaSemana('2026-09-03')).toBe(4); // quinta
    expect(diaDaSemana('2026-09-04')).toBe(5); // sexta
    expect(diaDaSemana('2026-09-05')).toBe(6); // sabado
    expect(diaDaSemana('2026-09-06')).toBe(7); // domingo
  });

  it('confere os feriados reais de 2026.2', () => {
    // Quatro feriados caem na segunda — o motivo real da troca de grade.
    expect(diaDaSemana('2026-09-07')).toBe(1);
    expect(diaDaSemana('2026-10-05')).toBe(1);
    expect(diaDaSemana('2026-10-12')).toBe(1);
    expect(diaDaSemana('2026-11-02')).toBe(1);
    expect(diaDaSemana('2026-10-28')).toBe(3); // quarta
    expect(diaDaSemana('2026-11-20')).toBe(5); // sexta
  });

  it('nao escorrega para o dia anterior em fuso negativo', () => {
    // O bug classico: new Date(2026, 7, 3) em UTC-3 volta 02/08 as 21:00.
    for (const iso of ['2026-01-01', '2026-08-03', '2026-12-05', '2027-03-01']) {
      const viaUTC = new Date(`${iso}T00:00:00Z`).getUTCDay();
      const esperado = viaUTC === 0 ? 7 : viaUTC;
      expect(diaDaSemana(iso), iso).toBe(esperado);
    }
  });

  it('recusa formato invalido', () => {
    for (const ruim of ['03/09/2026', '2026-9-3', '', 'ontem']) {
      expect(() => diaDaSemana(ruim)).toThrow(/YYYY-MM-DD/);
    }
  });

  it('recusa data que nao existe no calendario', () => {
    // O V8 aceita '2026-02-30' e rola para 02/03 em vez de recusar. Sem a
    // checagem de ida e volta, uma data invalida viraria outra data valida.
    for (const inexistente of ['2026-02-30', '2026-13-01', '2026-04-31', '2026-02-29']) {
      expect(() => diaDaSemana(inexistente), inexistente).toThrow(/inexistente/i);
    }
  });

  it('aceita 29 de fevereiro em ano bissexto', () => {
    expect(() => diaDaSemana('2028-02-29')).not.toThrow();
  });
});

describe('somarDias', () => {
  it('anda para frente e para tras', () => {
    expect(somarDias('2026-08-03', 1)).toBe('2026-08-04');
    expect(somarDias('2026-08-03', -1)).toBe('2026-08-02');
    expect(somarDias('2026-08-03', 7)).toBe('2026-08-10');
  });

  it('atravessa fim de mes e de ano', () => {
    expect(somarDias('2026-08-31', 1)).toBe('2026-09-01');
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('trata ano bissexto', () => {
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(somarDias('2026-02-28', 1)).toBe('2026-03-01');
  });
});

describe('listarDatas', () => {
  it('inclui as duas pontas', () => {
    expect(listarDatas('2026-08-03', '2026-08-05')).toEqual([
      '2026-08-03',
      '2026-08-04',
      '2026-08-05',
    ]);
  });

  it('devolve um unico dia quando inicio e fim coincidem', () => {
    expect(listarDatas('2026-08-03', '2026-08-03')).toEqual(['2026-08-03']);
  });

  it('cobre o semestre 2026.2 inteiro', () => {
    const datas = listarDatas('2026-08-03', '2026-12-05');
    expect(datas).toHaveLength(125);
    expect(datas[0]).toBe('2026-08-03');
    expect(datas.at(-1)).toBe('2026-12-05');
  });

  it('recusa intervalo invertido em vez de devolver lista vazia', () => {
    expect(() => listarDatas('2026-12-05', '2026-08-03')).toThrow(/invertido/i);
  });
});

describe('ehAnterior', () => {
  it('compara cronologicamente', () => {
    expect(ehAnterior('2026-08-03', '2026-08-20')).toBe(true);
    expect(ehAnterior('2026-08-20', '2026-08-03')).toBe(false);
  });

  it('nao considera a mesma data como anterior', () => {
    expect(ehAnterior('2026-08-20', '2026-08-20')).toBe(false);
  });
});
