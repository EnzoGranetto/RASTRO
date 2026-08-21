import Link from 'next/link';

import { GradeSemana } from '@/componentes/semana/GradeSemana';
import { Legenda } from '@/componentes/semana/IndicadorEstado';
import { NavegacaoSemana } from '@/componentes/semana/NavegacaoSemana';
import { obterConexao } from '@/lib/db';
import { montarSemana, obterSemestreAtivo } from '@/lib/dados/semana';
import { PADRAO_ISO, somarDias } from '@/lib/regras/datas';
import { semanaVisivel } from '@/lib/regras/semana';
import { hojeISO } from '@/lib/relogio';

export const dynamic = 'force-dynamic';

export default async function PaginaSemana({
  searchParams,
}: {
  searchParams: Promise<{ inicio?: string }>;
}) {
  const { inicio: pedido } = await searchParams;
  const conexao = obterConexao();
  const semestre = obterSemestreAtivo(conexao);
  const hoje = hojeISO();

  if (!semestre) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-16">
        <h1 className="font-display text-2xl font-bold">RASTRO</h1>
        <p className="mt-4 text-tinta-fraca">
          Nenhum semestre ativo. Rode o seed para carregar 2026.2.
        </p>
        <p className="mt-2 font-mono text-sm text-tinta-fraca">npm run db:preparar</p>
      </main>
    );
  }

  const alvo =
    pedido && PADRAO_ISO.test(pedido)
      ? pedido
      : semanaVisivel(hoje, semestre.inicio, semestre.fim);

  const semana = montarSemana(conexao, semestre, alvo, hoje);

  return (
    <main className="mx-auto max-w-[1400px] px-5 py-8 grade:px-8">
      <header className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-xl font-bold tracking-[0.2em]">RASTRO</h1>
        <p className="font-mono text-xs text-tinta-fraca">
          {semestre.rotulo}
          {semestre.periodo ? ` · ${semestre.periodo}º período` : ''}
        </p>
      </header>

      {semana.pendentes > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-linha bg-superficie px-4 py-3">
          <p className="text-sm">
            <span className="font-mono text-marca">⚠</span>{' '}
            <strong className="font-medium">
              {semana.pendentes} {semana.pendentes === 1 ? 'aula pendente' : 'aulas pendentes'}
            </strong>
          </p>
          <Link
            href="/aula/pendente"
            className="flex h-11 items-center rounded-sm bg-marca px-4 font-display text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Registrar agora
            <kbd className="ml-3 font-mono text-[10px] opacity-70">R</kbd>
          </Link>
        </div>
      )}

      <div className="mb-6">
        <NavegacaoSemana
          inicio={semana.inicio}
          fim={semana.fim}
          anterior={somarDias(semana.inicio, -7)}
          proxima={somarDias(semana.inicio, 7)}
          semana={semana.semana}
          total={semana.totalDeSemanas}
          temPendente={semana.pendentes > 0}
        />
      </div>

      <GradeSemana semana={semana} hoje={hoje} />

      <footer className="mt-8 border-t border-linha pt-4">
        <Legenda />
        <p className="mt-3 font-mono text-[11px] text-tinta-fraca">
          ← → muda de semana · H volta para hoje · R vai para a próxima pendente
        </p>
      </footer>
    </main>
  );
}
