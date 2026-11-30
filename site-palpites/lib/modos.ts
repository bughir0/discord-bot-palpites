import type { Modo } from './types';
import { TEXTOS, type Idioma } from './textos';

type InfoModo = { nome: string; curto: string; cor: string; tinta: string; explica: string };

const CORES: Record<Modo, { cor: string; tinta: string }> = {
  chz: { cor: '#E8384A', tinta: '#FFFFFF' },
  pimentinhas: { cor: '#FF7A2F', tinta: '#1A0B02' },
  gratis: { cor: '#F2EFE6', tinta: '#05110C' },
};

/** Nome, rótulo curto, cores e explicação do modo, no idioma pedido. */
export function infoModo(m: Modo, idioma: Idioma = 'pt'): InfoModo {
  return { ...CORES[m], ...TEXTOS[idioma].modos[m] };
}

export const MODOS: Record<Modo, InfoModo> = {
  chz: infoModo('chz'),
  pimentinhas: infoModo('pimentinhas'),
  gratis: infoModo('gratis'),
};

export const ORDEM_MODOS: Modo[] = ['chz', 'pimentinhas', 'gratis'];
