/**
 * Datas do RASTRO.
 *
 * Todas as datas do banco sao TEXT ISO 'YYYY-MM-DD' (ADR-002). Este modulo e o
 * unico lugar que as converte para `Date`, e sempre em UTC.
 *
 * O motivo do UTC nao e purismo: `new Date('2026-09-03')` ja e UTC, mas
 * `new Date(2026, 8, 3)` e local. Misturar os dois faz uma aula de segunda
 * virar domingo em fuso negativo — que e exatamente o fuso de Araguaina.
 */

const UM_DIA_MS = 86_400_000;

/** Formato aceito em qualquer coluna de data. */
export const PADRAO_ISO = /^\d{4}-\d{2}-\d{2}$/;

function paraUTC(iso: string): Date {
  if (!PADRAO_ISO.test(iso)) {
    throw new Error(`Data fora do formato YYYY-MM-DD: ${JSON.stringify(iso)}`);
  }
  const data = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(data.getTime())) {
    throw new Error(`Data inexistente no calendario: ${JSON.stringify(iso)}`);
  }
  // O V8 nao rejeita '2026-02-30': ele rola para 02/03. Aceitar isso deixaria
  // uma data invalida virar outra data, valida e errada, sem aviso nenhum.
  if (data.toISOString().slice(0, 10) !== iso) {
    throw new Error(`Data inexistente no calendario: ${JSON.stringify(iso)}`);
  }
  return data;
}

function paraISO(data: Date): string {
  return data.toISOString().slice(0, 10);
}

/**
 * Dia da semana na convencao da grade: 1=segunda ... 7=domingo.
 *
 * O JavaScript usa 0=domingo ... 6=sabado; a tabela `horario` usa a convencao
 * ISO-8601. A conversao mora aqui para nao se repetir espalhada pelo codigo.
 */
export function diaDaSemana(iso: string): number {
  const dia = paraUTC(iso).getUTCDay();
  return dia === 0 ? 7 : dia;
}

/** Soma dias (aceita negativo) devolvendo ISO. */
export function somarDias(iso: string, dias: number): string {
  return paraISO(new Date(paraUTC(iso).getTime() + dias * UM_DIA_MS));
}

/**
 * Todas as datas de `inicio` a `fim`, inclusive nas duas pontas.
 *
 * @throws {Error} se `fim` for anterior a `inicio` — a alternativa seria
 * devolver lista vazia, e um semestre invertido geraria zero aulas em silencio.
 */
export function listarDatas(inicio: string, fim: string): string[] {
  const primeiro = paraUTC(inicio).getTime();
  const ultimo = paraUTC(fim).getTime();

  if (ultimo < primeiro) {
    throw new Error(`Intervalo invertido: ${inicio} .. ${fim}`);
  }

  const datas: string[] = [];
  for (let t = primeiro; t <= ultimo; t += UM_DIA_MS) {
    datas.push(paraISO(new Date(t)));
  }
  return datas;
}

/**
 * Comparacao de datas ISO.
 *
 * Datas ISO ordenam corretamente como texto, entao a comparacao lexicografica
 * e a mesma coisa que a cronologica — mas so quando as duas sao validas.
 */
export function ehAnterior(a: string, b: string): boolean {
  paraUTC(a);
  paraUTC(b);
  return a < b;
}
