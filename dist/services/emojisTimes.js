"use strict";
/**
 * Emojis com o escudo de cada time, para as mensagens da rodada.
 *
 * Os escudos da API Futebol vêm em SVG, e o Discord só aceita emoji em PNG/JPG/GIF.
 * Na primeira vez que um time aparece, o bot baixa o SVG, converte para PNG 128px
 * e cria um emoji do próprio aplicativo (Developer Portal → Emojis; não ocupa vaga
 * de emoji do servidor). O código do emoji fica salvo no banco (app_kv) e é reusado.
 *
 * Qualquer falha (rede, limite de emojis, SVG inválido) cai no ⚽ de sempre.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMOJI_PADRAO = void 0;
exports.garantirEmojisTimes = garantirEmojisTimes;
exports.emojiDoTime = emojiDoTime;
const database_1 = require("../db/database");
const logger_1 = require("../utils/logger");
exports.EMOJI_PADRAO = '⚽';
const PREFIXO_KV = 'emoji_time:';
const TAMANHO = 128;
const LIMITE_BYTES = 250 * 1024;
const TIMEOUT_MS = 8000;
/** nome do time → "<:t_flamengo:123>" (cache em memória, carregado do banco). */
const cache = new Map();
let carregado = false;
let falhasSeguidas = 0;
function db() {
    const conn = (0, database_1.getDb)();
    conn.exec(`CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT)`);
    return conn;
}
function chave(nome) {
    return String(nome ?? '').trim().toLowerCase();
}
function carregarDoBanco() {
    if (carregado)
        return;
    carregado = true;
    try {
        const linhas = db().prepare(`SELECT k, v FROM app_kv WHERE k LIKE ?`).all(`${PREFIXO_KV}%`);
        for (const l of linhas)
            cache.set(l.k.slice(PREFIXO_KV.length), l.v);
    }
    catch (error) {
        logger_1.log.warn('[emojis] Não deu para ler os emojis salvos:', error);
    }
}
/** Emoji do time para usar no texto; ⚽ se ainda não existir. */
function emojiDoTime(nome) {
    carregarDoBanco();
    return cache.get(chave(nome)) ?? exports.EMOJI_PADRAO;
}
/** Nome válido de emoji (2–32 caracteres, letras/números/_), estável por time. */
function nomeEmoji(nome) {
    const slug = String(nome)
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 28);
    return `t_${slug || 'time'}`;
}
async function baixar(url) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok)
            throw new Error(`HTTP ${res.status}`);
        return { tipo: String(res.headers.get('content-type') ?? ''), dados: Buffer.from(await res.arrayBuffer()) };
    }
    finally {
        clearTimeout(t);
    }
}
/** PNG quadrado-ish de até 128px a partir do escudo (SVG convertido; PNG/JPG passam direto). */
async function imagemDoEscudo(url) {
    const { tipo, dados } = await baixar(url);
    const svg = tipo.includes('svg') || /\.svg(\?|$)/i.test(url) || dados.subarray(0, 200).toString('utf8').includes('<svg');
    if (!svg) {
        if (dados.length > LIMITE_BYTES)
            throw new Error('imagem grande demais para emoji');
        return dados;
    }
    const { Resvg } = require('@resvg/resvg-js');
    const medida = new Resvg(dados);
    const lado = medida.height > medida.width ? 'height' : 'width';
    const png = new Resvg(dados, { fitTo: { mode: lado, value: TAMANHO }, background: 'rgba(0,0,0,0)' }).render().asPng();
    if (png.length > LIMITE_BYTES)
        throw new Error('PNG grande demais para emoji');
    return png;
}
function salvar(nomeTime, codigo) {
    cache.set(chave(nomeTime), codigo);
    try {
        db().prepare(`INSERT INTO app_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run(`${PREFIXO_KV}${chave(nomeTime)}`, codigo);
    }
    catch (error) {
        logger_1.log.warn('[emojis] Não deu para salvar o emoji no banco:', error);
    }
}
/**
 * Garante um emoji para cada time das partidas (mandante e visitante).
 * Nunca lança erro: se algo falhar, a mensagem sai com ⚽.
 */
async function garantirEmojisTimes(client, partidas) {
    carregarDoBanco();
    if (process.env.EMOJIS_TIMES === 'false')
        return;
    const app = client?.application;
    if (!app?.emojis)
        return;
    const times = new Map();
    for (const p of partidas ?? []) {
        if (p.time_mandante && p.escudo_mandante)
            times.set(chave(p.time_mandante), { nome: p.time_mandante, url: p.escudo_mandante });
        if (p.time_visitante && p.escudo_visitante)
            times.set(chave(p.time_visitante), { nome: p.time_visitante, url: p.escudo_visitante });
    }
    const faltando = [...times.values()].filter((t) => !cache.has(chave(t.nome)));
    if (faltando.length === 0 || falhasSeguidas >= 5)
        return;
    let existentes;
    try {
        existentes = await app.emojis.fetch();
    }
    catch (error) {
        falhasSeguidas++;
        logger_1.log.warn('[emojis] Não deu para listar os emojis do aplicativo:', error?.message ?? error);
        return;
    }
    for (const time of faltando) {
        const nome = nomeEmoji(time.nome);
        try {
            let emoji = existentes.find((e) => e.name === nome);
            if (!emoji) {
                const png = await imagemDoEscudo(time.url);
                emoji = await app.emojis.create({ attachment: png, name: nome });
                logger_1.log.info(`[emojis] Emoji criado para ${time.nome} (:${nome}:)`);
            }
            salvar(time.nome, `<:${emoji.name}:${emoji.id}>`);
            falhasSeguidas = 0;
        }
        catch (error) {
            falhasSeguidas++;
            logger_1.log.warn(`[emojis] Sem emoji para ${time.nome}:`, error?.message ?? error);
            if (falhasSeguidas >= 5)
                break;
        }
    }
}
