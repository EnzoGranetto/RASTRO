/**
 * Seed — 2026.2 · Engenharia de Software · UFNT Araguaina · 1o periodo
 *
 * Dados reais da formacao. Nao e fixture de teste: e o estado inicial do banco
 * do RASTRO. Os testes usam este mesmo seed justamente para que um erro aqui
 * apareca como teste vermelho, e nao como dado errado em producao.
 *
 * A funcao recebe uma conexao JA ABERTA e nao abre banco nenhum. Isso permite
 * que os testes semeiem o mesmo banco em memoria que estao inspecionando —
 * abrir ':memory:' duas vezes produz dois bancos distintos e vazios.
 */
import { eq } from 'drizzle-orm';

import type { Conexao } from '../src/lib/db';
import {
  disciplina,
  evento,
  horario,
  oferta,
  projeto,
  semestre,
  vinculo,
} from '../src/lib/db/schema';

export const ROTULO_SEMESTRE = '2026.2';

/** Grade de 2026.2. `dia`: 1=segunda ... 5=sexta. */
const GRADE = [
  { sigla: 'REC', dia: 1, blocos: [['14:00', '17:30']] },
  // FMC tem dois blocos na terca; a geracao de aulas os unira em UMA aula
  // 14:00-18:20 (ADR-004). Aqui eles ficam como a grade realmente e.
  {
    sigla: 'FMC',
    dia: 2,
    blocos: [
      ['14:00', '17:30'],
      ['17:30', '18:20'],
    ],
  },
  { sigla: 'FUP', dia: 3, blocos: [['14:00', '17:30']] },
  { sigla: 'MAD', dia: 4, blocos: [['14:00', '17:30']] },
  { sigla: 'INI', dia: 5, blocos: [['14:00', '17:30']] },
] as const;

const DISCIPLINAS = [
  { nome: 'Fundamentos de Programação', sigla: 'FUP', turma: 'ESFOTV11', cor: '#059669' },
  {
    nome: 'Fundamentos da Matemática para Computação',
    sigla: 'FMC',
    turma: 'ESFOT12',
    cor: '#2563EB',
  },
  { nome: 'Redação Científica', sigla: 'REC', turma: 'ESFOT13', cor: '#D97706' },
  { nome: 'Matemática Discreta', sigla: 'MAD', turma: 'ESFOT14', cor: '#7C3AED' },
  { nome: 'Inglês Instrumental', sigla: 'INI', turma: 'ESFOT15', cor: '#DC2626' },
] as const;

/**
 * Feriados de 2026.2.
 *
 * CONFERIR no calendario academico oficial da UFNT antes de gerar aulas — a
 * geracao usa esta lista para decidir quais aulas nao existem.
 */
const FERIADOS = [
  { data: '2026-09-07', titulo: 'Independência' },
  { data: '2026-10-05', titulo: 'Criação do Tocantins' },
  { data: '2026-10-12', titulo: 'N. Sra. Aparecida' },
  { data: '2026-10-28', titulo: 'Dia do Servidor Público' },
  { data: '2026-11-02', titulo: 'Finados' },
  { data: '2026-11-20', titulo: 'Consciência Negra' },
] as const;

export interface ResultadoSeed {
  semestreId: number;
  ofertaPorSigla: Record<string, number>;
  projetoId: number;
}

/**
 * Popula uma conexao ja aberta e migrada com os dados de 2026.2.
 *
 * Tudo roda numa transacao: ou o semestre inteiro entra, ou nada entra.
 *
 * @throws {Error} se 2026.2 ja existir no banco — semear duas vezes criaria
 * uma grade duplicada silenciosa.
 */
export function semear2026_2(conexao: Conexao): ResultadoSeed {
  const { db } = conexao;

  const jaExiste = db
    .select({ id: semestre.id })
    .from(semestre)
    .where(eq(semestre.rotulo, ROTULO_SEMESTRE))
    .all();

  if (jaExiste.length > 0) {
    throw new Error(
      `O semestre ${ROTULO_SEMESTRE} ja esta semeado neste banco. ` +
        'Use um banco limpo em vez de semear duas vezes.',
    );
  }

  return db.transaction((tx): ResultadoSeed => {
    // --- Semestre --------------------------------------------------------
    const sem = tx
      .insert(semestre)
      .values({
        rotulo: ROTULO_SEMESTRE,
        periodo: 1,
        inicio: '2026-08-03',
        fim: '2026-12-05',
        // Aulas anteriores a esta data nao viram pendencia (ADR-004).
        dataAdesao: '2026-08-20',
        ativo: 1,
      })
      .returning({ id: semestre.id })
      .get();

    const semestreId = sem.id;

    // --- Disciplinas e ofertas -------------------------------------------
    const ofertaPorSigla: Record<string, number> = {};

    for (const d of DISCIPLINAS) {
      const disc = tx
        .insert(disciplina)
        .values({ nome: d.nome, sigla: d.sigla })
        .returning({ id: disciplina.id })
        .get();

      const of = tx
        .insert(oferta)
        .values({
          disciplinaId: disc.id,
          semestreId,
          turma: d.turma,
          cor: d.cor,
        })
        .returning({ id: oferta.id })
        .get();

      ofertaPorSigla[d.sigla] = of.id;
    }

    // --- Grade horaria ----------------------------------------------------
    for (const linha of GRADE) {
      const ofertaId = ofertaPorSigla[linha.sigla]!;
      for (const [horaInicio, horaFim] of linha.blocos) {
        tx.insert(horario)
          .values({ ofertaId, diaSemana: linha.dia, horaInicio, horaFim })
          .run();
      }
    }

    // --- Feriados ---------------------------------------------------------
    for (const f of FERIADOS) {
      tx.insert(evento)
        .values({ semestreId, titulo: f.titulo, tipo: 'feriado', data: f.data })
        .run();
    }

    // --- Prova de Matematica Discreta -------------------------------------
    // 03/09/2026 e uma quinta — o dia de MAD na grade.
    tx.insert(evento)
      .values({
        semestreId,
        ofertaId: ofertaPorSigla['MAD']!,
        titulo: 'Prova de Matemática Discreta',
        tipo: 'prova',
        data: '2026-09-03',
      })
      .run();

    // --- Projeto de pesquisa ---------------------------------------------
    const proj = tx
      .insert(projeto)
      .values({
        nome: 'Análise e Redesign do Portal do Aluno da UFNT',
        descricaoMd:
          'Artigo científico e proposta de redesign do Portal do Aluno. ' +
          'Em estruturação com professora orientadora; ainda não formalmente ' +
          'aprovado. Candidato a desdobramento em TCC.',
        estado: 'ativo',
      })
      .returning({ id: projeto.id })
      .get();

    // Primeiro vinculo do RASTRO: Redacao Cientifica alimenta o artigo.
    const discREC = tx
      .select({ id: disciplina.id })
      .from(disciplina)
      .where(eq(disciplina.sigla, 'REC'))
      .get();

    if (!discREC) {
      throw new Error('Redação Científica não foi inserida — seed inconsistente.');
    }

    tx.insert(vinculo)
      .values({
        origemTipo: 'projeto',
        origemId: proj.id,
        destinoTipo: 'disciplina',
        destinoId: discREC.id,
        rotulo: 'relaciona_se_com',
      })
      .run();

    return { semestreId, ofertaPorSigla, projetoId: proj.id };
  });
}
