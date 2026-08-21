import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AcaoCancelar } from '@/componentes/aula/AcaoCancelar';
import { dataLonga } from '@/componentes/formato';
import { IndicadorEstado, MARCAS } from '@/componentes/semana/IndicadorEstado';
import { obterConexao } from '@/lib/db';
import { obterAula } from '@/lib/dados/registro';

export const dynamic = 'force-dynamic';

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-linha py-5">
      <h2 className="mb-2 font-display text-xs font-bold uppercase tracking-[0.18em] text-tinta-fraca">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

export default async function PaginaAula({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const aulaId = Number(id);
  if (!Number.isInteger(aulaId)) notFound();

  const aula = obterAula(obterConexao(), aulaId);
  if (!aula) notFound();

  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <header className="mb-6">
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <Link
            href="/semana"
            className="font-mono text-[11px] text-tinta-fraca underline underline-offset-2"
          >
            ← semana
          </Link>
          <span className="font-mono text-[11px] text-tinta-fraca">
            {MARCAS[aula.estado]?.rotulo ?? aula.estado}
          </span>
        </div>

        <div className="border-l-2 pl-3" style={{ borderColor: aula.cor ?? 'var(--linha)' }}>
          <p className="flex flex-wrap items-baseline gap-x-2 font-display text-lg font-medium">
            <IndicadorEstado estado={aula.estado} cor={aula.cor} />
            {aula.disciplina}
          </p>
          <p className="mt-0.5 font-mono text-xs text-tinta-fraca">
            {dataLonga(aula.data)} · {aula.horaInicio}–{aula.horaFim}
          </p>
        </div>

        <h1 className="mt-5 font-display text-2xl font-bold leading-tight">
          {aula.tema ?? 'Sem tema registrado'}
        </h1>
      </header>

      {aula.estado === 'cancelada' && (
        <p className="mb-2 rounded-sm border border-linha bg-superficie px-4 py-3 text-sm text-tinta-fraca">
          Aula cancelada — {aula.motivoCancel}
        </p>
      )}

      {aula.corpoMd && (
        <Secao titulo="O que eu aprendi">
          <p className="whitespace-pre-wrap font-mono text-sm leading-relaxed">
            {aula.corpoMd}
          </p>
        </Secao>
      )}

      {aula.duvida && (
        <Secao titulo="Dúvida">
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {aula.duvida.corpoMd}
          </p>
        </Secao>
      )}

      {aula.neuronios.length > 0 && (
        <Secao titulo="Neurônios">
          <ul className="flex flex-wrap gap-2">
            {aula.neuronios.map((n) => (
              <li
                key={n.id}
                className="flex h-9 items-center rounded-sm border border-linha px-3 text-sm"
              >
                {n.nome}
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {aula.materiais.length > 0 && (
        <Secao titulo="Material">
          <ul className="flex flex-col gap-1">
            {aula.materiais.map((m) => (
              <li key={m.id} className="text-sm">
                {m.url ? (
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-marca underline underline-offset-2"
                  >
                    {m.titulo}
                  </a>
                ) : (
                  <span className="font-mono text-tinta-fraca">{m.caminhoLocal}</span>
                )}
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {aula.registradaEm && (
        <p className="border-t border-linha pt-4 font-mono text-[11px] text-tinta-fraca">
          registrada em {aula.registradaEm.slice(0, 10)}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-linha pt-5">
        <Link
          href={`/aula/${aula.id}/registrar`}
          className="flex h-11 items-center rounded-sm border border-linha bg-superficie px-5 font-display text-sm font-medium transition-colors hover:border-marca"
        >
          Editar
        </Link>
        {aula.estado !== 'cancelada' && <AcaoCancelar aulaId={aula.id} />}
      </div>
    </main>
  );
}
