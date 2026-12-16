/**
 * Mensagem crua (especificacao-bot.md, R2): o original sobrevive intacto.
 */
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { guardarMensagemCrua } from '../src/lib/dados/mensagens';
import { mensagem } from '../src/lib/db/schema';
import { bancoLimpo, capturarErro, type Conexao } from './apoio';

let conexao: Conexao;

beforeEach(() => {
  conexao = bancoLimpo();
});

afterEach(() => {
  conexao.sqlite.close();
});

// Exemplo real da secao 3.1 da especificacao, com acento, quebra de linha,
// espaco no fim e emoji — tudo o que uma "limpeza" bem-intencionada estragaria.
const TEXTO_REAL =
  '01/12 Prova de Fundamentos da Matemática\nProva - 5 pontos\nTrabalho - 5 pontos  \n\n📅 ';

describe('guardarMensagemCrua', () => {
  it('guarda o texto byte a byte e nasce crua', () => {
    const id = guardarMensagemCrua(conexao, {
      origem: 'telegram',
      origemMensagemId: '42',
      texto: TEXTO_REAL,
      recebidaEm: '2026-12-16T16:30:00.000Z',
    });

    const linha = conexao.db.select().from(mensagem).where(eq(mensagem.id, id)).get();

    expect(linha).toEqual({
      id,
      origem: 'telegram',
      origemMensagemId: '42',
      texto: TEXTO_REAL,
      recebidaEm: '2026-12-16T16:30:00.000Z',
      processadaEm: null,
      estado: 'crua',
    });
  });
});

describe('constraints de mensagem', () => {
  it('recusa origem fora da lista', () => {
    const erro = capturarErro(() =>
      conexao.sqlite
        .prepare(
          `INSERT INTO mensagem (origem, texto, recebida_em) VALUES ('whatsapp', 'x', '2026-12-16')`,
        )
        .run(),
    );
    expect(erro).toMatch(/CHECK constraint failed: mensagem_origem_valida/);
  });

  it('recusa estado fora da lista', () => {
    const erro = capturarErro(() =>
      conexao.sqlite
        .prepare(
          `INSERT INTO mensagem (origem, texto, recebida_em, estado)
           VALUES ('telegram', 'x', '2026-12-16', 'apagada')`,
        )
        .run(),
    );
    expect(erro).toMatch(/CHECK constraint failed: mensagem_estado_valido/);
  });

  it('recusa mensagem sem texto', () => {
    const erro = capturarErro(() =>
      conexao.sqlite
        .prepare(`INSERT INTO mensagem (origem, recebida_em) VALUES ('telegram', '2026-12-16')`)
        .run(),
    );
    expect(erro).toMatch(/NOT NULL constraint failed: mensagem.texto/);
  });
});
