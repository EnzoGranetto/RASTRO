/**
 * Geracao de slug para Neuronios.
 *
 * O slug e a identidade estavel do Neuronio na URL e nos vinculos. `nome` pode
 * ser reescrito ("Recursao" -> "Recursao (em arvores)"); o slug nao deveria
 * mudar sem intencao explicita, porque quebra links salvos.
 *
 * A regra acompanha o tokenizer da busca (`unicode61 remove_diacritics 2`):
 * se a busca ignora acentos, o slug tambem ignora, e "recursão" e "recursao"
 * nunca viram dois registros diferentes.
 */

/**
 * Converte um nome livre em slug: minusculas, sem acentos, separado por hifen.
 *
 * @throws {Error} se o nome nao produzir nenhum caractere aproveitavel — o
 * slug e NOT NULL UNIQUE no banco, entao string vazia nao pode passar adiante.
 */
export function gerarSlug(nome: string): string {
  const slug = nome
    .normalize('NFD') // separa letra e acento
    .replace(/[̀-ͯ]/g, '') // descarta os acentos (marcas combinantes)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // tudo que nao e letra/digito vira separador
    .replace(/^-+|-+$/g, ''); // sem hifen solto nas pontas

  if (slug === '') {
    throw new Error(`Nome nao produz slug utilizavel: ${JSON.stringify(nome)}`);
  }

  return slug;
}

/** Diz se um texto ja esta na forma canonica de slug. */
export function ehSlugValido(texto: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(texto);
}
