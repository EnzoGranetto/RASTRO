/**
 * Prepara o banco em disco para uso real.
 *
 * Aplica as migrations, semeia 2026.2 se ainda nao estiver semeado e gera as
 * aulas previstas. Pode rodar de novo com seguranca: a geracao e idempotente
 * (ADR-004) e o seed recusa duplicar.
 *
 * Uso:  npm run db:preparar
 */
import { eq } from 'drizzle-orm';

import { gerarAulasDoSemestre } from '../src/lib/dados/aulas';
import { aplicarMigrations, criarConexao } from '../src/lib/db';
import { semestre } from '../src/lib/db/schema';
import { ROTULO_SEMESTRE, semear2026_2 } from './2026-2';

const conexao = criarConexao();

aplicarMigrations(conexao);
console.log('migrations aplicadas');

let semestreId: number;

const existente = conexao.db
  .select({ id: semestre.id })
  .from(semestre)
  .where(eq(semestre.rotulo, ROTULO_SEMESTRE))
  .get();

if (existente) {
  semestreId = existente.id;
  console.log(`${ROTULO_SEMESTRE} ja estava semeado`);
} else {
  semestreId = semear2026_2(conexao).semestreId;
  console.log(`${ROTULO_SEMESTRE} semeado`);
}

const resultado = gerarAulasDoSemestre(conexao, semestreId);
console.log(
  `aulas: ${resultado.criadas} criadas, ${resultado.jaExistiam} ja existiam, ` +
    `${resultado.anterioresAoRastro} anteriores ao RASTRO`,
);

conexao.sqlite.close();
