/**
 * O no do rastro.
 *
 * Cada aula da semana pousa um no sobre a regua das 14:00. A fileira dos cinco
 * nos e o rastro da semana: `● ◐ ○ ○ ○` conta o quanto foi registrado numa
 * sacada, antes de ler qualquer texto.
 */

export const MARCAS: Record<string, { marca: string; rotulo: string }> = {
  registrada: { marca: '●', rotulo: 'registrada' },
  rascunho: { marca: '◐', rotulo: 'rascunho' },
  prevista: { marca: '○', rotulo: 'prevista' },
  cancelada: { marca: '⊗', rotulo: 'cancelada' },
  anterior_ao_rastro: { marca: '·', rotulo: 'anterior ao RASTRO' },
};

const APAGADOS = new Set(['cancelada', 'anterior_ao_rastro']);

export function IndicadorEstado({
  estado,
  cor,
  tamanho = 'normal',
}: {
  estado: string;
  cor?: string | null;
  tamanho?: 'normal' | 'grande';
}) {
  const info = MARCAS[estado] ?? MARCAS.prevista!;
  const apagado = APAGADOS.has(estado);

  return (
    <span
      title={info.rotulo}
      aria-label={info.rotulo}
      className={`font-mono leading-none ${
        tamanho === 'grande' ? 'text-2xl' : 'text-lg'
      }`}
      style={{ color: apagado ? 'var(--tinta-fraca)' : (cor ?? 'var(--tinta)') }}
    >
      {info.marca}
    </span>
  );
}

export function Legenda() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-tinta-fraca">
      {Object.entries(MARCAS).map(([estado, info]) => (
        <li key={estado} className="flex items-center gap-1.5">
          <span aria-hidden>{info.marca}</span>
          <span>{info.rotulo}</span>
        </li>
      ))}
    </ul>
  );
}
