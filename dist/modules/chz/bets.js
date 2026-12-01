"use strict";
const { getDb } = require("../../db/database");
const { partidaAbertaParaPalpite } = require("../../services/pontuacao");
const store = require("./store");
const { toBigInt, toWeiString, multiplyWei, formatChzLabel } = require("./amount");
function db() {
    return getDb();
}
function getPendingBet(rodadaId, partidaId, userId) {
    return (db()
        .prepare(`SELECT * FROM chz_bets WHERE rodada_id = ? AND partida_id = ? AND user_id = ?
         AND status = 'pending'`)
        .get(rodadaId, partidaId, userId) ?? null);
}
function getBetById(id) {
    return db().prepare('SELECT * FROM chz_bets WHERE id = ?').get(id) ?? null;
}
function listUserBets(userId, limit = 10) {
    return db()
        .prepare('SELECT * FROM chz_bets WHERE user_id = ? ORDER BY id DESC LIMIT ?')
        .all(userId, limit);
}
function listPendingBets() {
    return db().prepare(`SELECT * FROM chz_bets WHERE status = 'pending' ORDER BY id ASC`).all();
}
function getBetStats() {
    const row = db()
        .prepare(`SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendentes,
        SUM(CASE WHEN status = 'won' THEN 1 ELSE 0 END) AS ganhas,
        SUM(CASE WHEN status = 'lost' THEN 1 ELSE 0 END) AS perdidas,
        SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END) AS reembolsadas
       FROM chz_bets`)
        .get();
    const bets = db().prepare('SELECT amount_wei, payout_wei, status FROM chz_bets').all();
    let apostado = 0n;
    let pago = 0n;
    let emJogo = 0n;
    for (const bet of bets) {
        // Aposta devolvida não conta como receita nem despesa: o valor voltou pro membro.
        if (bet.status === 'refunded')
            continue;
        apostado += toBigInt(bet.amount_wei);
        pago += toBigInt(bet.payout_wei);
        if (bet.status === 'pending')
            emJogo += toBigInt(bet.amount_wei);
    }
    return {
        total: row?.total ?? 0,
        pendentes: row?.pendentes ?? 0,
        ganhas: row?.ganhas ?? 0,
        perdidas: row?.perdidas ?? 0,
        reembolsadas: row?.reembolsadas ?? 0,
        apostado,
        pago,
        emJogo,
        resultadoCasa: apostado - pago - emJogo,
    };
}
/**
 * Registra o palpite e trava o valor em CHZ.
 * O débito e a criação das linhas acontecem na mesma transação: se qualquer
 * validação falhar depois do débito, o SQLite desfaz tudo.
 */
function registrarPalpiteComChz({ rodadaId, partidaId, userId, username, mandante, visitante, amountWei }) {
    const config = store.getConfig();
    if (!config.enabled) {
        throw new Error('As apostas em CHZ estão desativadas. Fale com a administração.');
    }
    const amount = toBigInt(amountWei);
    const min = toBigInt(config.bet_min_wei);
    const max = toBigInt(config.bet_max_wei);
    if (amount < min || amount > max) {
        throw new Error(`O valor da aposta precisa ficar entre **${formatChzLabel(min)}** e **${formatChzLabel(max)}**.`);
    }
    const partida = db()
        .prepare('SELECT * FROM partidas_rodada WHERE rodada_id = ? AND partida_id = ?')
        .get(rodadaId, partidaId);
    if (!partida)
        throw new Error('Partida não encontrada nesta rodada.');
    if (!partidaAbertaParaPalpite(partida.status, partida.data_realizacao_iso, partida.processada)) {
        throw new Error('As apostas para este jogo já estão encerradas.');
    }
    const pendente = getPendingBet(rodadaId, partidaId, userId);
    if (pendente) {
        throw new Error(`Você já tem **${formatChzLabel(pendente.amount_wei)}** apostados neste jogo. ` +
            'Só é possível uma aposta em CHZ por partida.');
    }
    const now = new Date().toISOString();
    const tx = db().transaction(() => {
        const existente = db()
            .prepare(`SELECT * FROM palpites WHERE rodada_id = ? AND partida_id = ? AND discord_user_id = ?`)
            .get(rodadaId, partidaId, userId);
        // Palpite com pontos já liquidando: o placar está travado, então a aposta em CHZ precisa acompanhá-lo.
        if (existente &&
            existente.aposta > 0 &&
            existente.aposta_status === 'pending' &&
            (existente.palpite_mandante !== mandante || existente.palpite_visitante !== visitante)) {
            throw new Error(`Você já tem um Palpito Pimentinhas de **${existente.aposta}** neste jogo com o placar ` +
                `**${existente.palpite_mandante}x${existente.palpite_visitante}**. ` +
                'Aposte em CHZ no mesmo placar ou escolha outro jogo.');
        }
        store.debit(userId, amount, 'aposta', `chz_bet:rodada:${rodadaId}:partida:${partidaId}`, username);
        let palpiteId;
        if (existente) {
            db()
                .prepare(`UPDATE palpites SET palpite_mandante = ?, palpite_visitante = ?,
             discord_username = ?, atualizado_em = ? WHERE id = ?`)
                .run(mandante, visitante, username, now, existente.id);
            palpiteId = existente.id;
        }
        else {
            const info = db()
                .prepare(`INSERT INTO palpites
             (rodada_id, partida_id, discord_user_id, discord_username,
              palpite_mandante, palpite_visitante, criado_em, aposta, aposta_status, aposta_payout)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'none', 0)`)
                .run(rodadaId, partidaId, userId, username, mandante, visitante, now);
            palpiteId = Number(info.lastInsertRowid);
        }
        const bet = db()
            .prepare(`INSERT INTO chz_bets (palpite_id, rodada_id, partida_id, user_id, username, amount_wei)
         VALUES (?, ?, ?, ?, ?, ?)`)
            .run(palpiteId, rodadaId, partidaId, userId, username, toWeiString(amount));
        return {
            bet: getBetById(Number(bet.lastInsertRowid)),
            palpite: db().prepare('SELECT * FROM palpites WHERE id = ?').get(palpiteId),
            editado: Boolean(existente),
        };
    });
    try {
        return tx();
    }
    catch (error) {
        if (error?.code === 'CHZ_INSUFFICIENT') {
            throw new Error(`${error.message}\nDeposite em **Conta CHZ**, no site de palpites, para adicionar saldo.`);
        }
        throw error;
    }
}
/**
 * Liquida a aposta em CHZ do palpite avaliado. Chamado pelo mesmo laço que
 * liquida as apostas em pontos, em `rodadaService.verificarResultadosRodada`.
 */
