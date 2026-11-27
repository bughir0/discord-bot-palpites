import type { Estado, Modo, Partida } from './types';

/** O que impede palpitar neste jogo, neste modo (null = liberado). */
export function bloqueioDoJogo(partida: Partida, modo: Modo, estado: Estado): string | null {
  const pal = partida.palpite;
  if (!partida.aberta) return 'Encerrado';
  if (modo === 'pimentinhas' && pal && pal.aposta > 0 && pal.apostaStatus === 'pending') return `${pal.aposta} pimentinhas já colocadas`;
  if (modo === 'chz' && partida.chzBet) return `${partida.chzBet.valor} CHZ já apostados`;
  if (modo === 'chz' && !estado.chz.enabled) return 'CHZ desativado';
  if (modo === 'gratis' && placarTravado(partida)) return 'Placar travado pela aposta';
  return null;
}

/** Com Pimentinhas ou CHZ pendente, o placar vale para os três modos e não muda mais. */
export function placarTravado(partida: Partida) {
  const pal = partida.palpite;
  return Boolean(pal && ((pal.aposta > 0 && pal.apostaStatus === 'pending') || partida.chzBet));
}

export function rotuloAcao(partida: Partida, modo: Modo) {
  return modo === 'gratis' && partida.palpite ? 'Atualizar' : 'Cravar';
}

/** Próximo jogo aberto em que a pessoa ainda não palpitou (ou o próximo aberto). */
export function jogoEmDestaque(estado: Estado | null): Partida | null {
  if (!estado) return null;
  const abertos = estado.partidas
    .filter((p) => p.aberta)
    .sort((a, b) => (a.dataIso ?? '').localeCompare(b.dataIso ?? ''));
  return abertos.find((p) => !p.palpite) ?? abertos[0] ?? null;
}
