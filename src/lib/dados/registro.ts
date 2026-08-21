/**
 * Registro rapido de aula — caminho de escrita (docs/fluxo-captura-ux.md).
 *
 * Uma gravacao = uma transacao. Ou a aula, a duvida, os neuronios e o material
 * entram juntos, ou nada entra.
 */
import { and, asc, eq, lte, sql } from 'drizzle-orm';

import type { Conexao } from '../db';
import { aula, disciplina, evento, nota, oferta, recurso, vinculo } from '../db/schema';
import {
  ehPrimeiraVezRegistrada,
  estadoAposGravacao,
  podeGravar,
} from '../regras/estados-aula';
import { neuroniosDaAula, sincronizarNeuroniosDaAula } from './neuronios';

export interface AulaParaRegistro {
  id: number;
  ofertaId: number;
  semestreId: number;
  data: string;
  ordem: number;
  horaInicio: string | null;
  horaFim: string | null;
  tema: string | null;
  corpoMd: string | null;
  estado: string;
  motivoCancel: string | null;
  registradaEm: string | null;
  disciplina: string;
  sigla: string | null;
  cor: string | null;
  eventos: { titulo: string; tipo: string }[];
  neuronios: { id: number; nome: string }[];
  duvida: { id: number; corpoMd: string } | null;
  materiais: { id: number; titulo: string; url: string | null; caminhoLocal: string | null }[];
}

/** Tudo o que as telas de aula precisam, numa chamada. */
export function obterAula(conexao: Conexao, aulaId: number): AulaParaRegistro | undefined {
  const base = conexao.db
    .select({
      id: aula.id,
      ofertaId: aula.ofertaId,
      semestreId: oferta.semestreId,
      data: aula.data,
      ordem: aula.ordem,
      horaInicio: aula.horaInicio,
      horaFim: aula.horaFim,
      tema: aula.tema,
      corpoMd: aula.corpoMd,
      estado: aula.estado,
      motivoCancel: aula.motivoCancel,
      registradaEm: aula.registradaEm,
      disciplina: disciplina.nome,
      sigla: disciplina.sigla,
      cor: oferta.cor,
    })
    .from(aula)
    .innerJoin(oferta, eq(oferta.id, aula.ofertaId))
    .innerJoin(disciplina, eq(disciplina.id, oferta.disciplinaId))
    .where(eq(aula.id, aulaId))
    .get();

  if (!base) return undefined;

  const eventos = conexao.db
    .select({ titulo: evento.titulo, tipo: evento.tipo })
    .from(evento)
    .where(and(eq(evento.semestreId, base.semestreId), eq(evento.data, base.data)))
    .all();

  const duvida = conexao.db
    .select({ id: nota.id, corpoMd: nota.corpoMd })
    .from(vinculo)
    .innerJoin(nota, eq(nota.id, vinculo.origemId))
    .where(
      sql`${vinculo.origemTipo} = 'nota' AND ${vinculo.destinoTipo} = 'aula'
          AND ${vinculo.destinoId} = ${aulaId} AND ${nota.tipo} = 'duvida'`,
    )
    .get();

  const materiais = conexao.db
    .select({
      id: recurso.id,
      titulo: recurso.titulo,
      url: recurso.url,
      caminhoLocal: recurso.caminhoLocal,
    })
    .from(recurso)
    .where(eq(recurso.aulaId, aulaId))
    .all();

  return {
    ...base,
    eventos,
    neuronios: neuroniosDaAula(conexao, aulaId).map((n) => ({ id: n.id, nome: n.nome })),
    duvida: duvida ?? null,
    materiais,
  };
}

export interface DadosDoRegistro {
  tema: string;
  corpoMd?: string;
  duvida?: string;
  neuronios?: string[];
  materialUrl?: string;
  materialTitulo?: string;
}

export interface ResultadoRegistro {
  aulaId: number;
  estado: string;
  registradaAgora: boolean;
}

const agora = () => new Date().toISOString();

/**
 * Grava o registro rapido.
 *
 * `registrada_em` e escrito APENAS na primeira entrada em `registrada`.
 * `atualizado_em` e escrito em toda gravacao.
 *
 * @throws {Error} se a aula nao existir ou se faltar o tema — unico campo
 * obrigatorio.
 */
