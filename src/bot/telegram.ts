/**
 * Cliente minimo da Bot API do Telegram — so `fetch`, sem biblioteca.
 *
 * A Bot API e HTTP puro: cada metodo e um POST em
 *   https://api.telegram.org/bot<TOKEN>/<metodo>
 * com corpo JSON, e toda resposta tem o formato { ok, result } ou
 * { ok: false, error_code, description }. Referencia:
 * https://core.telegram.org/bots/api
 *
 * So os tres metodos e os campos que o bot usa hoje estao tipados aqui.
 * Crescer este arquivo quando um metodo novo for necessario, nao antes.
 *
 * CUIDADO: a URL carrega o token. Nada aqui pode logar a URL.
 */

const API = 'https://api.telegram.org';

export interface Chat {
  id: number;
}

export interface Mensagem {
  message_id: number;
  /** Envio, em segundos desde 1970 (epoch) — converter antes de gravar. */
  date: number;
  chat: Chat;
  /** Ausente em foto, figurinha, audio etc. */
  text?: string;
}

export interface Atualizacao {
  update_id: number;
  message?: Mensagem;
}

interface RespostaApi<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
}

export class ErroTelegram extends Error {
  override name = 'ErroTelegram';
}

export interface ClienteTelegram {
  /** Valida o token e devolve o @ do bot. */
  getMe(): Promise<{ username: string }>;
  /**
   * Long polling: o Telegram segura a requisicao aberta por ate
   * `timeoutSeg` segundos e responde assim que chegar mensagem nova.
   *
   * `offset` confirma o recebimento: tudo com `update_id < offset` e
   * descartado pelo Telegram e nao volta mais.
   */
  getUpdates(offset: number, timeoutSeg: number, sinal?: AbortSignal): Promise<Atualizacao[]>;
  sendMessage(chatId: number, texto: string): Promise<void>;
}

export function criarClienteTelegram(token: string): ClienteTelegram {
  async function chamar<T>(
    metodo: string,
    corpo: object,
    timeoutMs: number,
    sinal?: AbortSignal,
  ): Promise<T> {
    const limite = AbortSignal.timeout(timeoutMs);
    const resposta = await fetch(`${API}/bot${token}/${metodo}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: sinal ? AbortSignal.any([limite, sinal]) : limite,
    });

    let json: RespostaApi<T>;
    try {
      json = (await resposta.json()) as RespostaApi<T>;
    } catch {
      throw new ErroTelegram(`${metodo}: resposta nao-JSON (HTTP ${resposta.status})`);
    }

    if (!json.ok) {
      throw new ErroTelegram(`${metodo}: ${json.error_code} ${json.description}`);
    }
    return json.result as T;
  }

  return {
    getMe: () => chamar('getMe', {}, 10_000),

    getUpdates: (offset, timeoutSeg, sinal) =>
      chamar(
        'getUpdates',
        { offset, timeout: timeoutSeg, allowed_updates: ['message'] },
        // Folga alem do long polling, para o timeout local nao cortar uma
        // resposta que o Telegram ainda esta legitimamente segurando.
        (timeoutSeg + 10) * 1000,
        sinal,
      ),

    sendMessage: async (chatId, texto) => {
      await chamar('sendMessage', { chat_id: chatId, text: texto }, 10_000);
    },
  };
}
