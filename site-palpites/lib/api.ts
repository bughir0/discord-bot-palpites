'use client';
import type { Carteira, Estado, Modo, Ranking, ContaChz } from './types';
import { textosAgora, traduzirErro } from './textos';

/**
 * Endereço do bot. Vazio = mesmo domínio (site servido pelo próprio bot em /palpites).
 * No Vercel, o build usa NEXT_PUBLIC_BOT_API_URL (ex.: https://palpito-api.squareweb.app).
 */
const BASE = (process.env.NEXT_PUBLIC_BOT_API_URL ?? '').trim().replace(/\/+$/, '');
export const API_EXTERNA = BASE !== '';

const TOKEN_KEY = 'palpito.token';
const STATE_KEY = 'palpito.oauthState';
const ABA_KEY = 'palpito.aba';

function ls(k: string, v?: string | null): string | null {
  try {
    if (v === undefined) return localStorage.getItem(k);
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* modo privado / bloqueado */
  }
  return null;
}
function ss(k: string, v?: string | null): string | null {
  try {
    if (v === undefined) return sessionStorage.getItem(k);
    if (v === null) sessionStorage.removeItem(k);
    else sessionStorage.setItem(k, v);
  } catch {
    /* ignora */
  }
  return null;
}

export function getToken(): string | null {
  const raw = ls(TOKEN_KEY);
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as { token: string; exp: number };
    if (t.exp > Date.now()) return t.token;
  } catch {
    /* inválido */
  }
  ls(TOKEN_KEY, null);
  return null;
}

export function sair() {
  ls(TOKEN_KEY, null);
}

/** Lê o token que o Discord devolve no #hash após o login. Retorna erro legível, se houver. */
export function lerTokenDoHash(): string | null {
  if (typeof window === 'undefined') return null;
  const aba = new URLSearchParams(location.search).get('aba');
  if (aba) ss(ABA_KEY, aba);
  if (!location.hash.includes('access_token=')) return null;
  const p = new URLSearchParams(location.hash.slice(1));
  const esperado = ss(STATE_KEY);
  ss(STATE_KEY, null);
  history.replaceState(null, '', location.pathname + location.search);
  if (!esperado || p.get('state') !== esperado) return textosAgora().loginCancelado;
  const exp = Date.now() + Math.max(60, Number(p.get('expires_in') || 3600) - 60) * 1000;
  ls(TOKEN_KEY, JSON.stringify({ token: p.get('access_token'), exp }));
  return null;
}

export function abaPendente(): string | null {
  const a = ss(ABA_KEY);
  ss(ABA_KEY, null);
  return a;
}

export function entrarComDiscord(clientId: string) {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const state = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  ss(STATE_KEY, state);
  const redirect = `${location.origin}/palpites`;
  location.href =
    'https://discord.com/oauth2/authorize?' +
    new URLSearchParams({ client_id: clientId, response_type: 'token', scope: 'identify', redirect_uri: redirect, state }).toString();
}

/** Erro do bot. `code` é o campo `error` da resposta (ex.: rodada_fechada); a mensagem já sai no idioma do site. */
export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(BASE + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers || {}) },
  });
  let body: { ok?: boolean; message?: string; error?: string } & Record<string, unknown> = {};
  try {
    body = await res.json();
  } catch {
    body = { ok: false, message: textosAgora().respostaInvalida };
  }
  if (!res.ok || !body.ok) {
    if (res.status === 401) sair();
    const code = typeof body.error === 'string' ? body.error : undefined;
    throw new ApiError(traduzirErro(code, body.message || textosAgora().algoErrado), res.status, code);
  }
  return body as T;
}

/** null quando o site não está rodando dentro do bot (prévia). */
export async function carregarConfig(): Promise<{ clientId: string } | null> {
  try {
    const r = await fetch(`${BASE}/api/palpites/config`);
    if (!r.ok) return null;
    const j = await r.json();
    return j?.clientId ? { clientId: String(j.clientId) } : null;
  } catch {
    return null;
  }
}

export const carregarEstado = () => api<Estado>('/api/palpites/estado');

export const enviarPalpite = (b: { modo: Modo; rodadaId: number; partidaId: number; mandante: number; visitante: number; valor?: string }) =>
  api<Estado>('/api/palpites', { method: 'POST', body: JSON.stringify(b) });

export const carregarRanking = (tipo: 'rodada' | 'geral') => api<Ranking>(`/api/palpites/ranking?tipo=${tipo}`);

export const listarCarteiras = () => api<{ carteiras: Carteira[] }>('/api/carteira');
/* Conta CHZ (o CHZ fica só no site) */
export const carregarContaChz = () => api<ContaChz>('/api/chz');
export const confirmarDepositoChz = (hash: string) =>
  api<ContaChz & { creditado: string }>('/api/chz/confirmar', { method: 'POST', body: JSON.stringify({ hash }) });
export const sacarChz = (valor: string, endereco?: string) =>
  api<ContaChz & { saque: number }>('/api/chz/sacar', { method: 'POST', body: JSON.stringify({ valor, endereco }) });
export const pedirDesafio = (address: string) =>
  api<{ message: string; address: string }>('/api/carteira/desafio', { method: 'POST', body: JSON.stringify({ address }) });
export const verificarCarteira = (address: string, signature: string) =>
  api<{ carteiras: Carteira[] }>('/api/carteira/verificar', { method: 'POST', body: JSON.stringify({ address, signature }) });
export const removerCarteira = (address: string) =>
  api<{ carteiras: Carteira[] }>('/api/carteira/remover', { method: 'POST', body: JSON.stringify({ address }) });

export function lembrarModo(m?: Modo): Modo | null {
  if (m) {
    ls('palpito.mode', m);
    return m;
  }
  const v = ls('palpito.mode');
  return v === 'chz' || v === 'pimentinhas' || v === 'gratis' ? v : null;
}

/* Notificações no celular: chave pública do bot e inscrição do aparelho. */
export async function chavePush(): Promise<string | null> {
  try {
    const r = await fetch(`${BASE}/api/push/chave`);
    const j = await r.json();
    return j?.ok ? String(j.chave) : null;
  } catch {
    return null;
  }
}
export const inscreverPush = (inscricao: PushSubscriptionJSON) =>
  api<{ ok: true }>('/api/push/inscrever', { method: 'POST', body: JSON.stringify({ inscricao }) });
export const sairPush = (endpoint: string) => api<{ ok: true }>('/api/push/sair', { method: 'POST', body: JSON.stringify({ endpoint }) });
