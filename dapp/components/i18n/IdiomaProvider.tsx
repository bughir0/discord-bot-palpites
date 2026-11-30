"use client";
import { createContext, useContext } from "react";
import type { Idioma } from "@/lib/i18n/idioma";

const Contexto = createContext<Idioma>("pt");

/** Passa o idioma da visita (decidido no servidor) para os componentes de navegador. */
export function IdiomaProvider({ idioma, children }: { idioma: Idioma; children: React.ReactNode }) {
  return <Contexto.Provider value={idioma}>{children}</Contexto.Provider>;
}

/** Idioma atual num componente de navegador. */
export function useIdioma(): Idioma {
  return useContext(Contexto);
}
