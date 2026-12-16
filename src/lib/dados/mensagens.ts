/**
 * Mensagem crua — o que chega pelo bot, guardado antes de qualquer leitura.
 *
 * Regra R2 (docs/especificacao-bot.md): o texto original e guardado inteiro e
 * intacto. Esta funcao nao apara espacos, nao normaliza quebras de linha, nao
 * interpreta nada. O que entrou e o que fica.
 */
import type { Conexao } from '../db';
import { mensagem } from '../db/schema';

export interface MensagemRecebida {
  origem: 'telegram';
  /** Identificador da mensagem na origem (no Telegram, o `message_id`). */
  origemMensagemId: string;
  texto: string;
  /** Timestamp ISO-8601 (ADR-002: nunca epoch). */
  recebidaEm: string;
}

/** Grava a mensagem como `crua` e devolve o id gerado. */
export function guardarMensagemCrua(conexao: Conexao, m: MensagemRecebida): number {
  const linha = conexao.db
    .insert(mensagem)
    .values({
      origem: m.origem,
      origemMensagemId: m.origemMensagemId,
      texto: m.texto,
      recebidaEm: m.recebidaEm,
    })
    .returning({ id: mensagem.id })
    .get();

  return linha.id;
}
