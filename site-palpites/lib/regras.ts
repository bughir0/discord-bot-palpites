import type { Estado, Modo, Partida } from './types';
import { TEXTOS, type Idioma } from './textos';

/** O que impede palpitar neste jogo, neste modo (null = liberado). */
export function bloqueioDoJogo(partida: Partida, modo: Modo, estado: Estado, idioma: Idioma = 'pt'): string | null {
  const t = TEXTOS[idioma];
  const pal = partida.palpite;
  if (!partida.aberta) return t.encerrado;
  if (modo === 'pimentinhas' && pal && pal.aposta > 0 && pal.apostaStatus === 'pending') return t.pimentinhasColocadas(pal.aposta);
  if (modo === 'chz' && partida.chzBet) return t.chzApostadoJa(partida.chzBet.valor);
  if (modo === 'chz' && !estado.chz.enabled) return t.chzDesativado;
  if (modo === 'gratis' && placarTravado(partida)) return t.placarTravado;
  return null;
}

/** Com Pimentinhas ou CHZ pendente, o placar vale para os três modos e não muda mais. */
export function placarTravado(partida: Partida) {
  const pal = partida.palpite;
  return Boolean(pal && ((pal.aposta > 0 && pal.apostaStatus === 'pending') || partida.chzBet));
}

/** É atualização (Grátis com palpite salvo) ou palpite novo? */
export function ehAtualizacao(partida: Partida, modo: Modo) {
  return modo === 'gratis' && Boolean(partida.palpite);
}

export function rotuloAcao(partida: Partida, modo: Modo, idioma: Idioma = 'pt') {
  return TEXTOS[idioma].acao(ehAtualizacao(partida, modo));
}

/** Próximo jogo aberto em que a pessoa ainda não palpitou (ou o próximo aberto). */
export function jogoEmDestaque(estado: Estado | null): Partida | null {
  if (!estado) return null;
  const abertos = estado.partidas
    .filter((p) => p.aberta)
    .sort((a, b) => (a.dataIso ?? '').localeCompare(b.dataIso ?? ''));
  return abertos.find((p) => !p.palpite) ?? abertos[0] ?? null;
}
