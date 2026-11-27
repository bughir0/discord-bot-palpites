"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildParticipationBuckets = buildParticipationBuckets;
exports.totalMessages = totalMessages;
/**
 * Agrupa participantes nas três categorias solicitadas.
 */
function buildParticipationBuckets(rows) {
    const buttonOnly = [];
    const messageOnly = [];
    const both = [];
    for (const p of rows) {
        const hasButton = p.clicked_button_at != null;
        const hasMessages = p.message_count > 0;
        if (hasButton && hasMessages)
            both.push(p.user_id);
        else if (hasButton)
            buttonOnly.push(p.user_id);
        else if (hasMessages)
            messageOnly.push(p.user_id);
    }
    return { buttonOnly, messageOnly, both };
}
function totalMessages(rows) {
    let t = 0n;
    for (const p of rows)
        t += BigInt(p.message_count);
    return t;
}
