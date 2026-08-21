'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { salvarRegistro } from '@/app/aula/[id]/acoes';
import type { NeuronioResumo } from '@/lib/dados/neuronios';

import { CampoNeuronios } from './CampoNeuronios';

/**
 * Registro rapido — o fluxo que decide o projeto.
 *
 * Meta: 1 a 2 minutos, uma tela, sem scroll no desktop. Tudo aqui serve a isso:
 * foco automatico no tema, Ctrl+Enter para salvar e encadear, Esc para sair, e
 * rascunho local para que fechar a aba nunca custe o texto escrito.
 */

interface Rascunho {
  tema: string;
  corpoMd: string;
  duvida: string;
  materialUrl: string;
}

export function FormularioRegistro({
  aulaId,
  inicial,
  catalogoDeNeuronios,
  neuroniosIniciais,
}: {
  aulaId: number;
  inicial: Rascunho;
  catalogoDeNeuronios: NeuronioResumo[];
  neuroniosIniciais: string[];
}) {
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const [campos, setCampos] = useState<Rascunho>(inicial);
  const [restaurado, setRestaurado] = useState(false);

  const chave = `rastro:rascunho:${aulaId}`;

  // ADR-001 autoriza localStorage APENAS no formulario de captura.
  useEffect(() => {
    try {
      const salvo = window.localStorage.getItem(chave);
      if (!salvo) return;
      const dados = JSON.parse(salvo) as Partial<Rascunho>;
      setCampos((atual) => ({ ...atual, ...dados }));
      setRestaurado(true);
    } catch {
      // Sem rascunho local: segue com o que veio do banco.
    }
  }, [chave]);

  useEffect(() => {
    try {
      window.localStorage.setItem(chave, JSON.stringify(campos));
    } catch {
      // Armazenamento indisponivel nao pode impedir o registro.
    }
  }, [chave, campos]);

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        router.push('/semana');
        return;
      }
      if ((evento.ctrlKey || evento.metaKey) && evento.key === 'Enter') {
        evento.preventDefault();
        formulario.current
          ?.querySelector<HTMLButtonElement>('button[value="proxima"]')
          ?.click();
      }
    }
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [router]);

  const temTema = campos.tema.trim() !== '';
  const definir = (campo: keyof Rascunho) => (valor: string) =>
    setCampos((atual) => ({ ...atual, [campo]: valor }));

  const rotulo = 'mb-2 flex items-baseline justify-between font-display text-sm font-medium';
  const caixa =
    'w-full rounded-sm border border-linha bg-superficie px-3 py-2.5 text-sm outline-none placeholder:text-tinta-fraca';

  return (
    <form
      ref={formulario}
      action={salvarRegistro}
      onSubmit={() => {
        // O rascunho local so existe ate a gravacao no banco.
        try {
          window.localStorage.removeItem(chave);
        } catch {
          /* armazenamento indisponivel: nada a limpar */
        }
      }}
      className="flex flex-col gap-6"
    >
      <input type="hidden" name="aulaId" value={aulaId} />

      {restaurado && (
        <p className="rounded-sm border border-marca px-3 py-2 font-mono text-xs text-marca">
          Rascunho local restaurado. Salve para gravar no banco.
        </p>
      )}

      <div>
        <div className={rotulo}>
          <label htmlFor="tema">Tema da aula</label>
          <span className="font-mono text-xs text-tinta-fraca">obrigatório</span>
        </div>
        <input
          id="tema"
          name="tema"
          autoFocus
          required
          value={campos.tema}
          onChange={(e) => definir('tema')(e.target.value)}
          placeholder="Sobre o que foi a aula"
          className={`${caixa} h-11 py-0`}
        />
      </div>

      <div>
        <div className={rotulo}>
          <label htmlFor="corpoMd">O que eu aprendi</label>
          <span className="font-mono text-xs text-tinta-fraca">markdown</span>
        </div>
        <textarea
          id="corpoMd"
          name="corpoMd"
          rows={5}
          value={campos.corpoMd}
          onChange={(e) => definir('corpoMd')(e.target.value)}
          placeholder="Duas linhas já valem."
          className={`${caixa} resize-y font-mono leading-relaxed`}
        />
        <p className="mt-1.5 font-mono text-[11px] text-tinta-fraca">
          ↳ preencher aqui marca a aula como registrada
        </p>
      </div>

      <div>
        <div className={rotulo}>
          <label htmlFor="duvida">Dúvidas</label>
          <span className="font-mono text-xs text-tinta-fraca">opcional</span>
        </div>
        <textarea
          id="duvida"
          name="duvida"
          rows={2}
          value={campos.duvida}
          onChange={(e) => definir('duvida')(e.target.value)}
          placeholder="O que ficou sem resposta"
          className={`${caixa} resize-y`}
        />
        <p className="mt-1.5 font-mono text-[11px] text-tinta-fraca">
          ↳ vira uma dúvida ligada a esta aula
        </p>
      </div>

      <CampoNeuronios catalogo={catalogoDeNeuronios} iniciais={neuroniosIniciais} />

      <div>
        <div className={rotulo}>
          <label htmlFor="materialUrl">Material</label>
          <span className="font-mono text-xs text-tinta-fraca">link, sem upload</span>
        </div>
        <input
          id="materialUrl"
          name="materialUrl"
          type="url"
          value={campos.materialUrl}
          onChange={(e) => definir('materialUrl')(e.target.value)}
          placeholder="https://…"
          className={`${caixa} h-11 py-0`}
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-linha pt-5 sm:flex-row sm:justify-end">
        <button
          type="submit"
          name="acao"
          value="salvar"
          disabled={!temTema}
          className="h-11 rounded-sm border border-linha bg-superficie px-5 font-display text-sm font-medium transition-colors hover:border-marca disabled:opacity-40"
        >
          Salvar
        </button>
        <button
          type="submit"
          name="acao"
          value="proxima"
          disabled={!temTema}
          className="flex h-11 items-center justify-center rounded-sm bg-marca px-5 font-display text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          Salvar e ir para a próxima
          <kbd className="ml-3 font-mono text-[10px] opacity-70">Ctrl ↵</kbd>
        </button>
      </div>
    </form>
  );
}
