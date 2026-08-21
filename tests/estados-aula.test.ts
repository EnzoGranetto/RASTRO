/**
 * Maquina de estados da aula (docs/fluxo-captura-ux.md).
 *
 * E o codigo mais facil de quebrar sem perceber no RASTRO: um erro aqui nao da
 * excecao, apenas conta a historia errada depois — uma aula que some das
 * pendencias, um `registrada_em` que mente sobre quando o registro aconteceu.
 */
import { describe, expect, it } from 'vitest';

import {
  destinoDoBloco,
  ehPendente,
  ehPrimeiraVezRegistrada,
  estadoAposGravacao,
  podeGravar,
} from '../src/lib/regras/estados-aula';

describe('estadoAposGravacao — regra do MVP', () => {
  it('so tema vira rascunho', () => {
    expect(estadoAposGravacao('prevista', { tema: 'Conjuntos' })).toBe('rascunho');
    expect(estadoAposGravacao('prevista', { tema: 'Conjuntos', corpoMd: '' })).toBe(
      'rascunho',
    );
  });

  it('tema mais corpo vira registrada', () => {
    expect(estadoAposGravacao('prevista', { tema: 'Conjuntos', corpoMd: 'x' })).toBe(
      'registrada',
    );
  });

  it('trata espacos em branco como vazio', () => {
    expect(estadoAposGravacao('prevista', { tema: 'Conjuntos', corpoMd: '   \n ' })).toBe(
      'rascunho',
    );
  });

  it('aula anterior ao rastro segue a mesma regra', () => {
    expect(estadoAposGravacao('anterior_ao_rastro', { tema: 't' })).toBe('rascunho');
    expect(estadoAposGravacao('anterior_ao_rastro', { tema: 't', corpoMd: 'c' })).toBe(
      'registrada',
    );
  });

  it('rascunho vira registrada ao ganhar corpo', () => {
    expect(estadoAposGravacao('rascunho', { tema: 't', corpoMd: 'c' })).toBe('registrada');
  });

  it('NAO rebaixa registrada ao apagar o corpo', () => {
    // Rebaixar apagaria um fato e faria registrada_em mentir.
    expect(estadoAposGravacao('registrada', { tema: 't', corpoMd: '' })).toBe('registrada');
    expect(estadoAposGravacao('registrada', { tema: 't' })).toBe('registrada');
  });

  it('cancelada so muda pela acao de cancelar, nunca por gravacao', () => {
    expect(estadoAposGravacao('cancelada', { tema: 't', corpoMd: 'c' })).toBe('cancelada');
  });

  it('sem tema preserva o estado de origem', () => {
    expect(estadoAposGravacao('prevista', { tema: '' })).toBe('prevista');
    expect(estadoAposGravacao('anterior_ao_rastro', { tema: '  ' })).toBe(
      'anterior_ao_rastro',
    );
  });

  it('duvidas e neuronios nao influenciam o estado', () => {
    // Se influenciassem, virariam obrigatorios de fato.
    expect(estadoAposGravacao('prevista', { tema: 't' })).toBe('rascunho');
  });
});

describe('ehPrimeiraVezRegistrada', () => {
  it('e verdadeira na primeira entrada em registrada', () => {
    expect(ehPrimeiraVezRegistrada('rascunho', 'registrada', null)).toBe(true);
    expect(ehPrimeiraVezRegistrada('prevista', 'registrada', null)).toBe(true);
  });

  it('e falsa quando ja havia registrada_em', () => {
    expect(ehPrimeiraVezRegistrada('registrada', 'registrada', '2026-09-01T00:00:00Z')).toBe(
      false,
    );
  });

  it('e falsa na transicao prevista -> rascunho', () => {
    // O ponto da decisao C: sair de `prevista` nao e registro concluido.
    expect(ehPrimeiraVezRegistrada('prevista', 'rascunho', null)).toBe(false);
  });

  it('nunca reescreve um registrada_em existente', () => {
    expect(ehPrimeiraVezRegistrada('rascunho', 'registrada', '2026-09-01T00:00:00Z')).toBe(
      false,
    );
  });
});

describe('ehPendente', () => {
  const hoje = '2026-09-15';

  it('cobra prevista com data passada', () => {
    expect(ehPendente({ estado: 'prevista', data: '2026-09-10' }, hoje)).toBe(true);
  });

  it('nao cobra prevista futura nem a de hoje', () => {
    expect(ehPendente({ estado: 'prevista', data: '2026-09-20' }, hoje)).toBe(false);
    expect(ehPendente({ estado: 'prevista', data: hoje }, hoje)).toBe(false);
  });

  it('nao cobra rascunho — salvar so o tema e sucesso', () => {
    expect(ehPendente({ estado: 'rascunho', data: '2026-09-10' }, hoje)).toBe(false);
  });

  it('nunca cobra anterior_ao_rastro', () => {
    expect(ehPendente({ estado: 'anterior_ao_rastro', data: '2026-08-05' }, hoje)).toBe(
      false,
    );
  });

  it('nao cobra registrada nem cancelada', () => {
    expect(ehPendente({ estado: 'registrada', data: '2026-09-10' }, hoje)).toBe(false);
    expect(ehPendente({ estado: 'cancelada', data: '2026-09-10' }, hoje)).toBe(false);
  });
});

describe('destinoDoBloco', () => {
  it('leva ao registro o que ainda pode ser registrado', () => {
    for (const estado of ['prevista', 'anterior_ao_rastro', 'rascunho']) {
      expect(destinoDoBloco(estado), estado).toBe('registrar');
    }
  });

  it('leva a leitura o que ja tem historia', () => {
    expect(destinoDoBloco('registrada')).toBe('leitura');
    expect(destinoDoBloco('cancelada')).toBe('leitura');
  });
});

describe('podeGravar', () => {
  it('exige tema — o unico campo obrigatorio', () => {
    expect(podeGravar({ tema: 'Conjuntos' })).toBe(true);
    expect(podeGravar({ tema: '' })).toBe(false);
    expect(podeGravar({ tema: '   ' })).toBe(false);
    expect(podeGravar({ tema: null })).toBe(false);
  });
});
