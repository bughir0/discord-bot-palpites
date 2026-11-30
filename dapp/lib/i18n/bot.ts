/**
 * Textos que chegam prontos do bot em português (conquistas, recordes, agenda, fases da copa...).
 * Em inglês, o site traduz aqui. Em português, devolve como veio.
 */
import type { Idioma } from "@/lib/i18n/idioma";

/** Conquistas pelo id (o bot manda nome e descrição em português). */
const CONQUISTAS_EN: Record<string, { nome: string; descricao: string }> = {
  palpite_1: { nome: "First prediction", descricao: "Made a first prediction" },
  palpite_50: { nome: "Predictor", descricao: "50 predictions made" },
  palpite_200: { nome: "Prediction addict", descricao: "200 predictions made" },
  exato_1: { nome: "Bullseye", descricao: "Nailed an exact score" },
  exato_10: { nome: "Seer", descricao: "10 exact scores" },
  exato_25: { nome: "Oracle", descricao: "25 exact scores" },
  rodada_ouro: { nome: "Golden round", descricao: "3 exact scores in the same round" },
  evento_1: { nome: "Grand entrance", descricao: "Joined a first event" },
  evento_20: { nome: "Familiar face", descricao: "Joined 20 events" },
  evento_100: { nome: "Event legend", descricao: "Joined 100 events" },
  tagarela: { nome: "Chatterbox", descricao: "500 messages during events" },
  quiz_1: { nome: "First quiz", descricao: "Played a live quiz" },
  quiz_podio: { nome: "On the podium", descricao: "Finished top 3 in a quiz" },
  quiz_podio_5: { nome: "Community brain", descricao: "5 quiz podiums" },
  bingo_1: { nome: "Ticket in hand", descricao: "Bought a bingo ticket" },
  bingo_win: { nome: "Lucky one", descricao: "Won a bingo" },
  seq_7: { nome: "Full week", descricao: "7 days in a row taking part" },
  seq_30: { nome: "Unstoppable", descricao: "30 days in a row taking part" },
  duelo_1: { nome: "Duelist", descricao: "Won a duel" },
  duelo_5: { nome: "Duel king", descricao: "Won 5 duels" },
  relampago_5: { nome: "Quick reflexes", descricao: "Got 5 flash predictions right" },
  temporada_top3: { nome: "Season podium", descricao: "Finished a season in the top 3" },
  veterano: { nome: "Veteran", descricao: "Took part in 6 different months" },
  carteira: { nome: "Connected", descricao: "Linked a wallet" },
  liga: { nome: "Friends' pool", descricao: "Joined a private league" },
};
export function conquista<T extends { id: string; nome: string; descricao: string }>(c: T, idioma: Idioma): T {
  if (idioma !== "en") return c;
  const en = CONQUISTAS_EN[c.id];
  return en ? { ...c, ...en } : c;
}

/** Frases exatas que o bot manda. */
const EXATAS: Record<string, string> = {
  "Maior pontuação numa rodada": "Highest round score",
  "Mais placares exatos": "Most exact scores",
  "Mais presente em eventos": "Most events joined",
  "Mais pódios no quiz": "Most quiz podiums",
  "Maior prêmio no bingo": "Biggest bingo prize",
  "Rei dos duelos": "Duel king",
  "desde o início": "all time",
  "desde o primeiro": "since the first one",
  "quizzes ao vivo": "live quizzes",
  "duelos 1x1": "1v1 duels",
  "Os pontos são zerados e começa uma nova": "Points reset and a new season starts",
  Final: "Final",
  Semifinal: "Semifinals",
  "Quartas de final": "Quarterfinals",
  "Oitavas de final": "Round of 16",
  "16 avos de final": "Round of 32",
  "32 avos de final": "Round of 64",
  palpites: "predictions",
  eventos: "events",
  quiz: "quizzes",
  pimentinhas: "Pimentinhas bets",
  bingo: "bingo",
  "palpite relâmpago": "flash predictions",
  duelos: "duels",
  "sequência de dias": "daily streaks",
  "bônus": "bonuses",
  "Pré-temporada": "Preseason",
};
/** Padrões com números. */
const PADROES: [RegExp, (...m: string[]) => string][] = [
  [/^(\d+)ª rodada(.*)$/, (_, n, resto) => `Round ${n}${resto}`],
  [/^Rodada (\d+)$/, (_, n) => `Round ${n}`],
  [/^(\d+) exatos?$/, (_, n) => `${n} exact score${n === "1" ? "" : "s"}`],
  [/^(\d+) eventos?$/, (_, n) => `${n} event${n === "1" ? "" : "s"}`],
  [/^(\d+) pódios?$/, (_, n) => `${n} podium${n === "1" ? "" : "s"}`],
  [/^(\d+) vitórias?$/, (_, n) => `${n} win${n === "1" ? "" : "s"}`],
  [/^Sorteio: (.+)$/, (_, t) => `Draw: ${t}`],
  [/^Ficha a (\d+) pts$/, (_, n) => `Ticket: ${n} pts`],
  [/^Fim da temporada (\d+)$/, (_, n) => `Season ${n} ends`],
  [/^Temporada (\d+)$/, (_, n) => `Season ${n}`],
  [/^Fase de (\d+)$/, (_, n) => `Round of ${n}`],
];

/** Traduz um texto do bot para o idioma (em português, devolve igual). */
export function doBot(texto: string | null | undefined, idioma: Idioma): string {
  const s = String(texto ?? "");
  if (idioma !== "en" || !s) return s;
  if (EXATAS[s]) return EXATAS[s];
  for (const [re, fn] of PADROES) {
    const m = s.match(re);
    if (m) return fn(...m);
  }
  return s;
}
