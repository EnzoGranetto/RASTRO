/**
 * Regras puras de geracao e reconciliacao (ADR-004).
 *
 * Sem banco: entra grade, saem decisoes. Os casos de borda do ADR moram aqui
 * porque montar banco para cada um deles custaria caro e provaria menos.
 */
import { describe, expect, it } from 'vitest';

import {
  planejarAulas,
  planejarReconciliacao,
  unirBlocosContiguos,
  type AulaExistente,
  type BlocoDaGrade,
} from '../src/lib/regras/grade';

/** Grade real de 2026.2. 1=segunda ... 5=sexta. */
const GRADE_2026_2: BlocoDaGrade[] = [
  { ofertaId: 3, diaSemana: 1, horaInicio: '14:00', horaFim: '17:30' }, // REC
  { ofertaId: 2, diaSemana: 2, horaInicio: '14:00', horaFim: '17:30' }, // FMC bloco 1
  { ofertaId: 2, diaSemana: 2, horaInicio: '17:30', horaFim: '18:20' }, // FMC bloco 2
  { ofertaId: 1, diaSemana: 3, horaInicio: '14:00', horaFim: '17:30' }, // FUP
  { ofertaId: 4, diaSemana: 4, horaInicio: '14:00', horaFim: '17:30' }, // MAD
  { ofertaId: 5, diaSemana: 5, horaInicio: '14:00', horaFim: '17:30' }, // INI
];

describe('unirBlocosContiguos — garantia 4', () => {
  it('funde os dois blocos de FMC numa aula so', () => {
    const unidos = [...unirBlocosContiguos(GRADE_2026_2).values()];
    const fmc = unidos.filter((b) => b.ofertaId === 2);

    expect(fmc).toHaveLength(1);
    expect(fmc[0]).toEqual({
      ofertaId: 2,
      diaSemana: 2,
      horaInicio: '14:00',
      horaFim: '18:20',
    });
  });

  it('reduz seis blocos a cinco encontros semanais', () => {
    expect(unirBlocosContiguos(GRADE_2026_2).size).toBe(5);
  });

  it('nao mistura ofertas diferentes no mesmo dia', () => {
    const unidos = unirBlocosContiguos([
      { ofertaId: 1, diaSemana: 2, horaInicio: '14:00', horaFim: '15:00' },
      { ofertaId: 2, diaSemana: 2, horaInicio: '15:00', horaFim: '16:00' },
    ]);
    expect(unidos.size).toBe(2);
  });

  it('nao mistura a mesma oferta em dias diferentes', () => {
    const unidos = unirBlocosContiguos([
      { ofertaId: 1, diaSemana: 2, horaInicio: '14:00', horaFim: '15:00' },
      { ofertaId: 1, diaSemana: 4, horaInicio: '08:00', horaFim: '09:00' },
    ]);
    expect(unidos.size).toBe(2);
  });

  it('pega o menor inicio e o maior fim independente da ordem de entrada', () => {
    const unidos = unirBlocosContiguos([
      { ofertaId: 1, diaSemana: 2, horaInicio: '17:30', horaFim: '18:20' },
      { ofertaId: 1, diaSemana: 2, horaInicio: '14:00', horaFim: '17:30' },
    ]);
    expect([...unidos.values()][0]).toMatchObject({
      horaInicio: '14:00',
      horaFim: '18:20',
    });
  });

  it('nao modifica a lista recebida', () => {
    const copia = structuredClone(GRADE_2026_2);
    unirBlocosContiguos(GRADE_2026_2);
    expect(GRADE_2026_2).toEqual(copia);
  });
});

describe('planejarAulas', () => {
  const base = {
    inicio: '2026-08-03',
    fim: '2026-12-05',
    dataAdesao: '2026-08-20',
    blocos: GRADE_2026_2,
  };

  it('gera uma unica aula de FMC por terca, com o horario unido', () => {
    const fmc = planejarAulas(base).filter((a) => a.ofertaId === 2);
    const porData = new Set(fmc.map((a) => a.data));

    expect(fmc).toHaveLength(porData.size); // nenhuma terca duplicada
    for (const a of fmc) {
      expect(a.horaInicio).toBe('14:00');
      expect(a.horaFim).toBe('18:20');
      expect(a.ordem).toBe(1);
    }
  });

  it('nunca gera aula em fim de semana', () => {
    for (const a of planejarAulas(base)) {
      const diaJs = new Date(`${a.data}T00:00:00Z`).getUTCDay();
      expect(diaJs === 0 || diaJs === 6, `${a.data} caiu no fim de semana`).toBe(false);
    }
  });

  it('pula feriados por completo', () => {
    const feriados = ['2026-09-07', '2026-10-28'];
    const datas = new Set(planejarAulas({ ...base, feriados }).map((a) => a.data));

    for (const f of feriados) {
      expect(datas.has(f), `${f} deveria ter sido pulado`).toBe(false);
    }
  });

  it('so pula o feriado, nao a semana inteira', () => {
    const comFeriado = planejarAulas({ ...base, feriados: ['2026-09-07'] });
    const datas = new Set(comFeriado.map((a) => a.data));

    expect(datas.has('2026-09-08')).toBe(true); // terca seguinte
    expect(datas.has('2026-08-31')).toBe(true); // segunda anterior
  });

  it('marca como anterior_ao_rastro tudo antes da adesao — garantia 5', () => {
    for (const a of planejarAulas(base)) {
      const esperado = a.data < '2026-08-20' ? 'anterior_ao_rastro' : 'prevista';
      expect(a.estado, a.data).toBe(esperado);
    }
  });

  it('a aula do proprio dia da adesao ja e prevista', () => {
    const naAdesao = planejarAulas(base).filter((a) => a.data === '2026-08-20');
    expect(naAdesao).toHaveLength(1); // 20/08/2026 e quinta: MAD
    expect(naAdesao[0]!.estado).toBe('prevista');
  });

  it('cobra tudo quando nao ha data de adesao', () => {
    const semAdesao = planejarAulas({ ...base, dataAdesao: null });
    expect(semAdesao.every((a) => a.estado === 'prevista')).toBe(true);
  });

  it('respeita as duas pontas do semestre', () => {
    const datas = planejarAulas(base).map((a) => a.data);
    expect(Math.min(...datas.map(Number.parseFloat))).toBeTruthy();
    for (const d of datas) {
      expect(d >= base.inicio && d <= base.fim, d).toBe(true);
    }
  });

  it('devolve lista vazia quando a grade esta vazia', () => {
    expect(planejarAulas({ ...base, blocos: [] })).toEqual([]);
  });

  it('gera uma aula por semana para uma grade de um dia so', () => {
    const umDia = planejarAulas({
      inicio: '2026-08-03', // segunda
      fim: '2026-08-31', // segunda, 5 semanas depois
      dataAdesao: null,
      blocos: [{ ofertaId: 3, diaSemana: 1, horaInicio: '14:00', horaFim: '17:30' }],
    });
    expect(umDia.map((a) => a.data)).toEqual([
      '2026-08-03',
      '2026-08-10',
      '2026-08-17',
      '2026-08-24',
      '2026-08-31',
    ]);
  });
});

