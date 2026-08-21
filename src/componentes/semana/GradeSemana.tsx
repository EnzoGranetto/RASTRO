import type { Semana } from '@/lib/dados/semana';

import { ColunaDia } from './ColunaDia';
import { IndicadorEstado } from './IndicadorEstado';

/**
 * A grade da semana.
 *
 * O horario aparece UMA vez, no trilho a esquerda: em 2026.2 toda aula comeca
 * as 14:00, e repetir isso em cinco celulas seria ruido. Sobre a regua ficam os
 * nos do rastro — a fileira que conta, numa sacada, quanto da semana ja foi
 * registrado.
 *
 * Abaixo de 900px a grade degrada para lista vertical (docs/fluxo-captura-ux).
 */
export function GradeSemana({ semana, hoje }: { semana: Semana; hoje: string }) {
  const horarios = semana.dias
    .flatMap((d) => d.aulas.map((a) => a.horaInicio))
    .filter((h): h is string => h !== null)
    .sort();

  const abertura = horarios[0];

  return (
    <div>
      {/* Linha do rastro — so faz sentido quando as cinco colunas existem. */}
      <div className="relative mb-3 hidden pl-14 grade:block" aria-hidden>
        {abertura && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 font-mono text-xs text-tinta-fraca">
            {abertura}
          </span>
        )}
        <div className="relative h-px w-full bg-linha">
          <div className="absolute inset-x-0 top-1/2 grid -translate-y-1/2 grid-cols-5">
            {semana.dias.map((dia) => (
              <span key={dia.data} className="flex justify-center">
                <span className="bg-papel px-2">
                  {dia.aulas[0] ? (
                    <IndicadorEstado
                      estado={dia.aulas[0].estado}
                      cor={dia.aulas[0].cor}
                      tamanho="grande"
                    />
                  ) : (
                    <span className="font-mono text-xs text-tinta-fraca">—</span>
                  )}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 grade:grid-cols-5 grade:pl-14">
        {semana.dias.map((dia) => (
          <ColunaDia key={dia.data} dia={dia} ehHoje={dia.data === hoje} />
        ))}
      </div>
    </div>
  );
}
