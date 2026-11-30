/** Estatísticas da comunidade (rota /api/estatisticas do bot). Pessoas aparecem só com nome e avatar. */
export type Pessoa = { nome: string; avatar: string | null; slug?: string | null; selo?: string | null };

export type Estatisticas = {
  ok: true;
  geradoEm: string;
  diasAtivos: number;
  totais: {
    membrosComPontos: number;
    pontosEmJogo: number;
    ativos30: number;
    eventos: number;
    participacoes: number;
    pessoasEmEventos: number;
    mensagensEmEventos: number;
    palpites: number;
    palpiteiros: number;
    rodadas: number;
    quizzes: number;
    perguntas: number;
    quizzesJogados: number;
    bingos: number;
    fichasBingo: number;
    carteiras: number;
    usos: number;
    usos30: number;
    usoDesde: string | null;
  };
  temporada: { numero: number; inicio: string; fim: string } | null;
  maisAtivos: (Pessoa & { dias: number; acoes: number })[];
  topPontos: (Pessoa & { pontos: number })[];
  topEventos: (Pessoa & { eventos: number; mensagens: number })[];
  topPalpites: (Pessoa & { pontos: number; exatos: number; palpites: number })[];
  topQuiz: (Pessoa & { podios: number; participacoes: number; pontos: number })[];
  mensal: { mes: string; palpites: number; eventos: number; participacoes: number; usos: number; ativos: number }[];
  comandos: { nome: string; usos: number }[];
  ultimosDias: { dia: string; usos: number }[];
  porHora: number[];
};

function baseBot() {
  return (process.env.BOT_API_URL || process.env.NEXT_PUBLIC_BOT_API_URL || "https://palpito-api.squareweb.app").replace(/\/+$/, "");
}

/** null se o bot não respondeu (ou ainda não tem a rota). */
export async function carregarEstatisticas(): Promise<Estatisticas | null> {
  try {
    const r = await fetch(`${baseBot()}/api/estatisticas`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as Estatisticas;
    return j?.ok ? j : null;
  } catch {
    return null;
  }
}

export const numero = (n: number) => n.toLocaleString("pt-BR");

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const mesCurto = (ym: string) => MESES[Number(ym.slice(5, 7)) - 1] ?? ym;
export const dataCurta = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso.replace(" ", "T") + (iso.includes("Z") ? "" : "Z")).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    timeZone: "America/Sao_Paulo",
  }).replace(".", "");
