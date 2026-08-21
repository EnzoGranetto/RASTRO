import Link from 'next/link';
import { notFound } from 'next/navigation';

import { FormularioRegistro } from '@/componentes/aula/FormularioRegistro';
import { dataCurta } from '@/componentes/formato';
import { IndicadorEstado } from '@/componentes/semana/IndicadorEstado';
import { obterConexao } from '@/lib/db';
import { listarNeuronios } from '@/lib/dados/neuronios';
import { obterAula } from '@/lib/dados/registro';
import { contarPendentes } from '@/lib/dados/semana';
import { hojeISO } from '@/lib/relogio';

export const dynamic = 'force-dynamic';

const MARCA_EVENTO: Record<string, string> = {
  prova: '📌',
  entrega: '📤',
  feriado: '⊘',
  outro: '•',
};

export default async function PaginaRegistrar({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const aulaId = Number(id);
  if (!Number.isInteger(aulaId)) notFound();

  const conexao = obterConexao();
  const aula = obterAula(conexao, aulaId);
  if (!aula) notFound();

  const pendentes = contarPendentes(conexao, aula.semestreId, hojeISO());

  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <header className="mb-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-xs font-bold uppercase tracking-[0.2em]">
            Registrar aula
          </h1>
          <p className="font-mono text-[11px] text-tinta-fraca">
            {pendentes > 0 && `${pendentes} pendente${pendentes === 1 ? '' : 's'} · `}
            <Link href="/semana" className="underline underline-offset-2">
              Esc para sair
            </Link>
          </p>
        </div>

        <div
          className="border-l-2 pl-3"
          style={{ borderColor: aula.cor ?? 'var(--linha)' }}
        >
          <p className="flex flex-wrap items-baseline gap-x-2 font-display text-lg font-medium">
            <IndicadorEstado estado={aula.estado} cor={aula.cor} />
            {aula.disciplina}
          </p>
          <p className="mt-0.5 font-mono text-xs text-tinta-fraca">
            {dataCurta(aula.data)} · {aula.horaInicio}–{aula.horaFim}
            {aula.ordem > 1 && ` · aula ${aula.ordem} do dia`}
          </p>
          {aula.estado === 'anterior_ao_rastro' && (
            <p className="mt-1 font-mono text-[11px] text-tinta-fraca">
              Anterior à adesão ao RASTRO — registrar aqui é opcional.
            </p>
          )}
          {aula.eventos.map((e) => (
            <p key={e.titulo} className="mt-1 font-mono text-[11px] text-tinta-fraca">
              <span aria-hidden>{MARCA_EVENTO[e.tipo] ?? '•'}</span> {e.titulo}
            </p>
          ))}
        </div>
      </header>

      <FormularioRegistro
        aulaId={aula.id}
        inicial={{
          tema: aula.tema ?? '',
          corpoMd: aula.corpoMd ?? '',
          duvida: aula.duvida?.corpoMd ?? '',
          materialUrl: '',
        }}
        catalogoDeNeuronios={listarNeuronios(conexao)}
        neuroniosIniciais={aula.neuronios.map((n) => n.nome)}
      />
    </main>
  );
}
