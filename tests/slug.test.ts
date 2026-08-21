/**
 * Regra de slug.
 *
 * O slug e a identidade estavel do Neuronio. Estes testes fixam o contrato:
 * mudar qualquer um deles significa que links antigos deixam de resolver.
 */
import { describe, expect, it } from 'vitest';

import { ehSlugValido, gerarSlug } from '../src/lib/regras/slug';

describe('gerarSlug', () => {
  it('poe em minusculas', () => {
    expect(gerarSlug('RECURSAO')).toBe('recursao');
  });

  it('remove acentos do portugues', () => {
    expect(gerarSlug('Recursão')).toBe('recursao');
    expect(gerarSlug('Indução matemática')).toBe('inducao-matematica');
    expect(gerarSlug('Análise combinatória')).toBe('analise-combinatoria');
  });

  it('trata cedilha como c', () => {
    expect(gerarSlug('Função')).toBe('funcao');
  });

  it('troca espacos por hifen', () => {
    expect(gerarSlug('complexidade assintotica')).toBe('complexidade-assintotica');
  });

  it('colapsa separadores repetidos num unico hifen', () => {
    expect(gerarSlug('grafo   --   arvore')).toBe('grafo-arvore');
  });

  it('nao deixa hifen sobrando nas pontas', () => {
    expect(gerarSlug('  ...Recursão!  ')).toBe('recursao');
  });

  it('descarta pontuacao e simbolos', () => {
    expect(gerarSlug('Big-O: notação assintótica')).toBe('big-o-notacao-assintotica');
    expect(gerarSlug('C++')).toBe('c');
  });

  it('preserva digitos', () => {
    expect(gerarSlug('Base 2 e base 16')).toBe('base-2-e-base-16');
  });

  it('e estavel: aplicar de novo no proprio slug nao muda nada', () => {
    const nomes = ['Recursão', 'Big-O: notação assintótica', 'Base 2 e base 16'];
    for (const nome of nomes) {
      const slug = gerarSlug(nome);
      expect(gerarSlug(slug)).toBe(slug);
    }
  });

  it('faz nome acentuado e nao acentuado colidirem de proposito', () => {
    // Colidir e o comportamento desejado: evita "Recursão" e "Recursao"
    // virarem dois neuronios. A colisao aparece como UNIQUE constraint no
    // banco, que a aplicacao trata oferecendo fusao (especificacao-neuronios).
    expect(gerarSlug('Recursão')).toBe(gerarSlug('recursao'));
  });

  it('recusa nome que nao produz nenhum caractere util', () => {
    for (const vazio of ['', '   ', '...', '!!!', '---']) {
      expect(() => gerarSlug(vazio)).toThrow(/slug utilizavel/i);
    }
  });
});

describe('ehSlugValido', () => {
  it('aceita a forma canonica', () => {
    expect(ehSlugValido('recursao')).toBe(true);
    expect(ehSlugValido('analise-combinatoria')).toBe(true);
    expect(ehSlugValido('base-2')).toBe(true);
  });

  it('recusa formas nao canonicas', () => {
    for (const invalido of ['Recursao', 'recursão', 'recursao-', '-recursao', 'a--b', '']) {
      expect(ehSlugValido(invalido), `deveria recusar ${JSON.stringify(invalido)}`).toBe(
        false,
      );
    }
  });

  it('valida tudo que gerarSlug produz', () => {
    const nomes = [
      'Recursão',
      'Big-O: notação assintótica',
      'Função de Ackermann',
      '  ...Indução!  ',
      'C++',
    ];
    for (const nome of nomes) {
      expect(ehSlugValido(gerarSlug(nome)), nome).toBe(true);
    }
  });
});
