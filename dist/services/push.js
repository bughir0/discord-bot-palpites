"use strict";
/**
 * Notificações no celular/navegador (Web Push) para quem instalou o site do Palpito.
 * As chaves VAPID são geradas sozinhas no primeiro uso e guardadas no banco (nada para configurar).
 */
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const C = require("./comunidade");
const V = require("./visuais");
const logger_1 = require("../utils/logger");

let webpush = null;
function lib() {
    if (webpush === null) {
        try {
            webpush = require("web-push");
        }
        catch {
            webpush = false;
            logger_1.log.warn('Pacote web-push não instalado: notificações no celular desligadas.');
        }
    }
    return webpush || null;
}
let pronto = false;
function db() {
    const d = V.db();
    if (!pronto) {
        d.exec(`
      CREATE TABLE IF NOT EXISTS push_inscricoes (endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
        criado_em TEXT NOT NULL DEFAULT (datetime('now')), falhas INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS idx_push_user ON push_inscricoes (user_id);
      CREATE TABLE IF NOT EXISTS push_enviados (chave TEXT PRIMARY KEY, enviado_em TEXT NOT NULL DEFAULT (datetime('now')));
    `);
        pronto = true;
    }
    return d;
}
function chaves() {
    const w = lib();
    if (!w)
        return null;
    let k = V.opcao('vapid');
    if (!k) {
        k = JSON.stringify(w.generateVAPIDKeys());
        V.opcao('vapid', k);
    }
    const v = JSON.parse(k);
    w.setVapidDetails(config_1.env.publicSiteUrl || 'https://palpito-discord.vercel.app', v.publicKey, v.privateKey);
    return v;
}
function chavePublica() {
    return chaves()?.publicKey ?? null;
}
function inscrever(userId, sub) {
    const endpoint = String(sub?.endpoint ?? '');
    const p256dh = String(sub?.keys?.p256dh ?? '');
    const auth = String(sub?.keys?.auth ?? '');
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth || p256dh.length > 200 || auth.length > 100)
        throw new Error('Inscrição inválida.');
    db();
    const d = db();
    if (num(d.prepare(`SELECT COUNT(*) AS n FROM push_inscricoes WHERE user_id = ?`).get(userId)?.n) >= 5)
        d.prepare(`DELETE FROM push_inscricoes WHERE endpoint = (SELECT endpoint FROM push_inscricoes WHERE user_id = ? ORDER BY criado_em LIMIT 1)`).run(userId);
    d.prepare(`INSERT INTO push_inscricoes (endpoint, user_id, p256dh, auth) VALUES (?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, falhas = 0`).run(endpoint, userId, p256dh, auth);
}
function sair(userId, endpoint) {
    db().prepare(`DELETE FROM push_inscricoes WHERE user_id = ? AND (endpoint = ? OR ? = '')`).run(userId, String(endpoint ?? ''), String(endpoint ?? ''));
}
function inscrito(userId) {
    return !!db().prepare(`SELECT 1 FROM push_inscricoes WHERE user_id = ?`).get(userId);
}
const num = (v) => Number(v ?? 0) || 0;
/** Manda para todos os aparelhos da pessoa. Inscrições mortas (404/410) são apagadas. */
async function enviar(userId, dados) {
    const w = lib();
    if (!w || !chaves())
        return 0;
    let ok = 0;
    for (const s of db().prepare(`SELECT * FROM push_inscricoes WHERE user_id = ?`).all(userId)) {
        try {
            await w.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(dados), { TTL: 3600 });
            ok++;
        }
        catch (e) {
            if (e?.statusCode === 404 || e?.statusCode === 410)
                db().prepare(`DELETE FROM push_inscricoes WHERE endpoint = ?`).run(s.endpoint);
            else
                db().prepare(`UPDATE push_inscricoes SET falhas = falhas + 1 WHERE endpoint = ?`).run(s.endpoint);
        }
    }
    db().prepare(`DELETE FROM push_inscricoes WHERE falhas >= 10`).run();
    return ok;
}
/** Avisa quem tem jogo começando em até 2h sem palpite (uma vez por jogo). */
async function lembretesPush() {
    const d = db();
    const usuarios = d.prepare(`SELECT DISTINCT user_id FROM push_inscricoes`).all().map((r) => r.user_id);
    if (!usuarios.length)
        return 0;
    const jogos = d.prepare(`SELECT pr.*, r.id AS rid FROM partidas_rodada pr JOIN rodadas r ON r.id = pr.rodada_id
      WHERE r.guild_id = ? AND r.status = 'aberta' AND pr.processada = 0`).all(config_1.env.discordGuildId)
        .filter((p) => { const t = Date.parse(p.data_realizacao_iso); return t > Date.now() + 5 * 60_000 && t <= Date.now() + 2 * 3600_000; });
    let n = 0;
    for (const u of usuarios) {
        const faltando = jogos.filter((p) => !d.prepare(`SELECT 1 FROM palpites WHERE rodada_id = ? AND partida_id = ? AND discord_user_id = ?`).get(p.rid, p.partida_id, u)
            && d.prepare(`INSERT OR IGNORE INTO push_enviados (chave) VALUES (?)`).run(`lembrete:${u}:${p.rid}:${p.partida_id}`).changes);
        if (!faltando.length)
            continue;
        const nomes = faltando.slice(0, 2).map((p) => `${p.time_mandante} x ${p.time_visitante}`).join(' e ');
        const extra = faltando.length > 2 ? ` e mais ${faltando.length - 2}` : '';
        n += await enviar(u, { titulo: 'Jogo começando sem palpite seu', texto: `${nomes}${extra} começa em breve. Toque para palpitar.`, url: '/palpites' });
    }
    d.prepare(`DELETE FROM push_enviados WHERE enviado_em < datetime('now','-7 days')`).run();
    return n;
}
Object.assign(exports, { chavePublica, inscrever, sair, inscrito, enviar, lembretesPush });
