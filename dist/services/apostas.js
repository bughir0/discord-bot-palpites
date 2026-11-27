"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.payoutForTipo = payoutForTipo;
exports.listPendingBets = listPendingBets;
exports.refundPendingBets = refundPendingBets;
exports.settlePalpiteAposta = settlePalpiteAposta;
exports.refundPendingBetsPartida = refundPendingBetsPartida;
exports.reverterApostasLiquidadasRodada = reverterApostasLiquidadasRodada;
exports.registrarPalpiteComAposta = registrarPalpiteComAposta;
const config_1 = require("../config");
const database_1 = require("../db/database");
const configService_1 = require("./configService");
const pontuacao_1 = require("./pontuacao");
const store_1 = require("../modules/points/store");
function db() {
    return (0, database_1.getDb)();
}
function payoutForTipo(aposta, tipo, multipliers) {
    if (aposta <= 0 || tipo === 'erro')
        return 0;
    const mult = tipo === 'exato' ? multipliers.exato : multipliers.vencedor;
    return aposta * Math.max(1, mult);
}
function listPendingBets() {
    return db()
        .prepare(`SELECT * FROM palpites WHERE aposta > 0 AND aposta_status = 'pending'`)
        .all();
}
function refundPendingBets(reference) {
    const pending = listPendingBets();
    const tx = db().transaction(() => {
        const update = db().prepare(`UPDATE palpites SET aposta_status = 'refunded' WHERE id = ? AND aposta_status = 'pending'`);
        for (const palpite of pending) {
            (0, store_1.addSaldo)(palpite.discord_user_id, palpite.aposta, 'aposta_reembolso', reference ?? `palpite:${palpite.id}`);
            update.run(palpite.id);
        }
        return pending;
    });
    return tx();
}
function settlePalpiteAposta(palpite, tipo, guildId) {
    if (!palpite.aposta || palpite.aposta <= 0)
        return null;
    const config = configService_1.configService.getOrCreate(guildId);
    const multipliers = configService_1.configService.getApostaMultipliers(config);
    const payout = payoutForTipo(palpite.aposta, tipo, multipliers);
    const status = payout > 0 ? 'won' : 'lost';
    // Atualização condicional + crédito na mesma transação: nunca paga duas vezes,
    // mesmo com um objeto `palpite` desatualizado ou duas verificações simultâneas.
    return db().transaction(() => {
        const info = db()
            .prepare(`UPDATE palpites SET aposta_status = ?, aposta_payout = ? WHERE id = ? AND aposta_status = 'pending'`)
            .run(status, payout, palpite.id);
        if (info.changes === 0)
            return null;
        if (payout > 0) {
            (0, store_1.addSaldo)(palpite.discord_user_id, payout, 'aposta_premio', `palpite:${palpite.id}:${tipo}`);
        }
        return { payout, status, tipo, aposta: palpite.aposta };
    })();
}
/** Devolve as Pimentinhas pendentes de um jogo (adiado, cancelado ou anulado pela equipe). */
function refundPendingBetsPartida(rodadaId, partidaId, reference) {
    return db().transaction(() => {
        const pendentes = db()
            .prepare(`SELECT * FROM palpites WHERE rodada_id = ? AND partida_id = ? AND aposta > 0 AND aposta_status = 'pending'`)
            .all(rodadaId, partidaId);
        let total = 0;
        for (const p of pendentes) {
            const info = db()
                .prepare(`UPDATE palpites SET aposta_status = 'refunded' WHERE id = ? AND aposta_status = 'pending'`)
                .run(p.id);
            if (info.changes === 0)
                continue;
            (0, store_1.addSaldo)(p.discord_user_id, p.aposta, 'aposta_reembolso', reference ?? `palpite:${p.id}`);
            total += p.aposta;
        }
        return { quantidade: pendentes.length, total };
    })();
}
/**
 * Volta as Pimentinhas já liquidadas de uma rodada para "pendente" (reabrir com forcar).
 * Quem ganhou devolve o prêmio; a aposta continua presa até a nova liquidação.
 */
