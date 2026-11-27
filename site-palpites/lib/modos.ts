import type { Modo } from './types';

export const MODOS: Record<Modo, { nome: string; curto: string; cor: string; tinta: string; explica: string }> = {
  chz: {
    nome: 'Palpito CHZ/Fan Token',
    curto: 'CHZ',
    cor: '#E8384A',
    tinta: '#FFFFFF',
    explica: 'Aposta CHZ do seu saldo. Cravou o placar, multiplica.',
  },
  pimentinhas: {
    nome: 'Palpito Pimentinhas',
    curto: 'Pimentinhas',
    cor: '#FF7A2F',
    tinta: '#1A0B02',
    explica: 'Bota pimentinhas no jogo. Acertou, voltam multiplicadas; errou, ficam pelo caminho.',
  },
  gratis: {
    nome: 'Palpito Grátis',
    curto: 'Grátis',
    cor: '#F2EFE6',
    tinta: '#05110C',
    explica: 'De graça, valendo pontos no ranking da rodada e da temporada.',
  },
};

export const ORDEM_MODOS: Modo[] = ['chz', 'pimentinhas', 'gratis'];
