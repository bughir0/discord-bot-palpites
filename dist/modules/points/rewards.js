"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.creditCommunityPoints = creditCommunityPoints;
exports.rewardQuizScores = rewardQuizScores;
exports.rewardQuizFinish = rewardQuizFinish;
exports.formatQuizFinishRewardLog = formatQuizFinishRewardLog;
exports.rewardEventParticipants = rewardEventParticipants;
exports.rewardPalpitePoints = rewardPalpitePoints;
exports.estornarPremiosRodada = estornarPremiosRodada;
const config_1 = require("../../config");
const database_1 = require("../../db/database");
const logger_1 = require("../../utils/logger");
const store_1 = require("./store");
function creditCommunityPoints(userId, delta, source, reference) {
    if (!config_1.env.pointsEnabled || delta <= 0)
        return null;
    const novo = (0, store_1.addSaldo)(userId, delta, source, reference);
    logger_1.log.detail(`[points] +${delta} para ${userId} (${source}${reference ? `:${reference}` : ''}) → ${novo}`);
    return novo;
}
function rewardQuizScores(scores) {
    if (!config_1.env.pointsEnabled)
        return;
    const perPoint = config_1.env.pointsQuizPerCorrect;
    for (const [userId, quizPts] of scores) {
        if (quizPts > 0) {
            creditCommunityPoints(userId, quizPts * perPoint, 'quiz', String(quizPts));
        }
    }
}
/** Top 3 do ranking e demais participantes recebem os valores informados. */
function rewardQuizFinish(input) {
    const result = {
        top3Points: input.top3Points,
        othersPoints: input.othersPoints,
        top3: [],
        others: [],
    };
    if (!config_1.env.pointsEnabled)
        return result;
    const ranking = [...input.scores.entries()].sort((a, b) => b[1] - a[1]);
    const top3Ids = new Set(ranking.slice(0, 3).map(([userId]) => userId));
    for (const [userId, quizPts] of ranking.slice(0, 3)) {
        const saldo = creditCommunityPoints(userId, input.top3Points, 'quiz_top3', input.quizId);
        if (saldo != null) {
            result.top3.push({ userId, quizPts, saldo });
            logger_1.log.info(`[quiz] +${input.top3Points} top 3 → ${userId} (quiz ${input.quizId}, ${quizPts} acertos) → saldo ${saldo}`);
        }
    }
    for (const userId of input.participants) {
        if (top3Ids.has(userId))
            continue;
        const saldo = creditCommunityPoints(userId, input.othersPoints, 'quiz_participacao', input.quizId);
        if (saldo != null) {
            result.others.push({ userId, saldo });
            logger_1.log.info(`[quiz] +${input.othersPoints} participação → ${userId} (quiz ${input.quizId}) → saldo ${saldo}`);
        }
    }
    return result;
}
function formatQuizFinishRewardLog(quizTitle, quizId, rewards) {
    const lines = [`Quiz **${quizTitle}** (\`${quizId}\`)`, ''];
    if (rewards.top3.length > 0) {
        lines.push(`**Top 3 (+${rewards.top3Points} pts cada):**`);
        for (const [i, row] of rewards.top3.entries()) {
            const medal = ['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`;
            lines.push(`${medal} <@${row.userId}> — ${row.quizPts} acerto(s) → saldo **${row.saldo}**`);
        }
    }
    else {
        lines.push('_Nenhum premiado no top 3._');
    }
    if (rewards.others.length > 0) {
        lines.push('', `**Participação (+${rewards.othersPoints} pts cada):**`);
        lines.push(rewards.others.map((r) => `• <@${r.userId}> → saldo **${r.saldo}**`).join('\n'));
    }
    return lines.join('\n').slice(0, 4000);
}
function rewardEventParticipants(userIds, eventId) {
    if (!config_1.env.pointsEnabled || userIds.length === 0)
        return;
    const pts = config_1.env.pointsEventParticipation;
    for (const userId of userIds) {
        creditCommunityPoints(userId, pts, 'evento', eventId);
    }
}
/** Soma líquida já paga (prêmio − estornos) para este palpite. Evita pagar duas vezes o mesmo jogo. */
function jaPagoPalpite(userId, rodadaId, partidaId) {
    const row = (0, database_1.getDb)()
        .prepare(`SELECT COALESCE(SUM(delta), 0) AS total FROM points_ledger
       WHERE user_id = ? AND source IN ('palpite', 'palpite_estorno') AND reference LIKE ?`)
        .get(userId, `rodada:${rodadaId}:partida:${partidaId}:%`);
    return (row?.total ?? 0) > 0;
}
function rewardPalpitePoints(userId, tipo, rodadaId, partidaId) {
    if (!config_1.env.pointsEnabled)
        return;
    if (jaPagoPalpite(userId, rodadaId, partidaId))
        return;
    const delta = tipo === 'exato' ? config_1.env.pointsPalpiteExato : config_1.env.pointsPalpiteVencedor;
    creditCommunityPoints(userId, delta, 'palpite', `rodada:${rodadaId}:partida:${partidaId}:${tipo}`);
}
/** Desfaz os prêmios de palpite de uma rodada (usado ao reabrir com forcar). */
function estornarPremiosRodada(rodadaId) {
    const db = (0, database_1.getDb)();
    const linhas = db
        .prepare(`SELECT user_id, reference, SUM(delta) AS total FROM points_ledger
       WHERE source IN ('palpite', 'palpite_estorno') AND reference LIKE ?
       GROUP BY user_id, reference HAVING SUM(delta) > 0`)
        .all(`rodada:${rodadaId}:partida:%`);
    for (const l of linhas) {
        db.prepare(`UPDATE community_users SET saldo = saldo - ?, updated_at = datetime('now') WHERE user_id = ?`).run(l.total, l.user_id);
        db.prepare('INSERT INTO points_ledger (user_id, delta, source, reference) VALUES (?, ?, ?, ?)').run(l.user_id, -l.total, 'palpite_estorno', l.reference);
    }
    return linhas.length;
}
