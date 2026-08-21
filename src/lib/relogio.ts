/**
 * Data de hoje no calendario LOCAL.
 *
 * `toISOString()` sozinho devolve UTC, e o ritual de registro e a noite: em
 * UTC-3, as 22:00 de uma quinta ja seriam sexta em UTC, e a aula pendente
 * apareceria no dia errado.
 */
export function hojeISO(): string {
  const agora = new Date();
  const local = new Date(agora.getTime() - agora.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}
