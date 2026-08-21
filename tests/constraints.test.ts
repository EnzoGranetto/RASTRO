/**
 * Constraints: o banco recusa o que a documentacao diz ser impossivel.
 *
 * Escrito em SQL direto de proposito. O alvo aqui e o banco, nao o Drizzle —
 * se um CHECK se perder numa migration futura, este arquivo fica vermelho
 * mesmo que o TypeScript continue compilando.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { bancoLimpo, capturarErro, type Conexao } from './apoio';

let conexao: Conexao;

/** Semestre + disciplina + oferta minimos para pendurar o resto. */
function baseAcademica(c: Conexao): void {
  c.sqlite.exec(`
    INSERT INTO semestre (rotulo, inicio, fim) VALUES ('2026.2', '2026-08-03', '2026-12-05');
    INSERT INTO disciplina (nome, sigla) VALUES ('Matemática Discreta', 'MAD');
    INSERT INTO oferta (disciplina_id, semestre_id) VALUES (1, 1);
  `);
}

beforeEach(() => {
  conexao = bancoLimpo();
});

afterEach(() => {
  conexao.sqlite.close();
});

describe('semestre', () => {
  it('recusa fim anterior ao inicio', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO semestre (rotulo, inicio, fim)
         VALUES ('2026.9', '2026-12-05', '2026-08-03')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('recusa ativo fora de 0/1', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO semestre (rotulo, inicio, fim, ativo)
         VALUES ('2027.1', '2027-03-01', '2027-07-01', 2)`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('permite apenas um semestre ativo por vez', () => {
    conexao.sqlite.exec(
      `INSERT INTO semestre (rotulo, inicio, fim, ativo)
       VALUES ('2026.2', '2026-08-03', '2026-12-05', 1)`,
    );

    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO semestre (rotulo, inicio, fim, ativo)
         VALUES ('2027.1', '2027-03-01', '2027-07-01', 1)`,
      ),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });

  it('permite varios semestres inativos', () => {
    conexao.sqlite.exec(`
      INSERT INTO semestre (rotulo, inicio, fim, ativo) VALUES ('2026.1', '2026-03-01', '2026-07-01', 0);
      INSERT INTO semestre (rotulo, inicio, fim, ativo) VALUES ('2025.2', '2025-08-01', '2025-12-01', 0);
    `);
    const total = conexao.sqlite
      .prepare('SELECT count(*) AS n FROM semestre')
      .get() as { n: number };
    expect(total.n).toBe(2);
  });

  it('recusa rotulo duplicado', () => {
    baseAcademica(conexao);
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO semestre (rotulo, inicio, fim)
         VALUES ('2026.2', '2026-08-03', '2026-12-05')`,
      ),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });
});

describe('oferta', () => {
  beforeEach(() => baseAcademica(conexao));

  it('recusa a mesma disciplina duas vezes no mesmo semestre', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec('INSERT INTO oferta (disciplina_id, semestre_id) VALUES (1, 1)'),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });

  it('recusa situacao fora do dominio', () => {
    conexao.sqlite.exec(
      `INSERT INTO disciplina (nome, sigla) VALUES ('Redação Científica', 'REC')`,
    );
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO oferta (disciplina_id, semestre_id, situacao) VALUES (2, 1, 'desistiu')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('aceita repetir a mesma disciplina em outro semestre', () => {
    conexao.sqlite.exec(`
      INSERT INTO semestre (rotulo, inicio, fim) VALUES ('2027.1', '2027-03-01', '2027-07-01');
      INSERT INTO oferta (disciplina_id, semestre_id, situacao) VALUES (1, 2, 'cursando');
    `);
    const total = conexao.sqlite
      .prepare('SELECT count(*) AS n FROM oferta WHERE disciplina_id = 1')
      .get() as { n: number };
    expect(total.n).toBe(2);
  });
});

describe('horario', () => {
  beforeEach(() => baseAcademica(conexao));

  it('recusa dia da semana fora de 1..7', () => {
    for (const dia of [0, 8]) {
      const erro = capturarErro(() =>
        conexao.sqlite.exec(
          `INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
           VALUES (1, ${dia}, '14:00', '17:30')`,
        ),
      );
      expect(erro).toMatch(/CHECK constraint failed/i);
    }
  });

  it('recusa bloco que termina antes de comecar', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
         VALUES (1, 4, '17:30', '14:00')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('aceita dois blocos no mesmo dia com horarios diferentes', () => {
    conexao.sqlite.exec(`
      INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim) VALUES (1, 2, '14:00', '17:30');
      INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim) VALUES (1, 2, '17:30', '18:20');
    `);
    const total = conexao.sqlite
      .prepare('SELECT count(*) AS n FROM horario')
      .get() as { n: number };
    expect(total.n).toBe(2);
  });

  it('recusa dois blocos identicos no mesmo dia', () => {
    conexao.sqlite.exec(
      `INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
       VALUES (1, 2, '14:00', '17:30')`,
    );
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO horario (oferta_id, dia_semana, hora_inicio, hora_fim)
         VALUES (1, 2, '14:00', '18:20')`,
      ),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });
});

