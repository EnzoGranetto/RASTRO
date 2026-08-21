'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { obterConexao } from '@/lib/db';
import { cancelarAula, proximaPendente, registrarAula } from '@/lib/dados/registro';
import { obterSemestreAtivo } from '@/lib/dados/semana';
import { MAXIMO_POR_AULA } from '@/lib/dados/neuronios';
import { hojeISO } from '@/lib/relogio';

function lerNeuronios(bruto: FormDataEntryValue | null): string[] {
  if (typeof bruto !== 'string' || bruto.trim() === '') return [];
  try {
    const lista: unknown = JSON.parse(bruto);
    if (!Array.isArray(lista)) return [];
    return lista
      .filter((n): n is string => typeof n === 'string')
      .slice(0, MAXIMO_POR_AULA);
  } catch {
    return [];
  }
}

/**
 * Grava o registro rapido.
 *
 * `acao = 'proxima'` encadeia para a proxima pendente — e o modo recuperacao:
 * abre uma vez, passa por varias aulas.
 */
export async function salvarRegistro(dadosDoFormulario: FormData) {
  const aulaId = Number(dadosDoFormulario.get('aulaId'));
  const tema = String(dadosDoFormulario.get('tema') ?? '');
  const acao = String(dadosDoFormulario.get('acao') ?? 'salvar');

  const conexao = obterConexao();

  registrarAula(conexao, aulaId, {
    tema,
    corpoMd: String(dadosDoFormulario.get('corpoMd') ?? ''),
    duvida: String(dadosDoFormulario.get('duvida') ?? ''),
    neuronios: lerNeuronios(dadosDoFormulario.get('neuronios')),
    materialUrl: String(dadosDoFormulario.get('materialUrl') ?? ''),
    materialTitulo: String(dadosDoFormulario.get('materialTitulo') ?? ''),
  });

  revalidatePath('/semana');
  revalidatePath(`/aula/${aulaId}`);

  if (acao === 'proxima') {
    const semestre = obterSemestreAtivo(conexao);
    const proxima = semestre
      ? proximaPendente(conexao, semestre.id, hojeISO(), aulaId)
      : undefined;

    redirect(proxima ? `/aula/${proxima}/registrar` : '/semana');
  }

  redirect('/semana');
}

/** Cancela a aula. Ela permanece no historico, em cinza, fora das pendencias. */
export async function cancelarRegistro(dadosDoFormulario: FormData) {
  const aulaId = Number(dadosDoFormulario.get('aulaId'));
  const motivo = String(dadosDoFormulario.get('motivo') ?? '');

  cancelarAula(obterConexao(), aulaId, motivo);

  revalidatePath('/semana');
  revalidatePath(`/aula/${aulaId}`);
  redirect('/semana');
}
