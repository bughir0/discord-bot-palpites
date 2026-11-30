/** Dados públicos da comunidade vindos do bot (rotas /api/comunidade/*). Pessoas só com nome e avatar. */
import type { Pessoa } from "@/lib/estatisticas";

export type Time = { nome: string; sigla: string | null; escudo: string | null };

export type Jogo = {
  partidaId: number;
  mandante: Time;
  visitante: Time;
  inicio: string | null;
  estadio: string | null;
  status: string;
  terminou: boolean;
  placar: [number, number] | null;
  palpites: number;
  mandantePct: number;
  empatePct: number;
  visitantePct: number;
  placarComum: { placar: [number, number]; vezes: number } | null;
  acertaramVencedor: number | null;
  exatos: number | null;
};

export type RodadaAoVivo = {
  ok: true;
  geradoEm: string;
  rodada: null | {
    numero: number;
    status: "aberta" | "fechada" | "finalizada" | string;
    participantes: number;
    jogos: Jogo[];
    lideres: (Pessoa & { pontos: number })[];
  };
};

export type Hall = {
  ok: true;
  geradoEm: string;
  temporadas: { numero: number; fim: string; top: (Pessoa & { pontos: number })[] }[];
  recordes: (Pessoa & { titulo: string; valor: string; detalhe: string })[];
};

export type ItemAgenda = {
  tipo: "jogo" | "bingo" | "temporada";
  titulo: string;
  detalhe: string;
  inicio: string;
  duracaoMin: number;
  escudos?: (string | null)[];
};
export type Agenda = { ok: true; geradoEm: string; itens: ItemAgenda[] };

export type Conquista = {
  id: string;
  emoji: string;
  nome: string;
  descricao: string;
  obtida: boolean;
  progresso: number;
  alvo: number;
  obtidaEm: string | null;
};

export type Membro = {
  ok: true;
  geradoEm: string;
  slug: string;
  pessoa: Pessoa;
  metricas: {
    palpites: number;
    pontosPalpites: number;
    acertos: number;
    exatos: number;
    rodadas: number;
    melhorRodada: { numero: number; pontos: number; exatos: number } | null;
    eventos: number;
    mensagensEventos: number;
    quizzes: number;
    podiosQuiz: number;
    fichasBingo: number;
    bingosGanhos: number;
    relampagos: number;
    duelosJogados: number;
    duelosVencidos: number;
    saldo: number;
    posicao: number | null;
    temporadas: { numero: number; pontos: number; posicao: number }[];
    sequencia: number;
    melhorSequencia: number;
    diasAtivos: number;
    ativoHoje: boolean;
    desde: string | null;
  };
  conquistas: Conquista[];
  historico: { numero: number; pontos: number; jogou: boolean }[];
  retrospectiva: null | {
    temporada: number;
    inicio: string;
    fim: string;
    palpites: number;
    pontosPalpites: number;
    exatos: number;
    eventos: number;
    pontosGanhos: number;
    principalFonte: string | null;
    melhorRodada: { numero: number; pontos: number } | null;
  };
  visuais?: { titulo: string | null; moldura: { nome: string; cor: string } | null; selo: string | null; rei: boolean; vezesRei: number };
  numerosPorTime?: {
    total: number;
    times: { time: string; jogos: number; acertos: number; exatos: number; pontos: number; aproveitamento: number }[];
    melhor: { time: string; aproveitamento: number; jogos: number } | null;
    pior: { time: string; aproveitamento: number; jogos: number } | null;
  };
  retrospectivaCompleta?: {
    temporada: number | null;
    vazio?: boolean;
    palpites?: number;
    rodadas?: number;
    pontos?: number;
    exatos?: number;
    aproveitamento?: number;
    melhorRodada?: { numero: number; pontos: number } | null;
    placarFavorito?: { placar: string; vezes: number } | null;
    timeMaisPalpitado?: { time: string; vezes: number } | null;
    zebra?: { jogo: string; pct: number; rodada: number } | null;
    mediaPorPalpite?: number;
    mediaComunidade?: number;
    conquistas?: number;
    vezesRei?: number;
    duelos?: { jogados: number; vencidos: number };
    posicao?: number | null;
  };
  album?: { total: number; tenho: number; timesCompletos: number; times: number };
  divisao?: { nome: string; posicao: number | null } | null;
};

function baseBot() {
  return (process.env.BOT_API_URL || process.env.NEXT_PUBLIC_BOT_API_URL || "https://palpito-api.squareweb.app").replace(/\/+$/, "");
}

/** null quando o bot não respondeu, não tem a rota ou o recurso não existe. */
async function buscar<T extends { ok: true }>(caminho: string, revalidate: number): Promise<T | null> {
  try {
    const r = await fetch(`${baseBot()}${caminho}`, { next: { revalidate }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const j = (await r.json()) as T;
    return j?.ok ? j : null;
  } catch {
    return null;
  }
}

export const carregarRodada = () => buscar<RodadaAoVivo>("/api/comunidade/rodada", 30);
export const carregarHall = () => buscar<Hall>("/api/comunidade/hall", 600);
export const carregarAgenda = () => buscar<Agenda>("/api/comunidade/agenda", 120);
export const carregarMembro = (slug: string) =>
  /^[a-z0-9-]{1,40}$/.test(slug) ? buscar<Membro>(`/api/comunidade/membro/${slug}`, 120) : Promise.resolve(null);

const TZ = "America/Sao_Paulo";
export const horaBR = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const diaBR = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
export const chaveDiaBR = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
export const nomeTemporada = (n: number) => (n === 0 ? "Pré-temporada" : `Temporada ${n}`);
