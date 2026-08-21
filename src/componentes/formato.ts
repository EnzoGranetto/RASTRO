/** Formatacao de datas para a interface. Sempre em UTC, como o resto do RASTRO. */

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** '2026-09-03' -> 'qui 03/09' */
export function dataCurta(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const dia = String(d.getUTCDate()).padStart(2, '0');
  const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${DIAS[d.getUTCDay()]} ${dia}/${mes}`;
}

/** '2026-09-03' -> '03 de setembro de 2026' */
export function dataLonga(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
