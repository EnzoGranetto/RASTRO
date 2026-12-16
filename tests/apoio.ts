/**
 * Apoio comum aos testes.
 *
 * Todo teste roda contra um banco em memoria criado do zero e migrado pelas
 * MESMAS migrations que vao para o disco. Testar contra um schema montado a
 * mao provaria apenas que o schema de teste funciona.
 */
import { criarConexaoDeTeste, type Conexao } from '../src/lib/db';

export { type Conexao };

/** Banco em memoria limpo, com todas as migrations aplicadas. */
export function bancoLimpo(): Conexao {
  return criarConexaoDeTeste();
}

/** Nomes das 15 tabelas do dominio (fora as internas do Drizzle e do FTS5). */
export const TABELAS_ESPERADAS = [
  'aula',
  'definicao_versao',
  'disciplina',
  'evento',
  'horario',
  'mensagem',
  'neuronio',
  'neuronio_alias',
  'nota',
  'oferta',
  'projeto',
  'recurso',
  'semestre',
  'tarefa',
  'vinculo',
] as const;

/**
 * Executa algo que deve violar uma constraint do banco.
 *
 * Devolve a mensagem de erro do SQLite. Falha o teste se a operacao passar —
 * uma constraint que nao barra nada e pior que constraint nenhuma, porque
 * transmite seguranca falsa.
 */
export function capturarErro(operacao: () => unknown): string {
  try {
    operacao();
  } catch (erro) {
    return erro instanceof Error ? erro.message : String(erro);
  }
  throw new Error('A operacao deveria ter falhado, mas foi aceita pelo banco.');
}
