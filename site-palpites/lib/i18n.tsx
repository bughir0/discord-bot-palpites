'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TEXTOS, aplicarLang, gravarIdioma, idiomaAtual, type Idioma, type Textos } from './textos';

export type { Idioma, Textos } from './textos';

type Ctx = { idioma: Idioma; trocarIdioma: (i: Idioma) => void; t: Textos };

const IdiomaCtx = createContext<Ctx>({ idioma: 'pt', trocarIdioma: () => {}, t: TEXTOS.pt });

/**
 * Idioma do site. O HTML estático sai em português; no navegador, lê o cookie
 * `palpito.idioma` (ou o idioma do navegador) e troca na hora, sem recarregar.
 */
export function IdiomaProvider({ children }: { children: React.ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>('pt');

  useEffect(() => {
    const i = idiomaAtual();
    aplicarLang(i);
    setIdioma(i);
  }, []);

  const trocarIdioma = useCallback((i: Idioma) => {
    gravarIdioma(i);
    setIdioma(i);
  }, []);

  const valor = useMemo(() => ({ idioma, trocarIdioma, t: TEXTOS[idioma] }), [idioma, trocarIdioma]);
  return <IdiomaCtx.Provider value={valor}>{children}</IdiomaCtx.Provider>;
}

export function useIdioma() {
  const { idioma, trocarIdioma } = useContext(IdiomaCtx);
  return { idioma, trocarIdioma };
}

export function useT() {
  return useContext(IdiomaCtx).t;
}
