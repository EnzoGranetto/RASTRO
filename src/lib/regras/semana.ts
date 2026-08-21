/**
 * Semana letiva — logica pura (docs/fluxo-captura-ux.md).
 *
 * A semana do RASTRO e de segunda a sexta. Nao existe aula de fim de semana na
 * grade de 2026.2, e mostrar duas colunas sempre vazias custaria a promessa de
 * "a semana inteira cabe numa tela sem scroll".
 */
import { diaDaSemana, listarDatas, somarDias } from './datas';

/** Quantos dias uteis a grade exibe. 1=segunda ... 5=sexta. */
export const DIAS_UTEIS = 5;

export interface LimitesDaSemana {
  /** Segunda-feira da semana que contem `iso`. */
  inicio: string;
  /** Sexta-feira da mesma semana. */
  fim: string;
}

/** Segunda e sexta da semana que contem a data informada. */
export function limitesDaSemana(iso: string): LimitesDaSemana {
  const inicio = somarDias(iso, -(diaDaSemana(iso) - 1));
  return { inicio, fim: somarDias(inicio, DIAS_UTEIS - 1) };
}

/** As cinco datas da semana, de segunda a sexta. */
export function diasDaSemana(inicio: string): string[] {
  const { fim } = limitesDaSemana(inicio);
  return listarDatas(limitesDaSemana(inicio).inicio, fim);
}

export interface PosicaoNoSemestre {
  semana: number;
  total: number;
}

/**
 * Posicao da semana dentro do semestre — "5 de 18".
 *
 * Conta semanas comecando pela que contem o inicio do semestre. Uma semana
 * fora do intervalo devolve posicao fora de 1..total, o que a interface usa
 * para saber que esta olhando fora do periodo letivo.
 */
export function posicaoNoSemestre(
  inicioDaSemana: string,
  inicioDoSemestre: string,
  fimDoSemestre: string,
): PosicaoNoSemestre {
  // Normaliza as TRES datas para a segunda-feira da sua semana. Sem isso, uma
  // data no meio da semana faz o arredondamento errar em um, e a posicao
  // exibida pula uma semana.
  const alvo = limitesDaSemana(inicioDaSemana).inicio;
  const primeira = limitesDaSemana(inicioDoSemestre).inicio;
  const ultima = limitesDaSemana(fimDoSemestre).inicio;

  const emSemanas = (de: string, ate: string) =>
    Math.round(
      (Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) /
        (7 * 86_400_000),
    );

  return {
    semana: emSemanas(primeira, alvo) + 1,
    total: emSemanas(primeira, ultima) + 1,
  };
}

/**
 * Qual semana abrir.
 *
 * Padrao: a semana de `hoje`. Se hoje estiver fora do semestre, prende na
 * primeira ou na ultima semana letiva — a tela nunca abre vazia.
 */
export function semanaVisivel(
  hoje: string,
  inicioDoSemestre: string,
  fimDoSemestre: string,
): string {
  const alvo = limitesDaSemana(hoje).inicio;
  const primeira = limitesDaSemana(inicioDoSemestre).inicio;
  const ultima = limitesDaSemana(fimDoSemestre).inicio;

  if (alvo < primeira) return primeira;
  if (alvo > ultima) return ultima;
  return alvo;
}
