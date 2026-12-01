import type { Carteira, ContaChz, Estado, LinhaRanking, Ranking } from './types';
import { TEXTOS, type Idioma } from './textos';

/** Dados de exemplo para a prévia (quando o site não está rodando dentro do bot). */
export function estadoDemo(idioma: Idioma = 'pt'): Estado {
  const base = new Date();
  base.setDate(base.getDate() + 1);
  const at = (dia: number, h: number, m: number) => {
    const d = new Date(base);
    d.setDate(d.getDate() + dia);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  return {
    ok: true,
    user: { id: '0', username: 'exemplo', displayName: TEXTOS[idioma].demoNome, avatar: null },
    regras: { pontosExato: 3, pontosVencedor: 1, multExato: 3, multVencedor: 2, apostaMin: 1, apostaMax: 10000 },
    saldoPts: 120,
    chz: { enabled: true, saldo: '25.0', saldoLabel: '25.0 CHZ', min: '1', max: '100', multExato: 5, multVencedor: 2 },
    rodada: { id: 1, numero: 36 },
    partidas: [
      { partidaId: 1, mandante: 'Palmeiras', visitante: 'Flamengo', dataIso: at(0, 16, 30), estadio: 'Allianz Parque', aberta: true, palpite: { mandante: 2, visitante: 1, aposta: 0, apostaStatus: null }, chzBet: null },
      { partidaId: 2, mandante: 'Bahia', visitante: 'Coritiba', dataIso: at(0, 17, 30), estadio: 'Arena Fonte Nova', aberta: true, palpite: null, chzBet: null },
      { partidaId: 3, mandante: 'Chapecoense', visitante: 'Cruzeiro', dataIso: at(0, 21, 0), estadio: 'Arena Condá', aberta: true, palpite: { mandante: 0, visitante: 1, aposta: 15, apostaStatus: 'pending' }, chzBet: null },
      { partidaId: 4, mandante: 'Fluminense', visitante: 'Mirassol', dataIso: at(1, 18, 30), estadio: 'Maracanã', aberta: true, palpite: null, chzBet: null },
      { partidaId: 5, mandante: 'Internacional', visitante: 'Vitória', dataIso: at(2, 19, 30), estadio: 'Beira-Rio', aberta: true, palpite: { mandante: 1, visitante: 1, aposta: 0, apostaStatus: null }, chzBet: { valor: '5' } },
      { partidaId: 6, mandante: 'Botafogo', visitante: 'São Paulo', dataIso: at(2, 20, 0), estadio: 'Nilton Santos', aberta: true, palpite: null, chzBet: null },
    ],
  };
}

export const carteirasDemo = (): Carteira[] => [{ address: '0x2c7536e3605d9c16a7a3d7b1898e529396a65c23', verifiedAt: '2026-11-24' }];

/** Conta CHZ de exemplo para a prévia. */
export const contaChzDemo = (): ContaChz => ({
  ok: true,
  ativo: true,
  rede: 'Chiliz Chain',
  saldo: '184.5',
  saldoLabel: '184.5 CHZ',
  enderecoDeposito: '0x0fb0dd3da872ff02c697a90504c3a038738f4ccf',
  depositoMin: '10 CHZ',
  saqueMin: '50 CHZ',
  apostaMin: '1',
  apostaMax: '500',
  multExato: 5,
  multVencedor: 1.8,
  carteiras: ['0x2c7536e3605d9c16a7a3d7b1898e529396a65c23'],
  saquePendente: false,
  apostas: [
    { id: 3, jogo: 'Palmeiras x Flamengo', valor: '20 CHZ', premio: null, status: 'pending', quando: null },
    { id: 2, jogo: 'Bahia x Grêmio', valor: '10 CHZ', premio: '50 CHZ', status: 'won', quando: null },
    { id: 1, jogo: 'Santos x Vasco', valor: '15 CHZ', premio: null, status: 'lost', quando: null },
  ],
  depositos: [{ id: 1, valor: '200 CHZ', status: 'credited', hash: '0x8f2a61c0d4e7b3a9', quando: null }],
  saques: [{ id: 1, valor: '50 CHZ', status: 'paid', destino: '0x2c7536e3605d9c16a7a3d7b1898e529396a65c23', hash: null, nota: null, quando: null }],
});

const NOMES = ['zeca_do_verdao', 'mengao1981', 'tricolor.raiz', 'galo_doido', 'vovo_do_bahia', null, 'peixe_eterno', 'colorado_rs', 'furacao.cwb', 'fogao_nilton', 'timao_sempre', 'leao_da_ilha'];
export function rankingDemo(tipo: 'rodada' | 'geral', idioma: Idioma = 'pt'): Ranking {
  const eu = TEXTOS[idioma].demoNome;
  const k = tipo === 'geral' ? 9 : 1;
  const top: LinhaRanking[] = NOMES.map((n, i) => {
    const nome = n ?? eu;
    const exatos = Math.max(0, Math.round((12 - i) * 0.6 * k) - (i % 3));
    const vencedor = Math.round((10 - i * 0.5) * k);
    return { posicao: 0, nome, exatos, vencedor, pontos: exatos * 3 + vencedor, palpites: 10 * k, voce: n === null };
  })
    .sort((a, b) => b.pontos - a.pontos || b.exatos - a.exatos)
    .map((l, i) => ({ ...l, posicao: i + 1 }));
  return { ok: true, tipo, rodada: { id: 1, numero: 36 }, total: top.length, top: top.slice(0, 10), voce: top.find((l) => l.voce) ?? null };
}