function settleChzBet(palpite, tipo) {
    const bet = getPendingBet(palpite.rodada_id, palpite.partida_id, palpite.discord_user_id);
    if (!bet)
        return null;
    const config = store.getConfig();
    const payout = tipo === 'exato'
        ? multiplyWei(bet.amount_wei, config.mult_exato)
        : tipo === 'vencedor'
            ? multiplyWei(bet.amount_wei, config.mult_vencedor)
            : 0n;
    const status = payout > 0n ? 'won' : 'lost';
    const tx = db().transaction(() => {
        const info = db()
            .prepare(`UPDATE chz_bets SET status = ?, payout_wei = ?, tipo = ?, settled_at = datetime('now')
         WHERE id = ? AND status = 'pending'`)
            .run(status, toWeiString(payout), tipo, bet.id);
        if (info.changes === 0)
            return null;
        if (payout > 0n) {
            store.credit(bet.user_id, payout, 'aposta_premio', `chz_bet:${bet.id}:${tipo}`, bet.username);
        }
        return getBetById(bet.id);
    });
    const settled = tx();
    if (!settled)
        return null;
    return { bet: settled, payout, status, tipo };
}
/** Devolve o valor de apostas pendentes (jogo cancelado, rodada reaberta, decisão do admin). */
function refundPendingChzBets({ rodadaId, partidaId, userId, reason } = {}) {
    const filtros = [`status = 'pending'`];
    const params = [];
    if (rodadaId != null) {
        filtros.push('rodada_id = ?');
        params.push(rodadaId);
    }
    if (partidaId != null) {
        filtros.push('partida_id = ?');
        params.push(partidaId);
    }
    if (userId != null) {
        filtros.push('user_id = ?');
        params.push(userId);
    }
    const bets = db()
        .prepare(`SELECT * FROM chz_bets WHERE ${filtros.join(' AND ')} ORDER BY id ASC`)
        .all(...params);
    if (bets.length === 0)
        return { bets: [], total: 0n };
    const tx = db().transaction(() => {
        let total = 0n;
        for (const bet of bets) {
            const info = db()
                .prepare(`UPDATE chz_bets SET status = 'refunded', settled_at = datetime('now')
           WHERE id = ? AND status = 'pending'`)
                .run(bet.id);
            if (info.changes === 0)
                continue;
            store.credit(bet.user_id, bet.amount_wei, 'aposta_reembolso', reason ?? `chz_bet:${bet.id}`, bet.username);
            total += toBigInt(bet.amount_wei);
        }
        return total;
    });
    return { bets, total: tx() };
}
module.exports = {
    registrarPalpiteComChz,
    settleChzBet,
    refundPendingChzBets,
    getPendingBet,
    getBetById,
    listUserBets,
    listPendingBets,
    getBetStats,
};
