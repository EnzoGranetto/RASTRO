/**
 * RASTRO — conexao SQLite.
 *
 * ADR-002: o banco e um arquivo. ADR-005: driver better-sqlite3 sob o Drizzle.
 *
 * REGRA CRITICA: o SQLite desliga chaves estrangeiras por padrao, e a diretiva
 * e por CONEXAO, nao por banco. Um `PRAGMA foreign_keys = ON` esquecido nao da
 * erro: ele simplesmente permite orfaos silenciosos. Por isso toda conexao do
 * RASTRO nasce daqui, e `criarConexao` e o unico lugar que abre banco.
 */
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

import * as schema from './schema';

export * as schema from './schema';

/** Banco em memoria — usado pelos testes. */
export const EM_MEMORIA = ':memory:';

/** Caminho padrao do banco em disco, sobrescrivivel por variavel de ambiente. */
export const CAMINHO_PADRAO = process.env.RASTRO_DB ?? './rastro.db';

/** Pasta das migrations versionadas (ver drizzle.config.ts). */
export const PASTA_MIGRATIONS = './migrations';

/**
 * Uma conexao aberta: o handle bruto do better-sqlite3 e o Drizzle por cima.
 *
 * O handle bruto fica exposto de proposito. O FTS5 nao e expressavel no DSL do
 * Drizzle (ADR-002, item 6) e precisa de SQL direto; o resto do sistema deve
 * usar `db`.
 */
export interface Conexao {
  sqlite: Database.Database;
  db: BetterSQLite3Database<typeof schema>;
}

/**
 * Abre uma conexao com os PRAGMAs do RASTRO aplicados.
 *
 * `foreign_keys` e ligado sempre. `journal_mode = WAL` so faz sentido em banco
 * de arquivo — em memoria o SQLite ignora e devolve 'memory'.
 */
export function criarConexao(url: string = CAMINHO_PADRAO): Conexao {
  const sqlite = new Database(url);

  sqlite.pragma('foreign_keys = ON');
  if (url !== EM_MEMORIA) {
    sqlite.pragma('journal_mode = WAL');
  }

  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
}

/** Aplica as migrations pendentes a uma conexao ja aberta. */
export function aplicarMigrations(
  conexao: Conexao,
  pasta: string = PASTA_MIGRATIONS,
): void {
  migrate(conexao.db, { migrationsFolder: pasta });
}

/** Conexao em memoria ja migrada. Atalho para os testes. */
export function criarConexaoDeTeste(pasta: string = PASTA_MIGRATIONS): Conexao {
  const conexao = criarConexao(EM_MEMORIA);
  aplicarMigrations(conexao, pasta);
  return conexao;
}

let padrao: Conexao | undefined;

/**
 * Conexao compartilhada com o banco em disco, aberta na primeira chamada.
 *
 * Preguicosa de proposito: importar este modulo nao pode criar `rastro.db` como
 * efeito colateral — os testes importam o schema daqui e rodam em memoria.
 */
export function obterConexao(): Conexao {
  padrao ??= criarConexao();
  return padrao;
}
