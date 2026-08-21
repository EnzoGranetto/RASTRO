/**
 * Montagem da semana letiva.
 *
 * A semana e a projecao de quatro fontes sobre a grade fixa (fluxos.md):
 *   horario (ja materializado em `aula`) + aula + tarefa + evento
 *
 * Uma consulta por fonte, agrupadas em memoria. Com 5 blocos por semana, o
 * volume torna qualquer otimizacao mais cara que o problema.
 */
import { and, asc, eq, gte, lte, lt, sql } from 'drizzle-orm';

import type { Conexao } from '../db';
import { aula, disciplina, evento, oferta, semestre, tarefa } from '../db/schema';
import { diasDaSemana, limitesDaSemana, posicaoNoSemestre } from '../regras/semana';

export interface SemestreAtivo {
  id: number;
  rotulo: string;
  periodo: number | null;
  inicio: string;
  fim: string;
  dataAdesao: string | null;
}

export interface BlocoDeAula {
  id: number;
  ofertaId: number;
  data: string;
  ordem: number;
  horaInicio: string | null;
  horaFim: string | null;
  tema: string | null;
  estado: string;
  motivoCancel: string | null;
  sigla: string | null;
  disciplina: string;
  cor: string | null;
}

export interface EventoDoDia {
  id: number;
  titulo: string;
  tipo: string;
  data: string;
}

export interface TarefaDoDia {
  id: number;
  titulo: string;
  prazo: string;
  status: string;
}

export interface DiaDaSemana {
  data: string;
  aulas: BlocoDeAula[];
  eventos: EventoDoDia[];
  tarefas: TarefaDoDia[];
}

export interface Semana {
  semestre: SemestreAtivo;
  inicio: string;
  fim: string;
  semana: number;
  totalDeSemanas: number;
  dias: DiaDaSemana[];
  pendentes: number;
}

/**
 * O semestre com `ativo = 1`.
 *
 * O indice parcial `semestre_um_ativo` garante que existe no maximo um, entao
 * a interface nao precisa de seletor de semestre.
 */
export function obterSemestreAtivo(conexao: Conexao): SemestreAtivo | undefined {
  return conexao.db
    .select({
      id: semestre.id,
      rotulo: semestre.rotulo,
      periodo: semestre.periodo,
      inicio: semestre.inicio,
      fim: semestre.fim,
      dataAdesao: semestre.dataAdesao,
    })
    .from(semestre)
    .where(eq(semestre.ativo, 1))
    .get();
}

/** Quantas aulas estao pendentes: `prevista` com data ja passada. */
export function contarPendentes(
  conexao: Conexao,
  semestreId: number,
  hoje: string,
): number {
  const linha = conexao.db
    .select({ n: sql<number>`count(*)` })
    .from(aula)
    .innerJoin(oferta, eq(oferta.id, aula.ofertaId))
    .where(
      and(
        eq(oferta.semestreId, semestreId),
        eq(aula.estado, 'prevista'),
        lt(aula.data, hoje),
      ),
    )
    .get();

  return linha?.n ?? 0;
}

/** Monta a semana que contem `dataAlvo`. */
export function montarSemana(
  conexao: Conexao,
  semestreAtivo: SemestreAtivo,
  dataAlvo: string,
  hoje: string,
): Semana {
  const { inicio, fim } = limitesDaSemana(dataAlvo);

  const aulas = conexao.db
    .select({
      id: aula.id,
      ofertaId: aula.ofertaId,
      data: aula.data,
      ordem: aula.ordem,
      horaInicio: aula.horaInicio,
      horaFim: aula.horaFim,
      tema: aula.tema,
      estado: aula.estado,
      motivoCancel: aula.motivoCancel,
      sigla: disciplina.sigla,
      disciplina: disciplina.nome,
      cor: oferta.cor,
    })
    .from(aula)
    .innerJoin(oferta, eq(oferta.id, aula.ofertaId))
    .innerJoin(disciplina, eq(disciplina.id, oferta.disciplinaId))
    .where(
      and(
        eq(oferta.semestreId, semestreAtivo.id),
        gte(aula.data, inicio),
        lte(aula.data, fim),
      ),
    )
    .orderBy(asc(aula.data), asc(aula.ordem))
    .all();

  const eventos = conexao.db
    .select({
      id: evento.id,
      titulo: evento.titulo,
      tipo: evento.tipo,
      data: evento.data,
    })
    .from(evento)
    .where(
      and(
        eq(evento.semestreId, semestreAtivo.id),
        gte(evento.data, inicio),
        lte(evento.data, fim),
      ),
    )
    .orderBy(asc(evento.data))
    .all();

  // Tarefas entram por projecao: se `prazo` cai na semana, aparece no dia.
  // Nao ha sincronizacao — e a mesma consulta (fluxos.md).
  const tarefas = conexao.db
    .select({
      id: tarefa.id,
      titulo: tarefa.titulo,
      prazo: sql<string>`${tarefa.prazo}`,
      status: tarefa.status,
    })
    .from(tarefa)
    .where(and(gte(tarefa.prazo, inicio), lte(tarefa.prazo, fim)))
    .orderBy(asc(tarefa.prazo))
    .all();

  const dias: DiaDaSemana[] = diasDaSemana(inicio).map((data) => ({
    data,
    aulas: aulas.filter((a) => a.data === data),
    eventos: eventos.filter((e) => e.data === data),
    tarefas: tarefas.filter((t) => t.prazo === data),
  }));

  const posicao = posicaoNoSemestre(inicio, semestreAtivo.inicio, semestreAtivo.fim);

  return {
    semestre: semestreAtivo,
    inicio,
    fim,
    semana: posicao.semana,
    totalDeSemanas: posicao.total,
    dias,
    pendentes: contarPendentes(conexao, semestreAtivo.id, hoje),
  };
}
