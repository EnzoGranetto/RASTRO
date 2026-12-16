/**
 * Bot de captura — etapa 1 de docs/especificacao-bot.md:
 * "Mensagem enviada aparece no banco."
 *
 * Recebe texto pelo Telegram, grava cru em `mensagem` e responde "✓ guardado".
 * Sem IA, sem parser, sem interpretacao.
 *
 * Long polling, nao webhook: o bot pergunta ao Telegram "chegou algo?" e a
 * pergunta fica pendurada ate chegar mensagem. Funciona atras de qualquer
 * roteador, sem IP publico — por isso serve para rodar local.
 *
 * Mensagens enviadas com o bot desligado nao se perdem: o Telegram guarda as
 * atualizacoes nao confirmadas por ate 24h e as entrega quando ele voltar
 * (especificacao-bot.md, secao 7: reprocessar o que nao foi respondido).
 *
 * Uso:  npm run bot      (le TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID do .env)
 */
import { setTimeout as esperar } from 'node:timers/promises';

import { guardarMensagemCrua } from '../lib/dados/mensagens';
import { obterConexao } from '../lib/db';
import { criarClienteTelegram, type Atualizacao } from './telegram';

const SEGUNDOS_DE_ESPERA = 50;
const PAUSA_APOS_ERRO_MS = 5_000;

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
if (!token) {
  console.error(
    'Falta TELEGRAM_BOT_TOKEN no .env. Crie o bot com o @BotFather no Telegram ' +
      'e copie o token para o .env (modelo em .env.example).',
  );
  process.exit(1);
}

/**
 * Unico chat autorizado a gravar no banco. Sem ele, qualquer pessoa que
 * encontrasse o @ do bot escreveria no RASTRO.
 *
 * Vazio = modo descoberta: o bot apenas responde qual e o chat id, nao grava.
 */
const chatPermitido = lerChatId(process.env.TELEGRAM_CHAT_ID);

const telegram = criarClienteTelegram(token);
const conexao = obterConexao();

async function responder(chatId: number, texto: string): Promise<void> {
  try {
    await telegram.sendMessage(chatId, texto);
  } catch (erro) {
    // A mensagem ja esta (ou nao) no banco; falhar a resposta nao muda isso.
    console.error('falha ao responder:', descrever(erro));
  }
}

async function tratar(atualizacao: Atualizacao): Promise<void> {
  const msg = atualizacao.message;
  if (!msg) return;

  if (chatPermitido === undefined) {
    await responder(
      msg.chat.id,
      `Seu chat id é ${msg.chat.id}.\n` +
        `Coloque TELEGRAM_CHAT_ID=${msg.chat.id} no .env e reinicie o bot.`,
    );
    return;
  }

  if (msg.chat.id !== chatPermitido) {
    console.warn(`ignorada: chat nao autorizado (${msg.chat.id})`);
    return;
  }

  if (msg.text === undefined) {
    console.log('ignorada: mensagem sem texto (foto, figurinha, audio...)');
    return;
  }

  let id: number;
  try {
    id = guardarMensagemCrua(conexao, {
      origem: 'telegram',
      origemMensagemId: String(msg.message_id),
      texto: msg.text,
      recebidaEm: new Date().toISOString(),
    });
  } catch (erro) {
    console.error('falha ao gravar:', descrever(erro));
    await responder(msg.chat.id, '✗ não guardei (erro no banco). Mande de novo.');
    return;
  }

  console.log(`mensagem #${id} guardada`);
  await responder(msg.chat.id, '✓ guardado');
}

async function main(): Promise<void> {
  const eu = await telegram.getMe();
  console.log(`bot @${eu.username} no ar`);
  console.log(
    chatPermitido === undefined
      ? 'modo descoberta: mande qualquer mensagem para saber seu chat id'
      : `gravando mensagens do chat ${chatPermitido}`,
  );

  // Ctrl+C interrompe a espera em vez de deixar o processo preso ate 50s.
  const desligar = new AbortController();
  process.once('SIGINT', () => {
    console.log('encerrando...');
    desligar.abort();
  });

  let offset = 0;

  while (!desligar.signal.aborted) {
    let lote: Atualizacao[];
    try {
      lote = await telegram.getUpdates(offset, SEGUNDOS_DE_ESPERA, desligar.signal);
    } catch (erro) {
      if (desligar.signal.aborted) break;
      console.error('falha ao buscar mensagens:', descrever(erro));
      await esperar(PAUSA_APOS_ERRO_MS, undefined, { signal: desligar.signal }).catch(() => {});
      continue;
    }

    for (const atualizacao of lote) {
      await tratar(atualizacao);
      offset = atualizacao.update_id + 1;
    }
  }

  // O recebimento so e confirmado na PROXIMA chamada com offset maior. Sem
  // esta confirmacao final, o ultimo lote voltaria no proximo inicio e seria
  // gravado de novo.
  if (offset > 0) {
    await telegram.getUpdates(offset, 0).catch(() => {});
  }
  conexao.sqlite.close();
}

function lerChatId(valor: string | undefined): number | undefined {
  const limpo = valor?.trim();
  if (!limpo) return undefined;

  const numero = Number(limpo);
  if (!Number.isSafeInteger(numero)) {
    console.error(`TELEGRAM_CHAT_ID invalido: "${limpo}" (deve ser um numero inteiro).`);
    process.exit(1);
  }
  return numero;
}

function descrever(erro: unknown): string {
  return erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro);
}

main().catch((erro) => {
  console.error('erro fatal:', descrever(erro));
  conexao.sqlite.close();
  process.exit(1);
});
