"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getApiUsageToday = exports.ApiFutebolError = void 0;
exports.isApiQuotaExhausted = isApiQuotaExhausted;
exports.buscarCampeonato = buscarCampeonato;
exports.buscarRodada = buscarRodada;
exports.buscarListaRodadas = buscarListaRodadas;
exports.buscarInfoRodadaAtual = buscarInfoRodadaAtual;
exports.buscarRodadaAtual = buscarRodadaAtual;
const config_1 = require("../config");
const apiQuota_1 = require("./apiQuota");
Object.defineProperty(exports, "getApiUsageToday", { enumerable: true, get: function () { return apiQuota_1.getApiUsageToday; } });
const pontuacao_1 = require("./pontuacao");
const logger_1 = require("../utils/logger");
class ApiFutebolError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.status = status;
        this.name = 'ApiFutebolError';
    }
}
exports.ApiFutebolError = ApiFutebolError;
/** Pausa chamadas após HTTP 429 (limite ~100 req/dia no plano gratuito) */
let quotaExhaustedUntil = 0;
let quotaWarned = false;
function isApiQuotaExhausted() {
    return Date.now() < quotaExhaustedUntil || !(0, apiQuota_1.canUseApi)();
}
/** Próxima meia-noite em Brasília (quando a cota da API volta). */
function proximaViradaDoDia() {
    const agora = new Date();
    const hojeSp = agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const meiaNoite = new Date(`${hojeSp}T00:00:00-03:00`).getTime() + 24 * 60 * 60 * 1000;
    return Math.max(meiaNoite, Date.now() + 15 * 60 * 1000);
}
function markApiQuotaExhausted() {
    // Antes pausava 24h a partir do erro (um 429 às 23h50 travava até 23h50 do dia seguinte).
    quotaExhaustedUntil = proximaViradaDoDia();
    quotaWarned = false;
    if (!quotaWarned) {
        quotaWarned = true;
        const { count, limit } = (0, apiQuota_1.getApiUsageToday)();
        logger_1.log.warn(`API Futebol: limite diário (${count}/${limit} req). Verificações pausadas até amanhã.`);
    }
}
const REQUEST_TIMEOUT_MS = 20_000;
async function apiFetch(path) {
    if (isApiQuotaExhausted()) {
        const { count, limit } = (0, apiQuota_1.getApiUsageToday)();
        throw new ApiFutebolError(`API Futebol: limite diário atingido (${count}/${limit} requisições). Tente amanhã.`, 429);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        const response = await fetch(`${config_1.API_BASE_URL}${path}`, {
            headers: { Authorization: `Bearer ${config_1.env.apiFutebolKey}` },
            signal: controller.signal,
        });
        // Toda resposta conta na cota do provedor, inclusive erros.
        (0, apiQuota_1.registerApiRequest)();
        if (!response.ok) {
            const body = await response.text();
            if (response.status === 429)
                markApiQuotaExhausted();
            throw new ApiFutebolError(`API Futebol erro ${response.status}: ${body || response.statusText}`, response.status);
        }
        return (await response.json());
    }
    finally {
        clearTimeout(timeout);
    }
}
function isRodadaGruposApi(data) {
    return !Array.isArray(data.partidas);
}
/** Normaliza resposta por grupos para o formato RodadaApi usado no bot. */
function normalizarRodadaApi(data, numeroRodada) {
    if (!isRodadaGruposApi(data)) {
        return data;
    }
    const partidas = [];
    let nome = `${numeroRodada}ª Rodada`;
    let slug = `${numeroRodada}a-rodada`;
    let status = 'agendada';
    for (const blocos of Object.values(data)) {
        if (!Array.isArray(blocos))
            continue;
        for (const bloco of blocos) {
            if (bloco.rodada !== numeroRodada)
                continue;
            nome = bloco.nome ?? nome;
            slug = bloco.slug ?? slug;
            status = bloco.status ?? status;
            partidas.push(...(bloco.partidas ?? []));
        }
    }
    return { nome, slug, rodada: numeroRodada, status, partidas };
}
/** Torneios sem campeonato.rodada_atual: infere pela primeira rodada com jogos abertos. */
async function inferirRodadaAtualPorCalendario(campeonatoId) {
    const MAX_RODADAS = 8;
    let ultimaComJogos = null;
    for (let n = 1; n <= MAX_RODADAS; n++) {
        let rodada;
        try {
            rodada = await buscarRodada(campeonatoId, n);
        }
        catch (err) {
            if (err instanceof ApiFutebolError && err.status === 404)
                break;
            throw err;
        }
        if (rodada.partidas.length === 0)
            break;
        ultimaComJogos = n;
        const temJogoAberto = rodada.partidas.some((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso));
        if (temJogoAberto)
            return n;
    }
    return ultimaComJogos;
}
async function buscarCampeonato(campeonatoId) {
    return apiFetch(`/campeonatos/${campeonatoId}`);
}
/** Cache curto: verificação de resultados e atualização de jogos dividem a mesma chamada. */
const RODADA_CACHE_MS = 5 * 60 * 1000;
const rodadaCache = new Map();
/** Esquece respostas guardadas (ex.: /resultado manual quer dados frescos). */
function limparCacheRodadas() {
    rodadaCache.clear();
}
exports.limparCacheRodadas = limparCacheRodadas;
async function buscarRodada(campeonatoId, numeroRodada) {
    const chave = `${campeonatoId}:${numeroRodada}`;
    const hit = rodadaCache.get(chave);
    if (hit && hit.exp > Date.now())
        return hit.promise;
    const promise = apiFetch(`/campeonatos/${campeonatoId}/rodadas/${numeroRodada}`)
        .then((raw) => normalizarRodadaApi(raw, numeroRodada));
    rodadaCache.set(chave, { exp: Date.now() + RODADA_CACHE_MS, promise });
    promise.catch(() => rodadaCache.delete(chave));
    return promise;
}
function normalizarListaRodadas(raw) {
    const itens = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.rodadas)
            ? raw.rodadas
            : [];
    return itens
        .filter((r) => r && typeof r.rodada === 'number')
        .sort((a, b) => a.rodada - b.rodada);
}
/** Lista todas as rodadas do campeonato (status: agendada | andamento | encerrada). 1 req. */
async function buscarListaRodadas(campeonatoId) {
    const raw = await apiFetch(`/campeonatos/${campeonatoId}/rodadas`);
    return normalizarListaRodadas(raw);
}
async function buscarInfoRodadaAtual(campeonatoId) {
    const campeonato = await buscarCampeonato(campeonatoId);
    if (campeonato.rodada_atual?.rodada != null) {
        return {
            numero: campeonato.rodada_atual.rodada,
            status: campeonato.rodada_atual.status ?? null,
        };
    }
    const n = await inferirRodadaAtualPorCalendario(campeonatoId);
    return n == null ? null : { numero: n, status: null };
}
async function buscarRodadaAtual(campeonatoId) {
    const info = await buscarInfoRodadaAtual(campeonatoId);
    return info?.numero ?? null;
}
