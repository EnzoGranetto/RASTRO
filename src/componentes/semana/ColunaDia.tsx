import Link from 'next/link';

import type { BlocoDeAula, DiaDaSemana } from '@/lib/dados/semana';
import { destinoDoBloco } from '@/lib/regras/estados-aula';

import { IndicadorEstado } from './IndicadorEstado';

const NOMES = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

function rotuloDoDia(iso: string): { nome: string; dia: string } {
  const d = new Date(`${iso}T00:00:00Z`);
  const indice = (d.getUTCDay() + 6) % 7;
  return { nome: NOMES[indice]!, dia: String(d.getUTCDate()).padStart(2, '0') };
}

const MARCA_EVENTO: Record<string, string> = {
  prova: '📌',
  entrega: '📤',
  feriado: '⊘',
  outro: '•',
};

function Bloco({ aula }: { aula: BlocoDeAula }) {
  const destino =
    destinoDoBloco(aula.estado) === 'registrar'
      ? `/aula/${aula.id}/registrar`
      : `/aula/${aula.id}`;

  const apagado = aula.estado === 'cancelada' || aula.estado === 'anterior_ao_rastro';

  return (
    <Link
      href={destino}
      className="group block min-h-[44px] rounded-sm border border-linha bg-superficie px-3 py-2.5 transition-colors hover:border-marca"
    >
      <span className="flex items-baseline gap-2">
        <IndicadorEstado estado={aula.estado} cor={aula.cor} />
        <span
          className={`font-display text-sm font-bold tracking-wide ${
            apagado ? 'text-tinta-fraca' : ''
          }`}
          style={apagado ? undefined : { color: aula.cor ?? 'var(--tinta)' }}
        >
          {aula.sigla ?? aula.disciplina}
        </span>
        {aula.ordem > 1 && (
          <sup className="font-mono text-[10px] text-tinta-fraca">{aula.ordem}</sup>
        )}
      </span>

      <p
        className={`mt-1.5 text-sm leading-snug ${
          apagado ? 'text-tinta-fraca line-through' : ''
        } ${aula.tema ? '' : 'text-tinta-fraca'}`}
      >
        {aula.tema ?? '—'}
      </p>

      {aula.estado === 'anterior_ao_rastro' && (
        <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-tinta-fraca">
          não cobra
        </p>
      )}
      {aula.estado === 'cancelada' && aula.motivoCancel && (
        <p className="mt-1 font-mono text-[10px] text-tinta-fraca">{aula.motivoCancel}</p>
      )}

      {aula.horaInicio && (
        <p className="mt-2 font-mono text-[11px] text-tinta-fraca">
          {aula.horaInicio}–{aula.horaFim}
        </p>
      )}

      <span
        aria-hidden
        className="mt-2 block h-[3px] w-full rounded-full opacity-70"
        style={{ backgroundColor: apagado ? 'var(--linha)' : (aula.cor ?? 'var(--linha)') }}
      />
    </Link>
  );
}

export function ColunaDia({ dia, ehHoje }: { dia: DiaDaSemana; ehHoje: boolean }) {
  const { nome, dia: numero } = rotuloDoDia(dia.data);
  const feriado = dia.eventos.find((e) => e.tipo === 'feriado');

  return (
    <section className="flex flex-col gap-2" aria-label={`${nome} ${numero}`}>
      <header className="flex items-baseline justify-between border-b border-linha pb-1">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.18em]">
          {nome} {numero}
        </h2>
        {ehHoje && (
          <span className="font-mono text-[10px] uppercase tracking-wider text-marca">
            hoje
          </span>
        )}
      </header>

      {(dia.eventos.length > 0 || dia.tarefas.length > 0) && (
        <ul className="flex flex-col gap-1">
          {dia.eventos.map((e) => (
            <li key={e.id} className="font-mono text-[11px] text-tinta-fraca">
              <span aria-hidden>{MARCA_EVENTO[e.tipo] ?? '•'}</span> {e.titulo}
            </li>
          ))}
          {dia.tarefas.map((t) => (
            <li key={t.id} className="font-mono text-[11px] text-tinta-fraca">
              <span aria-hidden>▢</span> {t.titulo}
            </li>
          ))}
        </ul>
      )}

      {dia.aulas.length > 0 ? (
        dia.aulas.map((a) => <Bloco key={a.id} aula={a} />)
      ) : (
        <p className="rounded-sm border border-dashed border-linha px-3 py-2.5 font-mono text-[11px] text-tinta-fraca">
          {feriado ? 'sem aula' : '—'}
        </p>
      )}
    </section>
  );
}
