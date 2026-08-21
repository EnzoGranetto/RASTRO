/**
 * Neuronios — versao minima do MVP (docs/fluxo-captura-ux.md).
 *
 * Cobre: buscar existente, criar semente, vincular a aula, teto de 3.
 * Fora daqui, para a s3: viés por disciplina, contadores de reencontro, fusao.
 */
import { eq, sql } from 'drizzle-orm';

import type { Conexao } from '../db';
import { neuronio, neuronioAlias, vinculo } from '../db/schema';
import { gerarSlug } from '../regras/slug';

/** Teto por aula. Disciplina de produto, nao limitacao tecnica. */
export const MAXIMO_POR_AULA = 3;

export interface NeuronioResumo {
  id: number;
  nome: string;
  slug: string;
  estado: string;
}

/**
 * Todos os neuronios, para o autocomplete filtrar no cliente.
 *
 * Em quatro anos a projecao do README e ~400 neuronios: mandar a lista inteira
 * custa menos que uma consulta por tecla digitada, e nao precisa de rota nova.
 */
export function listarNeuronios(conexao: Conexao): NeuronioResumo[] {
  return conexao.db
    .select({
      id: neuronio.id,
      nome: neuronio.nome,
      slug: neuronio.slug,
      estado: neuronio.estado,
    })
    .from(neuronio)
    .orderBy(neuronio.nome)
    .all();
}

/** Neuronios ja vinculados a uma aula. */
export function neuroniosDaAula(conexao: Conexao, aulaId: number): NeuronioResumo[] {
  return conexao.db
    .select({
      id: neuronio.id,
      nome: neuronio.nome,
      slug: neuronio.slug,
      estado: neuronio.estado,
    })
    .from(vinculo)
    .innerJoin(neuronio, eq(neuronio.id, vinculo.destinoId))
    .where(
      sql`${vinculo.origemTipo} = 'aula' AND ${vinculo.origemId} = ${aulaId}
          AND ${vinculo.destinoTipo} = 'neuronio'`,
    )
    .orderBy(neuronio.nome)
    .all();
}

type Escritor = Pick<Conexao['db'], 'select' | 'insert' | 'delete'>;

/**
 * Devolve o id do neuronio com este nome, criando-o como semente se preciso.
 *
 * A identidade e o SLUG, nao o nome: "Recursão" e "recursao" sao o mesmo
 * neuronio. Aliases tambem casam, para que um termo ja apelidado nao vire
 * duplicata.
 */
export function garantirNeuronio(tx: Escritor, nome: string): number {
  const limpo = nome.trim();
  const slug = gerarSlug(limpo);

  const existente = tx
    .select({ id: neuronio.id })
    .from(neuronio)
    .where(eq(neuronio.slug, slug))
    .get();

  if (existente) return existente.id;

  const porAlias = tx
    .select({ id: neuronioAlias.neuronioId })
    .from(neuronioAlias)
    .where(sql`lower(${neuronioAlias.texto}) = lower(${limpo})`)
    .get();

  if (porAlias) return porAlias.id;

  const criado = tx
    .insert(neuronio)
    .values({ nome: limpo, slug, estado: 'semente' })
    .returning({ id: neuronio.id })
    .get();

  return criado.id;
}

/**
 * Substitui o conjunto de neuronios de uma aula.
 *
 * Regravar o conjunto inteiro mantem a operacao idempotente: salvar duas vezes
 * a mesma aula nao acumula vinculos.
 */
export function sincronizarNeuroniosDaAula(
  tx: Escritor,
  aulaId: number,
  nomes: string[],
): number[] {
  const limitados = nomes
    .map((n) => n.trim())
    .filter((n) => n !== '')
    .slice(0, MAXIMO_POR_AULA);

  tx.delete(vinculo)
    .where(
      sql`${vinculo.origemTipo} = 'aula' AND ${vinculo.origemId} = ${aulaId}
          AND ${vinculo.destinoTipo} = 'neuronio'`,
    )
    .run();

  const ids: number[] = [];

  for (const nome of limitados) {
    const id = garantirNeuronio(tx, nome);
    if (ids.includes(id)) continue; // dois termos, mesmo neuronio

    tx.insert(vinculo)
      .values({
        origemTipo: 'aula',
        origemId: aulaId,
        destinoTipo: 'neuronio',
        destinoId: id,
        rotulo: 'relaciona_se_com',
      })
      .run();

    ids.push(id);
  }

  return ids;
}
