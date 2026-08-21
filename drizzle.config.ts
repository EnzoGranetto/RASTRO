import { defineConfig } from 'drizzle-kit';

/**
 * Configuracao do Drizzle Kit — RASTRO v0.1
 *
 * Fonte de verdade do banco: src/lib/db/schema.ts (ainda nao criado).
 * O SQL em docs/decisoes/anexos/ e referencia historica, nao e aplicado.
 *
 * ADR-002: SQLite hoje, PostgreSQL depois. A migracao troca `dialect` e
 * `dbCredentials`; o schema em TypeScript permanece.
 */
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/lib/db/schema.ts',
  out: './migrations',
  dbCredentials: {
    url: process.env.RASTRO_DB ?? './rastro.db',
  },
  strict: true,
  verbose: true,
});
