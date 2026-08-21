/**
 * Maquina de estados da aula (docs/fluxo-captura-ux.md).
 *
 * Logica pura: nao toca banco. As transicoes sao a parte do sistema mais facil
 * de quebrar sem perceber, porque o erro nao da excecao — apenas conta a
 * historia errada depois.
 */

export const ESTADOS = [
  'prevista',
  'rascunho',
  'registrada',
  'cancelada',
  'anterior_ao_rastro',
] as const;

export type EstadoAula = (typeof ESTADOS)[number];

/** Estados a partir dos quais o registro rapido abre em branco. */
const ABREM_REGISTRO: ReadonlySet<string> = new Set([
  'prevista',
  'anterior_ao_rastro',
  'rascunho',
]);

export interface ConteudoDaAula {
  tema?: string | null;
  corpoMd?: string | null;
}

function preenchido(texto: string | null | undefined): boolean {
  return typeof texto === 'string' && texto.trim() !== '';
}

/**
 * Estado apos uma gravacao do registro rapido.
 *
 * REGRA DO MVP, refinavel:
 *   so tema            -> rascunho
 *   tema + corpo_md    -> registrada
 *
 * Duvidas, neuronios e materiais NAO influenciam o estado; se influenciassem,
 * virariam obrigatorios de fato.
 *
 * Uma aula ja `registrada` NAO e rebaixada ao apagar o corpo: rebaixar apagaria
 * um fato e faria `registrada_em` mentir.
 *
 * `cancelada` so muda pela acao explicita de cancelar, nunca por gravacao.
 */
export function estadoAposGravacao(
  estadoAtual: string,
  conteudo: ConteudoDaAula,
): EstadoAula {
  if (estadoAtual === 'cancelada') return 'cancelada';
  if (estadoAtual === 'registrada') return 'registrada';

  if (preenchido(conteudo.tema) && preenchido(conteudo.corpoMd)) return 'registrada';
  if (preenchido(conteudo.tema)) return 'rascunho';

  // Sem tema nao ha o que gravar; preserva o estado de origem.
  return estadoAtual as EstadoAula;
}

/**
 * Diz se esta gravacao e a PRIMEIRA entrada em `registrada`.
 *
 * E o unico momento em que `registrada_em` deve ser escrito. A simples saida de
 * `prevista` nao serve: `prevista -> rascunho` existe e nao e registro
 * concluido.
 */
export function ehPrimeiraVezRegistrada(
  estadoAtual: string,
  estadoNovo: string,
  registradaEm: string | null,
): boolean {
  return estadoNovo === 'registrada' && estadoAtual !== 'registrada' && !registradaEm;
}

/**
 * Pendencia: `prevista` com data ja passada. Nada mais.
 *
 * `rascunho` nao cobra — salvar so o tema e sucesso, e completar e Ritual B.
 * `anterior_ao_rastro` nunca cobra (principio 3 do README).
 */
export function ehPendente(
  aula: { estado: string; data: string },
  hoje: string,
): boolean {
  return aula.estado === 'prevista' && aula.data < hoje;
}

/** Para onde o clique no bloco leva. */
export function destinoDoBloco(estado: string): 'registrar' | 'leitura' {
  return ABREM_REGISTRO.has(estado) ? 'registrar' : 'leitura';
}

/** O registro rapido aceita gravacao? Precisa de tema. */
export function podeGravar(conteudo: ConteudoDaAula): boolean {
  return preenchido(conteudo.tema);
}