function reverterApostasLiquidadasRodada(rodadaId) {
    const liquidadas = db()
        .prepare(`SELECT * FROM palpites WHERE rodada_id = ? AND aposta > 0 AND aposta_status IN ('won', 'lost')`)
        .all(rodadaId);
    for (const p of liquidadas) {
        if (p.aposta_status === 'won' && p.aposta_payout > 0) {
            db().prepare(`UPDATE community_users SET saldo = saldo - ?, updated_at = datetime('now') WHERE user_id = ?`).run(p.aposta_payout, p.discord_user_id);
            db().prepare('INSERT INTO points_ledger (user_id, delta, source, reference) VALUES (?, ?, ?, ?)').run(p.discord_user_id, -p.aposta_payout, 'aposta_estorno', `palpite:${p.id}:reabertura`);
        }
        db().prepare(`UPDATE palpites SET aposta_status = 'pending', aposta_payout = 0 WHERE id = ?`).run(p.id);
    }
    return liquidadas.length;
}
function validarApostaValor(aposta) {
    const min = config_1.env.apostaMin;
    const max = config_1.env.apostaMax;
    if (!Number.isInteger(aposta) || aposta < min || aposta > max) {
        throw new Error(`Valor inválido. Use um valor entre **${min}** e **${max}** pontos.`);
    }
}
function registrarPalpiteComAposta(rodadaId, partidaId, userId, username, mandante, visitante, aposta) {
    validarApostaValor(aposta);
    const partida = db()
        .prepare('SELECT * FROM partidas_rodada WHERE rodada_id = ? AND partida_id = ?')
        .get(rodadaId, partidaId);
    if (!partida)
        throw new Error('Partida não encontrada nesta rodada.');
    if (!(0, pontuacao_1.partidaAbertaParaPalpite)(partida.status, partida.data_realizacao_iso, partida.processada)) {
        throw new Error('Palpites encerrados para este jogo.');
    }
    const now = new Date().toISOString();
    const tx = db().transaction(() => {
        const existente = db()
            .prepare(`SELECT * FROM palpites WHERE rodada_id = ? AND partida_id = ? AND discord_user_id = ?`)
            .get(rodadaId, partidaId, userId);
        if (existente && existente.aposta > 0 && existente.aposta_status === 'pending') {
            throw new Error(`Você já colocou **${existente.aposta}** pimentinhas neste jogo. Só dá para fazer um Palpito Pimentinhas por jogo.`);
        }
        const chzPendente = db()
            .prepare(`SELECT 1 FROM chz_bets WHERE rodada_id = ? AND partida_id = ? AND user_id = ? AND status = 'pending'`)
            .get(rodadaId, partidaId, userId);
        if (chzPendente && existente &&
            (existente.palpite_mandante !== mandante || existente.palpite_visitante !== visitante)) {
            throw new Error(`Você tem um Palpito CHZ/Fan Token neste jogo com o placar **${existente.palpite_mandante}x${existente.palpite_visitante}**. ` +
                'O placar fica travado enquanto houver aposta paga: use o mesmo placar.');
        }
        const saldo = (0, store_1.getSaldo)(userId);
        if (saldo < aposta) {
            throw Object.assign(new Error(`Saldo insuficiente. Você tem **${saldo}** pts na carteira.`), { code: 'INSUFFICIENT_FUNDS', saldoAtual: saldo });
        }
        db().prepare('INSERT OR IGNORE INTO community_users (user_id, saldo) VALUES (?, 0)').run(userId);
        db()
            .prepare(`UPDATE community_users SET saldo = saldo - ?, updated_at = datetime('now') WHERE user_id = ?`)
            .run(aposta, userId);
        db()
            .prepare('INSERT INTO points_ledger (user_id, delta, source, reference) VALUES (?, ?, ?, ?)')
            .run(userId, -aposta, 'aposta_palpite', `rodada:${rodadaId}:partida:${partidaId}`);
        if (existente) {
            db().prepare(`
          UPDATE palpites SET
            palpite_mandante = ?, palpite_visitante = ?,
            discord_username = ?, atualizado_em = ?,
            aposta = ?, aposta_status = 'pending', aposta_payout = 0
          WHERE id = ?
        `).run(mandante, visitante, username, now, aposta, existente.id);
            return db().prepare('SELECT * FROM palpites WHERE id = ?').get(existente.id);
        }
        const result = db().prepare(`
          INSERT INTO palpites (
            rodada_id, partida_id, discord_user_id, discord_username,
            palpite_mandante, palpite_visitante, criado_em,
            aposta, aposta_status, aposta_payout
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0)
        `).run(rodadaId, partidaId, userId, username, mandante, visitante, now, aposta);
        return db().prepare('SELECT * FROM palpites WHERE id = ?').get(result.lastInsertRowid);
    });
    try {
        return tx();
    }
    catch (error) {
        if (error && error.code === 'INSUFFICIENT_FUNDS') {
            throw new Error(`Saldo insuficiente. Você tem **${error.saldoAtual ?? 0}** pts na carteira.`);
        }
        throw error;
    }
}