describe('planejarReconciliacao', () => {
  const grade: BlocoDaGrade[] = [
    { ofertaId: 1, diaSemana: 3, horaInicio: '14:00', horaFim: '17:30' },
  ];
  const hoje = '2026-09-15';

  function aulaEm(
    id: number,
    data: string,
    extra: Partial<AulaExistente> = {},
  ): AulaExistente {
    return {
      id,
      ofertaId: 1,
      data,
      estado: 'prevista',
      tema: null,
      corpoMd: null,
      ...extra,
    };
  }

  it('nao mexe em aula que continua na grade', () => {
    // 2026-09-16 e quarta, e a oferta 1 tem quarta na grade.
    const plano = planejarReconciliacao([aulaEm(1, '2026-09-16')], grade, hoje);
    expect(plano.removiveis).toEqual([]);
    expect(plano.conflitos).toEqual([]);
  });

  it('remove aula futura em branco cujo dia saiu da grade', () => {
    // 2026-09-17 e quinta: nao esta mais na grade.
    const plano = planejarReconciliacao([aulaEm(1, '2026-09-17')], grade, hoje);
    expect(plano.removiveis.map((a) => a.id)).toEqual([1]);
    expect(plano.conflitos).toEqual([]);
  });

  it('nunca remove aula passada — historico, nao previsao', () => {
    const plano = planejarReconciliacao([aulaEm(1, '2026-09-10')], grade, hoje);
    expect(plano.removiveis).toEqual([]);
    expect(plano.conflitos[0]).toMatchObject({ aulaId: 1, motivo: 'ja_passou' });
  });

  it('trata a aula de hoje como passada', () => {
    const plano = planejarReconciliacao([aulaEm(1, hoje)], grade, hoje);
    expect(plano.removiveis).toEqual([]);
    expect(plano.conflitos[0]!.motivo).toBe('ja_passou');
  });

  it('nao remove aula futura que tem tema', () => {
    const plano = planejarReconciliacao(
      [aulaEm(1, '2026-09-17', { tema: 'Indução' })],
      grade,
      hoje,
    );
    expect(plano.removiveis).toEqual([]);
    expect(plano.conflitos[0]!.motivo).toBe('tem_conteudo');
  });

  it('nao remove aula futura que tem corpo', () => {
    const plano = planejarReconciliacao(
      [aulaEm(1, '2026-09-17', { corpoMd: '# anotações' })],
      grade,
      hoje,
    );
    expect(plano.conflitos[0]!.motivo).toBe('tem_conteudo');
  });

  it('trata string em branco como vazio', () => {
    const plano = planejarReconciliacao(
      [aulaEm(1, '2026-09-17', { tema: '   ', corpoMd: '' })],
      grade,
      hoje,
    );
    expect(plano.removiveis.map((a) => a.id)).toEqual([1]);
  });

  it('nao remove aula futura ja registrada ou cancelada', () => {
    for (const estado of ['registrada', 'cancelada', 'rascunho', 'anterior_ao_rastro']) {
      const plano = planejarReconciliacao(
        [aulaEm(1, '2026-09-17', { estado })],
        grade,
        hoje,
      );
      expect(plano.removiveis, estado).toEqual([]);
      expect(plano.conflitos[0]!.motivo, estado).toBe('nao_esta_prevista');
    }
  });

  it('separa removiveis de conflitos numa mesma leva', () => {
    const plano = planejarReconciliacao(
      [
        aulaEm(1, '2026-09-17'), // quinta futura em branco -> remove
        aulaEm(2, '2026-09-24', { tema: 'Grafos' }), // quinta futura com tema
        aulaEm(3, '2026-09-03'), // quinta passada
        aulaEm(4, '2026-09-16'), // quarta: continua na grade
      ],
      grade,
      hoje,
    );

    expect(plano.removiveis.map((a) => a.id)).toEqual([1]);
    expect(plano.conflitos.map((c) => c.aulaId).sort()).toEqual([2, 3]);
  });

  it('esvaziar a grade torna toda aula futura em branco removivel', () => {
    const plano = planejarReconciliacao(
      [aulaEm(1, '2026-09-16'), aulaEm(2, '2026-09-23')],
      [],
      hoje,
    );
    expect(plano.removiveis).toHaveLength(2);
  });
});
