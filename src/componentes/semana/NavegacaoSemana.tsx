'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Navegacao entre semanas e atalhos globais da tela.
 *
 * Client Component porque o teclado e o meio principal de operar o RASTRO:
 * ← → trocam de semana, H volta para hoje, R vai direto para a proxima
 * pendente (docs/fluxo-captura-ux.md).
 */

function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false;
  return (
    alvo.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName)
  );
}

function formatar(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const mes = d.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' });
  return `${String(d.getUTCDate()).padStart(2, '0')}/${mes.replace('.', '')}`;
}

export function NavegacaoSemana({
  inicio,
  fim,
  anterior,
  proxima,
  semana,
  total,
  temPendente,
}: {
  inicio: string;
  fim: string;
  anterior: string;
  proxima: string;
  semana: number;
  total: number;
  temPendente: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.metaKey || evento.ctrlKey || evento.altKey) return;
      if (ehCampoDeTexto(evento.target)) return;

      if (evento.key === 'ArrowLeft') {
        evento.preventDefault();
        router.push(`/semana?inicio=${anterior}`);
      } else if (evento.key === 'ArrowRight') {
        evento.preventDefault();
        router.push(`/semana?inicio=${proxima}`);
      } else if (evento.key.toLowerCase() === 'h') {
        evento.preventDefault();
        router.push('/semana');
      } else if (evento.key.toLowerCase() === 'r' && temPendente) {
        evento.preventDefault();
        router.push('/aula/pendente');
      }
    }

    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [router, anterior, proxima, temPendente]);

  const seta =
    'flex h-11 w-11 items-center justify-center rounded-sm border border-linha bg-superficie font-mono text-sm transition-colors hover:border-marca';

  return (
    <nav className="flex items-center gap-3" aria-label="Navegação entre semanas">
      <Link href={`/semana?inicio=${anterior}`} className={seta} aria-label="Semana anterior">
        ‹
      </Link>

      <p className="flex-1 text-center">
        <span className="font-display text-base font-medium">
          {formatar(inicio)} – {formatar(fim)}
        </span>
        <span className="ml-3 font-mono text-xs text-tinta-fraca">
          semana {semana} de {total}
        </span>
      </p>

      <Link href={`/semana?inicio=${proxima}`} className={seta} aria-label="Próxima semana">
        ›
      </Link>
    </nav>
  );
}