describe('aula', () => {
  beforeEach(() => baseAcademica(conexao));

  it('recusa estado desconhecido', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO aula (oferta_id, data, estado) VALUES (1, '2026-09-03', 'inventado')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('recusa duas aulas com a mesma ordem no mesmo dia', () => {
    conexao.sqlite.exec(`INSERT INTO aula (oferta_id, data) VALUES (1, '2026-09-03')`);
    const erro = capturarErro(() =>
      conexao.sqlite.exec(`INSERT INTO aula (oferta_id, data) VALUES (1, '2026-09-03')`),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });

  it('aceita duas aulas no mesmo dia com ordens diferentes', () => {
    conexao.sqlite.exec(`
      INSERT INTO aula (oferta_id, data, ordem) VALUES (1, '2026-09-03', 1);
      INSERT INTO aula (oferta_id, data, ordem) VALUES (1, '2026-09-03', 2);
    `);
    const total = conexao.sqlite
      .prepare('SELECT count(*) AS n FROM aula')
      .get() as { n: number };
    expect(total.n).toBe(2);
  });

  it('nasce prevista', () => {
    conexao.sqlite.exec(`INSERT INTO aula (oferta_id, data) VALUES (1, '2026-09-03')`);
    const linha = conexao.sqlite
      .prepare('SELECT estado, ordem FROM aula')
      .get() as { estado: string; ordem: number };
    expect(linha).toEqual({ estado: 'prevista', ordem: 1 });
  });
});

describe('neuronio', () => {
  it('nasce semente e do tipo conceito', () => {
    conexao.sqlite.exec(`INSERT INTO neuronio (nome, slug) VALUES ('Recursão', 'recursao')`);
    const linha = conexao.sqlite
      .prepare('SELECT tipo, estado FROM neuronio')
      .get() as { tipo: string; estado: string };
    expect(linha).toEqual({ tipo: 'conceito', estado: 'semente' });
  });

  it('recusa tipo fora dos tres permitidos', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO neuronio (nome, slug, tipo) VALUES ('Ponteiro', 'ponteiro', 'algoritmo')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('recusa estado fora dos quatro permitidos', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO neuronio (nome, slug, estado) VALUES ('Ponteiro', 'ponteiro', 'esquecido')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('recusa slug duplicado', () => {
    conexao.sqlite.exec(`INSERT INTO neuronio (nome, slug) VALUES ('Recursão', 'recursao')`);
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO neuronio (nome, slug) VALUES ('Recursao (outra)', 'recursao')`,
      ),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });

  it('recusa alias duplicado entre neuronios diferentes', () => {
    conexao.sqlite.exec(`
      INSERT INTO neuronio (nome, slug) VALUES ('Recursão', 'recursao');
      INSERT INTO neuronio (nome, slug) VALUES ('Indução', 'inducao');
      INSERT INTO neuronio_alias (neuronio_id, texto) VALUES (1, 'chamada recursiva');
    `);
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO neuronio_alias (neuronio_id, texto) VALUES (2, 'chamada recursiva')`,
      ),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });
});

describe('nota', () => {
  it('recusa nota resolvida sem data de resolucao', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO nota (tipo, corpo_md, status) VALUES ('duvida', 'x', 'resolvida')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('aceita nota resolvida com data', () => {
    conexao.sqlite.exec(
      `INSERT INTO nota (tipo, corpo_md, status, resolvida_em)
       VALUES ('duvida', 'x', 'resolvida', '2026-09-10')`,
    );
    const total = conexao.sqlite
      .prepare('SELECT count(*) AS n FROM nota')
      .get() as { n: number };
    expect(total.n).toBe(1);
  });

  it('recusa tipo fora do dominio', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(`INSERT INTO nota (tipo, corpo_md) VALUES ('lembrete', 'x')`),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });
});

describe('recurso', () => {
  it('recusa recurso sem url e sem caminho local', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(`INSERT INTO recurso (titulo) VALUES ('Slide sem endereço')`),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('aceita recurso com apenas um dos dois enderecos', () => {
    conexao.sqlite.exec(`
      INSERT INTO recurso (titulo, url) VALUES ('Artigo', 'https://exemplo.org/a');
      INSERT INTO recurso (titulo, caminho_local) VALUES ('Slide', 'C:/aulas/s.pdf');
    `);
    const total = conexao.sqlite
      .prepare('SELECT count(*) AS n FROM recurso')
      .get() as { n: number };
    expect(total.n).toBe(2);
  });
});

describe('vinculo', () => {
  beforeEach(() => {
    conexao.sqlite.exec(`
      INSERT INTO neuronio (nome, slug) VALUES ('Recursão', 'recursao');
      INSERT INTO neuronio (nome, slug) VALUES ('Indução', 'inducao');
    `);
  });

  it('recusa laco: a mesma entidade nas duas pontas', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
         VALUES ('neuronio', 1, 'neuronio', 1)`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('aceita vinculo entre entidades diferentes do mesmo tipo', () => {
    conexao.sqlite.exec(
      `INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
       VALUES ('neuronio', 1, 'neuronio', 2)`,
    );
    const linha = conexao.sqlite
      .prepare('SELECT rotulo, fonte FROM vinculo')
      .get() as { rotulo: string; fonte: string };
    expect(linha).toEqual({ rotulo: 'relaciona_se_com', fonte: 'manual' });
  });

  it('recusa o mesmo vinculo duas vezes com o mesmo rotulo', () => {
    conexao.sqlite.exec(
      `INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
       VALUES ('neuronio', 1, 'neuronio', 2)`,
    );
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
         VALUES ('neuronio', 1, 'neuronio', 2)`,
      ),
    );
    expect(erro).toMatch(/UNIQUE constraint failed/i);
  });

  it('aceita o mesmo par com rotulos diferentes', () => {
    conexao.sqlite.exec(`
      INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id, rotulo)
      VALUES ('neuronio', 1, 'neuronio', 2, 'relaciona_se_com');
      INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id, rotulo)
      VALUES ('neuronio', 1, 'neuronio', 2, 'pre_requisito_de');
    `);
    const total = conexao.sqlite
      .prepare('SELECT count(*) AS n FROM vinculo')
      .get() as { n: number };
    expect(total.n).toBe(2);
  });

  it('recusa tipo de entidade que nao existe no dominio', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id)
         VALUES ('professor', 1, 'neuronio', 2)`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });

  it('recusa rotulo fora dos quatro permitidos', () => {
    const erro = capturarErro(() =>
      conexao.sqlite.exec(
        `INSERT INTO vinculo (origem_tipo, origem_id, destino_tipo, destino_id, rotulo)
         VALUES ('neuronio', 1, 'neuronio', 2, 'lembra')`,
      ),
    );
    expect(erro).toMatch(/CHECK constraint failed/i);
  });
});
