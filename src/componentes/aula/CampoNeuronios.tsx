'use client';

import { useMemo, useRef, useState } from 'react';

import { MAXIMO_POR_AULA, type NeuronioResumo } from '@/lib/dados/neuronios';
import { gerarSlug } from '@/lib/regras/slug';

/**
 * Campo de neuronios — versao minima do MVP.
 *
 * Autocomplete sobre a lista inteira, ja enviada pelo servidor: com a projecao
 * de ~400 neuronios em quatro anos, filtrar no cliente custa menos que uma
 * consulta por tecla.
 *
 * Fora daqui, para a s3: viés por disciplina, contador de reencontros, fusao.
 */

function normalizar(texto: string): string {
  try {
    return gerarSlug(texto);
  } catch {
    return '';
  }
}

export function CampoNeuronios({
  catalogo,
  iniciais,
}: {
  catalogo: NeuronioResumo[];
  iniciais: string[];
}) {
  const [marcados, setMarcados] = useState<string[]>(iniciais);
  const [termo, setTermo] = useState('');
  const [emFoco, setEmFoco] = useState(0);
  const entrada = useRef<HTMLInputElement>(null);

  const cheio = marcados.length >= MAXIMO_POR_AULA;
  const jaMarcado = useMemo(() => new Set(marcados.map(normalizar)), [marcados]);

  const sugestoes = useMemo(() => {
    const alvo = normalizar(termo);
    if (alvo === '') return [];
    return catalogo
      .filter((n) => n.slug.includes(alvo) && !jaMarcado.has(n.slug))
      .slice(0, 6);
  }, [termo, catalogo, jaMarcado]);

  const podeCriar =
    termo.trim() !== '' &&
    normalizar(termo) !== '' &&
    !jaMarcado.has(normalizar(termo)) &&
    !sugestoes.some((s) => s.slug === normalizar(termo));

  const opcoes = podeCriar ? sugestoes.length + 1 : sugestoes.length;

  function marcar(nome: string) {
    if (cheio) return;
    const chave = normalizar(nome);
    if (chave === '' || jaMarcado.has(chave)) return;
    setMarcados([...marcados, nome.trim()]);
    setTermo('');
    setEmFoco(0);
  }

  function remover(nome: string) {
    setMarcados(marcados.filter((m) => m !== nome));
  }

  function aoTeclar(evento: React.KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'Backspace' && termo === '' && marcados.length > 0) {
      evento.preventDefault();
      setMarcados(marcados.slice(0, -1));
      return;
    }

    if (opcoes === 0) return;

    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      setEmFoco((i) => (i + 1) % opcoes);
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      setEmFoco((i) => (i - 1 + opcoes) % opcoes);
    } else if (evento.key === 'Enter') {
      // Enter aqui marca a sugestao; nao envia o formulario.
      evento.preventDefault();
      evento.stopPropagation();
      const sugerido = sugestoes[emFoco];
      marcar(sugerido ? sugerido.nome : termo);
    } else if (evento.key === 'Escape') {
      // Fecha a lista, nao sai da tela.
      evento.stopPropagation();
      setTermo('');
      setEmFoco(0);
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <label htmlFor="neuronio-termo" className="font-display text-sm font-medium">
          Neurônios
        </label>
        <span className="font-mono text-xs text-tinta-fraca">
          {marcados.length} / {MAXIMO_POR_AULA}
        </span>
      </div>

      <input type="hidden" name="neuronios" value={JSON.stringify(marcados)} />

      {marcados.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {marcados.map((nome) => (
            <li key={nome}>
              <button
                type="button"
                onClick={() => remover(nome)}
                className="flex h-9 items-center gap-2 rounded-sm border border-marca px-3 text-sm text-marca transition-colors hover:bg-marca hover:text-white"
                aria-label={`Remover ${nome}`}
              >
                {nome}
                <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <input
          id="neuronio-termo"
          ref={entrada}
          type="text"
          value={termo}
          disabled={cheio}
          autoComplete="off"
          onChange={(e) => {
            setTermo(e.target.value);
            setEmFoco(0);
          }}
          onKeyDown={aoTeclar}
          placeholder={cheio ? 'Três é o limite por aula' : 'Buscar ou criar…'}
          className="h-11 w-full rounded-sm border border-linha bg-superficie px-3 text-sm outline-none placeholder:text-tinta-fraca disabled:opacity-50"
        />

        {opcoes > 0 && (
          <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-sm border border-linha bg-superficie shadow-lg">
            {sugestoes.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => marcar(s.nome)}
                  className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm ${
                    i === emFoco ? 'bg-marca text-white' : ''
                  }`}
                >
                  {s.nome}
                  {s.estado === 'semente' && (
                    <span className="font-mono text-[10px] opacity-70">semente</span>
                  )}
                </button>
              </li>
            ))}
            {podeCriar && (
              <li className="border-t border-linha">
                <button
                  type="button"
                  onClick={() => marcar(termo)}
                  className={`w-full px-3 py-2.5 text-left text-sm ${
                    emFoco === sugestoes.length ? 'bg-marca text-white' : ''
                  }`}
                >
                  + criar &ldquo;{termo.trim()}&rdquo; como semente
                </button>
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