export function registrarAula(
  conexao: Conexao,
  aulaId: number,
  dados: DadosDoRegistro,
): ResultadoRegistro {
  const atual = obterAula(conexao, aulaId);
  if (!atual) throw new Error(`Aula ${aulaId} nao existe.`);

  const tema = dados.tema.trim();
  const corpoMd = dados.corpoMd?.trim() ?? '';

  if (!podeGravar({ tema })) {
    throw new Error('O tema da aula e obrigatorio.');
  }

  const estadoNovo = estadoAposGravacao(atual.estado, { tema, corpoMd });
  const primeiraVez = ehPrimeiraVezRegistrada(
    atual.estado,
    estadoNovo,
    atual.registradaEm,
  );
  const instante = agora();

  conexao.db.transaction((tx) => {
    tx.update(aula)
      .set({
        tema,
        corpoMd: corpoMd === '' ? null : corpoMd,
        estado: estadoNovo,
        atualizadoEm: instante,
        ...(primeiraVez ? { registradaEm: instante } : {}),
      })
      .where(eq(aula.id, aulaId))
      .run();

    // --- Duvida ---------------------------------------------------------
    // Uma duvida por aula neste MVP. Texto vazio nao apaga a existente: o par
    // duvida/resolucao e registro real da formacao (fluxos.md).
    const textoDuvida = dados.duvida?.trim() ?? '';
    if (textoDuvida !== '') {
      if (atual.duvida) {
        tx.update(nota)
          .set({ corpoMd: textoDuvida })
          .where(eq(nota.id, atual.duvida.id))
          .run();
      } else {
        const criada = tx
          .insert(nota)
          .values({
            tipo: 'duvida',
            titulo: tema.slice(0, 120),
            corpoMd: textoDuvida,
            status: 'aberta',
          })
          .returning({ id: nota.id })
          .get();

        tx.insert(vinculo)
          .values({
            origemTipo: 'nota',
            origemId: criada.id,
            destinoTipo: 'aula',
            destinoId: aulaId,
            rotulo: 'relaciona_se_com',
          })
          .run();
      }
    }

    // --- Neuronios ------------------------------------------------------
    sincronizarNeuroniosDaAula(tx, aulaId, dados.neuronios ?? []);

    // --- Material -------------------------------------------------------
    // ADR-007: recurso e ponteiro, nunca upload.
    const url = dados.materialUrl?.trim() ?? '';
    if (url !== '') {
      const jaTem = atual.materiais.some((m) => m.url === url);
      if (!jaTem) {
        tx.insert(recurso)
          .values({
            titulo: dados.materialTitulo?.trim() || url,
            url,
            tipo: 'link',
            aulaId,
            disciplinaId: null,
          })
          .run();
      }
    }
  });

  return { aulaId, estado: estadoNovo, registradaAgora: primeiraVez };
}

/**
 * Cancela uma aula: ela permanece no historico, em cinza, fora das pendencias.
 *
 * @throws {Error} se o motivo estiver vazio — "cancelada sem motivo" perde a
 * unica informacao que o cancelamento carrega.
 */
export function cancelarAula(conexao: Conexao, aulaId: number, motivo: string): void {
  const texto = motivo.trim();
  if (texto === '') throw new Error('Informe o motivo do cancelamento.');

  conexao.db
    .update(aula)
    .set({ estado: 'cancelada', motivoCancel: texto, atualizadoEm: agora() })
    .where(eq(aula.id, aulaId))
    .run();
}

/**
 * Proxima aula pendente: `prevista` com data ja passada.
 *
 * Ordem: data crescente e, no mesmo dia, por `ordem`. Ficam de fora
 * `rascunho`, `anterior_ao_rastro`, `cancelada` e `registrada`.
 */
export function proximaPendente(
  conexao: Conexao,
  semestreId: number,
  hoje: string,
  excetoAulaId?: number,
): number | undefined {
  const linha = conexao.db
    .select({ id: aula.id })
    .from(aula)
    .innerJoin(oferta, eq(oferta.id, aula.ofertaId))
    .where(
      and(
        eq(oferta.semestreId, semestreId),
        eq(aula.estado, 'prevista'),
        lte(aula.data, hoje),
        excetoAulaId ? sql`${aula.id} <> ${excetoAulaId}` : sql`1 = 1`,
      ),
    )
    .orderBy(asc(aula.data), asc(aula.ordem))
    .get();

  return linha?.id;
}
