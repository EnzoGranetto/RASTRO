/**
 * Geracao e reconciliacao de aulas — acesso a dados (ADR-004).
 *
 * A decisao de o que deve existir e pura e mora em src/lib/regras/grade.ts.
 * Aqui so se le a grade, se escreve o resultado e se garante a idempotencia,
 * que depende do que ja esta no banco.
 */
import { and, eq, inArray } from 'drizzle-orm';

import type { Conexao } from '../db';
import { aula, evento, horario, oferta, semestre } from '../db/schema';
import {
  planejarAulas,
  planejarReconciliacao,
  type BlocoDaGrade,
  type Conflito,
} from '../regras/grade';

export interface ResultadoGeracao {
  /** Aulas efetivamente inseridas nesta execucao. */
  criadas: number;
  /** Aulas que a grade manda existir e que ja existiam — nao foram tocadas. */
  jaExistiam: number;
  /** Quantas nasceram como `anterior_ao_rastro`. */
  anterioresAoRastro: number;
}

export interface ResultadoReconciliacao {
  removidas: number;
  conflitos: Conflito[];
}

/** Le a grade do semestre como blocos crus, sem agrupar. */
function lerGrade(conexao: Conexao, semestreId: number): BlocoDaGrade[] {
  return conexao.db
    .select({
      ofertaId: horario.ofertaId,
      diaSemana: horario.diaSemana,
      horaInicio: horario.horaInicio,
      horaFim: horario.horaFim,
    })
    .from(horario)
    .innerJoin(oferta, eq(oferta.id, horario.ofertaId))
    .where(eq(oferta.semestreId, semestreId))
    .all();
}

/**
 * Cria as aulas previstas do semestre a partir da grade.
 *
 * Garantias do ADR-004, todas verificadas em tests/geracao-de-aulas.test.ts:
 *   1. Idempotente — rodar de novo nao duplica nada.
 *   2. Nunca sobrescreve aula com conteudo.
 *   3. Nunca apaga.
 *   4. Blocos contiguos no mesmo dia viram UMA aula.
 *   5. Aulas antes de `data_adesao` nascem `anterior_ao_rastro`.
 *
 * @throws {Error} se o semestre nao existir.
 */
export function gerarAulasDoSemestre(
  conexao: Conexao,
  semestreId: number,
): ResultadoGeracao {
  const sem = conexao.db
    .select({
      inicio: semestre.inicio,
      fim: semestre.fim,
      dataAdesao: semestre.dataAdesao,
    })
    .from(semestre)
    .where(eq(semestre.id, semestreId))
    .get();

  if (!sem) {
    throw new Error(`Semestre ${semestreId} nao existe.`);
  }

  const blocos = lerGrade(conexao, semestreId);

  const feriados = conexao.db
    .select({ data: evento.data })
    .from(evento)
    .where(and(eq(evento.semestreId, semestreId), eq(evento.tipo, 'feriado')))
    .all()
    .map((e) => e.data);

  const planejadas = planejarAulas({
    inicio: sem.inicio,
    fim: sem.fim,
    dataAdesao: sem.dataAdesao,
    blocos,
    feriados,
  });

  if (planejadas.length === 0) {
    return { criadas: 0, jaExistiam: 0, anterioresAoRastro: 0 };
  }

  const ofertasDoSemestre = blocos.map((b) => b.ofertaId);

  // Idempotencia: uma consulta so, em vez de uma por aula planejada.
  const existentes = new Set(
    conexao.db
      .select({ ofertaId: aula.ofertaId, data: aula.data, ordem: aula.ordem })
      .from(aula)
      .where(inArray(aula.ofertaId, [...new Set(ofertasDoSemestre)]))
      .all()
      .map((a) => `${a.ofertaId}:${a.data}:${a.ordem}`),
  );

  const novas = planejadas.filter(
    (p) => !existentes.has(`${p.ofertaId}:${p.data}:${p.ordem}`),
  );

  if (novas.length > 0) {
    conexao.db.transaction((tx) => {
      for (const nova of novas) {
        tx.insert(aula).values(nova).run();
      }
    });
  }

  return {
    criadas: novas.length,
    jaExistiam: planejadas.length - novas.length,
    anterioresAoRastro: novas.filter((n) => n.estado === 'anterior_ao_rastro').length,
  };
}

/**
 * Remove previsoes que a grade nao sustenta mais.
 *
 * Deve rodar ENTRE a alteracao de `horario` e a proxima geracao (ADR-004):
 *   1. atualizar `horario`  2. reconciliarGrade  3. gerarAulasDoSemestre
 *
 * @param hoje data ISO de referencia. Injetavel para que o teste nao dependa
 * do relogio da maquina — um teste que muda de resultado amanha nao e teste.
 */
export function reconciliarGrade(
  conexao: Conexao,
  semestreId: number,
  hoje: string = new Date().toISOString().slice(0, 10),
): ResultadoReconciliacao {
  const gradeAtual = lerGrade(conexao, semestreId);

  const aulasDoSemestre = conexao.db
    .select({
      id: aula.id,
      ofertaId: aula.ofertaId,
      data: aula.data,
      estado: aula.estado,
      tema: aula.tema,
      corpoMd: aula.corpoMd,
    })
    .from(aula)
    .innerJoin(oferta, eq(oferta.id, aula.ofertaId))
    .where(eq(oferta.semestreId, semestreId))
    .all();

  const { removiveis, conflitos } = planejarReconciliacao(
    aulasDoSemestre,
    gradeAtual,
    hoje,
  );

  if (removiveis.length > 0) {
    const ids = removiveis.map((a) => a.id);
    conexao.db.transaction((tx) => {
      tx.delete(aula).where(inArray(aula.id, ids)).run();
    });
  }

  return { removidas: removiveis.length, conflitos };
}
