/** Competições e análises vindas do bot (rotas /api/temporada/*). Pessoas só com nome, foto, link e selo. */
import type { Pessoa } from "@/lib/estatisticas";

export type LinhaDivisao = { posicao: number; pontos: number; exatos: number; palpites: number; zona: "sobe" | "cai" | null; pessoa: Pessoa };
export type Divisoes = {
  ok: true;
  mes: string;
  nomeMes: string;
  divisoes: { divisao: number; nome: string; premio: number; tabela: LinhaDivisao[] }[];
};

export type JogoCopa = {
  a: Pessoa | null;
  b: Pessoa | null;
  rodada: number | null;
  pontosA: number | null;
  pontosB: number | null;
  decidido: boolean;
  venceu: "a" | "b" | null;
  folga: boolean;
};
export type Copa = {
  ok: true;
  copa: null | {
    nome: string;
    status: "inscricoes" | "andamento" | "encerrada" | string;
    vagas: number;
    premio: number;
    inscritos: number;
    campeao: Pessoa | null;
    vice: Pessoa | null;
  };
  fases?: { nome: string; jogos: JogoCopa[] }[];
};

export type Reis = { ok: true; reis: { numero: number; pontos: number; pessoas: Pessoa[] }[] };

export type Liga = {
  ok: true;
  nome: string;
  codigo: string;
  membros: number;
  criadaEm: string;
  ranking: { posicao: number; pontos: number; palpites: number; exatos: number; pessoa: Pessoa }[];
};

/** Os números de cada lado vêm em "a" e "b" junto com a pessoa; separados aqui para tipar. */
export type LadoComparacao = { pontosPalpites: number; palpites: number; exatos: number; posicao: number | null; aproveitamento: number };

function baseBot() {
  return (process.env.BOT_API_URL || process.env.NEXT_PUBLIC_BOT_API_URL || "https://palpito-api.squareweb.app").replace(/\/+$/, "");
}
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

export const carregarDivisoes = () => buscar<Divisoes>("/api/temporada/divisoes", 120);
export const carregarCopa = () => buscar<Copa>("/api/temporada/copa", 60);
export const carregarReis = () => buscar<Reis>("/api/temporada/reis", 300);
export const carregarLiga = (codigo: string) =>
  /^[A-Za-z0-9]{6}$/.test(codigo) ? buscar<Liga>(`/api/temporada/liga/${codigo.toUpperCase()}`, 120) : Promise.resolve(null);

export type ComparacaoBruta = {
  ok: true;
  a: Pessoa & LadoComparacao;
  b: Pessoa & LadoComparacao;
  rodadas: { numero: number; a: number; b: number }[];
  totalRodadas: number;
  placar: { a: number; b: number; empates: number };
  pontosJuntos: { a: number; b: number };
  palpitesIguais: number;
  jogosEmComum: number;
  duelos: { total: number; a: number; b: number };
};
export const carregarComparacao = (a: string, b: string) =>
  /^[a-z0-9-]{1,40}$/.test(a) && /^[a-z0-9-]{1,40}$/.test(b) && a !== b
    ? buscar<ComparacaoBruta>(`/api/temporada/comparar?a=${a}&b=${b}`, 120)
    : Promise.resolve(null);
