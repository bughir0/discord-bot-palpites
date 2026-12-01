export type Modo = 'chz' | 'pimentinhas' | 'gratis';

export interface Usuario {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
}

export interface Palpite {
  mandante: number;
  visitante: number;
  aposta: number;
  apostaStatus: string | null;
  pontos?: number | null;
}

export interface Partida {
  partidaId: number;
  mandante: string;
  visitante: string;
  escudoMandante?: string | null;
  escudoVisitante?: string | null;
  dataIso: string | null;
  estadio?: string | null;
  aberta: boolean;
  palpite: Palpite | null;
  chzBet: { valor: string; label?: string } | null;
}

export interface Estado {
  ok: true;
  user: Usuario;
  regras: { pontosExato: number; pontosVencedor: number; multExato: number; multVencedor: number; apostaMin: number; apostaMax: number };
  saldoPts: number;
  chz: { enabled: boolean; saldo: string; saldoLabel: string; min: string; max: string; multExato: number; multVencedor: number };
  rodada: { id: number; numero: number } | null;
  partidas: Partida[];
}

export interface Carteira {
  address: string;
  verifiedAt: string | null;
  createdAt?: string;
}

export interface LinhaRanking {
  posicao: number;
  nome: string;
  pontos: number;
  exatos: number;
  vencedor: number;
  palpites: number;
  voce: boolean;
}

export interface Ranking {
  ok: true;
  tipo: 'rodada' | 'geral';
  rodada: { id: number; numero: number } | null;
  total: number;
  top: LinhaRanking[];
  voce: LinhaRanking | null;
}

/** Conta CHZ no site (o CHZ fica só no site). */
export type ContaChz = {
  ok: true;
  ativo: boolean;
  rede: string;
  saldo: string;
  saldoLabel: string;
  enderecoDeposito: string | null;
  depositoMin: string;
  saqueMin: string;
  apostaMin: string;
  apostaMax: string;
  multExato: number;
  multVencedor: number;
  carteiras: string[];
  saquePendente: boolean;
  apostas: { id: number; jogo: string; valor: string; premio: string | null; status: string; quando: string | null }[];
  depositos: { id: number; valor: string; status: string; hash: string; quando: string | null }[];
  saques: { id: number; valor: string; status: string; destino: string; hash: string | null; nota: string | null; quando: string | null }[];
};
