"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SEASON_DURATION_MONTHS = void 0;
exports.addMonthsIso = addMonthsIso;
exports.getSettings = getSettings;
exports.setActive = setActive;
exports.isSeasonSystemActive = isSeasonSystemActive;
exports.getActiveSeason = getActiveSeason;
exports.listSeasons = listSeasons;
exports.getSeasonById = getSeasonById;
exports.getSeasonByNumber = getSeasonByNumber;
exports.getSeasonScores = getSeasonScores;
exports.getUserSeasonScore = getUserSeasonScore;
exports.ensureActiveSeason = ensureActiveSeason;
exports.resetSeason = resetSeason;
exports.startSeason = startSeason;
exports.maybeAutoReset = maybeAutoReset;
const database_1 = require("../../db/database");
const store_1 = require("../points/store");
const apostas_1 = require("../../services/apostas");
exports.SEASON_DURATION_MONTHS = 6;
function db() {
    return (0, database_1.getDb)();
}
function addMonthsIso(iso, months) {
    const date = new Date(iso);
    date.setMonth(date.getMonth() + months);
    return date.toISOString();
}
function getSettings() {
    db().prepare(`INSERT OR IGNORE INTO season_settings (id, active, duration_months) VALUES (1, 0, 6)`).run();
    return db().prepare('SELECT * FROM season_settings WHERE id = 1').get();
}
function setActive(active) {
    getSettings();
    db().prepare('UPDATE season_settings SET active = ? WHERE id = 1').run(active ? 1 : 0);
    return getSettings();
}
function isSeasonSystemActive() {
    return Boolean(getSettings().active);
}
function getActiveSeason() {
    return db().prepare(`SELECT * FROM point_seasons WHERE status = 'active' ORDER BY number DESC LIMIT 1`).get() ?? null;
}
function listSeasons() {
    return db().prepare(`SELECT * FROM point_seasons ORDER BY number DESC`).all();
}
function getSeasonById(id) {
    return db().prepare('SELECT * FROM point_seasons WHERE id = ?').get(id) ?? null;
}
function getSeasonByNumber(number) {
    return db().prepare('SELECT * FROM point_seasons WHERE number = ?').get(number) ?? null;
}
function getSeasonScores(seasonId, limit = 25) {
    return db()
        .prepare(`SELECT user_id, pontos FROM point_season_scores WHERE season_id = ? ORDER BY pontos DESC LIMIT ?`)
        .all(seasonId, limit);
}
function getUserSeasonScore(seasonId, userId) {
    const row = db()
        .prepare(`SELECT pontos FROM point_season_scores WHERE season_id = ? AND user_id = ?`)
        .get(seasonId, userId);
    return row?.pontos ?? 0;
}
function nextSeasonNumber() {
    const row = db().prepare(`SELECT MAX(number) as max_number FROM point_seasons`).get();
    return (row?.max_number ?? 0) + 1;
}
function insertSeason(number, startedAt, endsAt) {
    const r = db()
        .prepare(`INSERT INTO point_seasons (number, started_at, ends_at, status) VALUES (?, ?, ?, 'active')`)
        .run(number, startedAt, endsAt);
    return db().prepare('SELECT * FROM point_seasons WHERE id = ?').get(r.lastInsertRowid);
}
function snapshotScores(seasonId) {
    const rows = (0, store_1.listSaldos)();
    const upsert = db().prepare(`
    INSERT INTO point_season_scores (season_id, user_id, pontos) VALUES (?, ?, ?)
    ON CONFLICT(season_id, user_id) DO UPDATE SET pontos = excluded.pontos
  `);
    for (const row of rows) {
        upsert.run(seasonId, row.user_id, row.saldo);
    }
    return rows;
}
function ensureActiveSeason() {
    const existing = getActiveSeason();
    if (existing)
        return { season: existing, created: false };
    const now = new Date().toISOString();
    const duration = getSettings().duration_months || exports.SEASON_DURATION_MONTHS;
    const season = insertSeason(nextSeasonNumber(), now, addMonthsIso(now, duration));
    return { season, created: true };
}
/**
 * Encerra a season ativa (ou o período anterior à primeira),
 * guarda os pontos, zera a carteira e abre a próxima.
 */
function resetSeason(options = {}) {
    const duration = getSettings().duration_months || exports.SEASON_DURATION_MONTHS;
    const now = new Date().toISOString();
    (0, apostas_1.refundPendingBets)('season_reset');
    let closed = getActiveSeason();
    let previousScores;
    if (closed) {
        previousScores = snapshotScores(closed.id);
        db().prepare(`UPDATE point_seasons SET status = 'ended', reset_at = ?, reset_by = ? WHERE id = ?`)
            .run(now, options.resetBy ?? null, closed.id);
    }
    else {
        previousScores = (0, store_1.listSaldos)();
        const hasPoints = previousScores.some((s) => (s.saldo ?? 0) > 0);
        if (hasPoints) {
            const preNumber = getSeasonByNumber(0) ? nextSeasonNumber() : 0;
            closed = insertSeason(preNumber, now, now);
            snapshotScores(closed.id);
            db().prepare(`UPDATE point_seasons SET status = 'ended', reset_at = ?, reset_by = ? WHERE id = ?`)
                .run(now, options.resetBy ?? null, closed.id);
        }
    }
    const wiped = (0, store_1.resetAllSaldos)('season_reset', closed ? `season:${closed.number}` : 'season:start');
    let nextNumber = closed
        ? (closed.number === 0 ? 1 : closed.number + 1)
        : nextSeasonNumber();
    while (getSeasonByNumber(nextNumber))
        nextNumber += 1;
    const opened = insertSeason(nextNumber, now, addMonthsIso(now, duration));
    return {
        closedSeason: closed,
        newSeason: opened,
        previousScores,
        wiped,
        reason: options.reason ?? 'reset',
    };
}
/** Inicia o sistema: zera os pontos na hora e abre a season atual. */
function startSeason(options = {}) {
    return resetSeason({ ...options, reason: 'start' });
}
function maybeAutoReset() {
    if (!isSeasonSystemActive())
        return null;
    const active = getActiveSeason();
    if (!active)
        return null;
    const ends = new Date(active.ends_at).getTime();
    if (Number.isNaN(ends) || Date.now() < ends)
        return null;
    return resetSeason({ resetBy: 'auto' });
}
