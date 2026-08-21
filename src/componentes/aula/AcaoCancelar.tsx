'use client';

import { useState } from 'react';

import { cancelarRegistro } from '@/app/aula/[id]/acoes';

/**
 * Cancelar aula — acao secundaria.
 *
 * A aula permanece no historico, em cinza, fora das pendencias: "nao teve aula
 * em 14/10" e informacao real da formacao (ADR-004). O motivo e obrigatorio
 * porque e a unica informacao que o cancelamento carrega.
 */
export function AcaoCancelar({ aulaId }: { aulaId: number }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState('');

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="h-11 text-sm text-tinta-fraca underline underline-offset-4 transition-colors hover:text-tinta"
      >
        Cancelar aula
      </button>
    );
  }

  return (
    <form action={cancelarRegistro} className="w-full">
      <input type="hidden" name="aulaId" value={aulaId} />
      <label htmlFor="motivo" className="font-display text-sm font-medium">
        Por que não teve aula?
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="motivo"
          name="motivo"
          autoFocus
          required
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Professora ausente, greve, ponto facultativo…"
          className="h-11 flex-1 rounded-sm border border-linha bg-superficie px-3 text-sm outline-none placeholder:text-tinta-fraca"
        />
        <button
          type="submit"
          disabled={motivo.trim() === ''}
          className="h-11 rounded-sm border border-linha bg-superficie px-4 font-display text-sm font-medium transition-colors hover:border-marca disabled:opacity-40"
        >
          Confirmar
        </button>
        <button
          type="button"
          onClick={() => setAberto(false)}
          className="h-11 px-3 text-sm text-tinta-fraca"
        >
          Voltar
        </button>
      </div>
    </form>
  );
}
