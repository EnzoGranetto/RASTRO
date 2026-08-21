/**
 * Regras de geracao e reconciliacao de aulas (ADR-004).
 *
 * Logica PURA: entra grade, saem decisoes. Nao conhece banco, nao escreve
 * nada. O acesso a dados fica em src/lib/dados/aulas.ts.
 *
 * A separacao e proposital. Estas sao, segundo o README, as duas unicas
 * funcoes do RASTRO que realmente precisam de teste — e testar decisao pura
 * e muito mais barato que montar banco para cada caso de borda.
 */
import { diaDaSemana, ehAnterior, listarDatas } from './datas';

/** Uma linha de `horario`: um bloco da grade. */
export interface BlocoDaGrade {
  ofertaId: number;
  diaSemana: number;
  horaInicio: string;
  horaFim: string;
}

/** Estados que uma aula recem-gerada pode ter. */
export type EstadoGerado = 'prevista' | 'anterior_ao_rastro';

/** Uma aula que a geracao decidiu que deve existir. */
export interface AulaPlanejada {
  ofertaId: number;
  data: string;
  ordem: number;
  horaInicio: string;
  horaFim: string;
  estado: EstadoGerado;
}

export interface ParametrosDeGeracao {
  inicio: string;
  fim: string;
  /** Aulas antes desta data nascem `anterior_ao_rastro`. Ausente = cobra tudo. */
  dataAdesao?: string | null;
  blocos: BlocoDaGrade[];
  /** Datas de feriado — a geracao as pula por completo. */
  feriados?: Iterable<string>;
}

/** Chave de agrupamento de blocos contiguos: uma aula por (oferta, dia). */
function chave(ofertaId: number, diaSemana: number): string {
  return `${ofertaId}:${diaSemana}`;
}

/**
 * Une os blocos de uma mesma oferta no mesmo dia da semana em UM encontro.
 *
 * Garantia 4 do ADR-004. FMC ocupa 14:00-17:30 e 17:30-18:20 na terca: e uma
 * aula de 14:00 as 18:20, nao duas. Gerar por linha de `horario` produziria
 * ~18 aulas fantasma de FMC no semestre.
 */
export function unirBlocosContiguos(
  blocos: BlocoDaGrade[],
): Map<string, BlocoDaGrade> {
  const unidos = new Map<string, BlocoDaGrade>();

  for (const bloco of blocos) {
    const k = chave(bloco.ofertaId, bloco.diaSemana);
    const atual = unidos.get(k);

    if (!atual) {
      unidos.set(k, { ...bloco });
      continue;
    }

    // Horas 'HH:MM' comparam corretamente como texto.
    if (bloco.horaInicio < atual.horaInicio) atual.horaInicio = bloco.horaInicio;
    if (bloco.horaFim > atual.horaFim) atual.horaFim = bloco.horaFim;
  }

  return unidos;
}

/**
 * Decide quais aulas devem existir no semestre.
 *
 * Nao consulta o que ja existe: quem filtra duplicatas e a camada de dados,
 * porque a idempotencia depende do banco. Aqui so se responde "o que a grade
 * manda existir".
 */
export function planejarAulas(params: ParametrosDeGeracao): AulaPlanejada[] {
  const { inicio, fim, dataAdesao, blocos } = params;
  const feriados = new Set(params.feriados ?? []);
  const porDia = new Map<number, BlocoDaGrade[]>();

  for (const bloco of unirBlocosContiguos(blocos).values()) {
    const doDia = porDia.get(bloco.diaSemana);
    if (doDia) doDia.push(bloco);
    else porDia.set(bloco.diaSemana, [bloco]);
  }

  const planejadas: AulaPlanejada[] = [];

  for (const data of listarDatas(inicio, fim)) {
    if (feriados.has(data)) continue;

    const doDia = porDia.get(diaDaSemana(data));
    if (!doDia) continue;

    // Dividas anteriores a adesao existem como historico, mas nao cobram
    // (ADR-004: "o RASTRO morre por atrito").
    const estado: EstadoGerado =
      dataAdesao && ehAnterior(data, dataAdesao) ? 'anterior_ao_rastro' : 'prevista';

    for (const bloco of doDia) {
      planejadas.push({
        ofertaId: bloco.ofertaId,
        data,
        ordem: 1,
        horaInicio: bloco.horaInicio,
        horaFim: bloco.horaFim,
        estado,
      });
    }
  }

  return planejadas;
}

// =============================================================================
// RECONCILIACAO
// =============================================================================

/** Uma aula que ja esta no banco, do ponto de vista da reconciliacao. */
export interface AulaExistente {
  id: number;
  ofertaId: number;
  data: string;
  estado: string;
  tema: string | null;
  corpoMd: string | null;
}

export type MotivoDeConflito = 'ja_passou' | 'nao_esta_prevista' | 'tem_conteudo';

export interface Conflito {
  aulaId: number;
  ofertaId: number;
  data: string;
  motivo: MotivoDeConflito;
}

export interface PlanoDeReconciliacao {
  /** Aulas que podem sumir sem perda: futuras, em branco, fora da grade. */
  removiveis: AulaExistente[];
  /** Fora da grade, mas com algo a perder. Decisao manual (ADR-004). */
  conflitos: Conflito[];
}

function estaEmBranco(aula: AulaExistente): boolean {
  const vazio = (t: string | null) => t === null || t.trim() === '';
  return vazio(aula.tema) && vazio(aula.corpoMd);
}

/**
 * Separa o que a mudanca de grade tornou obsoleto.
 *
 * Regra do ADR-004: remove APENAS aula futura, em branco, cujo dia da semana
 * saiu da grade. Qualquer outra coisa vira conflito para decisao manual —
 * aula passada e historico, nao previsao, e historico nao se apaga.
 *
 * @param hoje data ISO de referencia; aulas ate `hoje` inclusive sao passado.
 */
export function planejarReconciliacao(
  aulas: AulaExistente[],
  gradeAtual: BlocoDaGrade[],
  hoje: string,
): PlanoDeReconciliacao {
  const naGrade = new Set(
    gradeAtual.map((b) => chave(b.ofertaId, b.diaSemana)),
  );

  const removiveis: AulaExistente[] = [];
  const conflitos: Conflito[] = [];

  for (const aula of aulas) {
    // Continua na grade: nao e assunto da reconciliacao.
    if (naGrade.has(chave(aula.ofertaId, diaDaSemana(aula.data)))) continue;

    const conflito = (motivo: MotivoDeConflito): Conflito => ({
      aulaId: aula.id,
      ofertaId: aula.ofertaId,
      data: aula.data,
      motivo,
    });

    if (!ehAnterior(hoje, aula.data)) {
      conflitos.push(conflito('ja_passou'));
    } else if (aula.estado !== 'prevista') {
      conflitos.push(conflito('nao_esta_prevista'));
    } else if (!estaEmBranco(aula)) {
      conflitos.push(conflito('tem_conteudo'));
    } else {
      removiveis.push(aula);
    }
  }

  return { removiveis, conflitos };
}
