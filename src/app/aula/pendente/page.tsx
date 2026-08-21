import { redirect } from 'next/navigation';

import { obterConexao } from '@/lib/db';
import { obterSemestreAtivo } from '@/lib/dados/semana';
import { proximaPendente } from '@/lib/dados/registro';
import { hojeISO } from '@/lib/relogio';

export const dynamic = 'force-dynamic';

/**
 * Atalho para a proxima aula pendente.
 *
 * Nao e tela: resolve o alvo e redireciona. E o que sustenta o modo
 * recuperacao sem precisar de uma tela separada (ADR-004, fluxos.md).
 */
export default async function Pendente() {
  const conexao = obterConexao();
  const semestre = obterSemestreAtivo(conexao);
  if (!semestre) redirect('/semana');

  const id = proximaPendente(conexao, semestre.id, hojeISO());
  redirect(id ? `/aula/${id}/registrar` : '/semana');
}
