"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PARTICIPATE_LEAVE_CANCEL_ID = exports.PARTICIPATE_CANCEL_ID = exports.BUTTON_PARTICIPATE_PREFIX = exports.BUTTON_VIEW_PARTICIPANTS_PREFIX = exports.BUTTON_ADD_POINTS_PREFIX = exports.MODAL_ADD_POINTS_PREFIX = exports.ADD_POINTS_QTY_INPUT = exports.ADD_POINTS_BUTTON_TTL_MS = void 0;
exports.buildParticipatePromptId = buildParticipatePromptId;
exports.buildParticipateConfirmId = buildParticipateConfirmId;
exports.buildLeavePromptId = buildLeavePromptId;
exports.buildLeaveConfirmId = buildLeaveConfirmId;
exports.parseParticipateCustomId = parseParticipateCustomId;
exports.buildViewParticipantsId = buildViewParticipantsId;
exports.parseViewParticipantsCustomId = parseViewParticipantsCustomId;
exports.buildAddPointsId = buildAddPointsId;
exports.parseAddPointsCustomId = parseAddPointsCustomId;
exports.buildAddPointsModalId = buildAddPointsModalId;
exports.parseAddPointsModalCustomId = parseAddPointsModalCustomId;
exports.isAddPointsExpired = isAddPointsExpired;
/** Prefixo base dos botões de participação (Discord limita 100 caracteres no customId). */
exports.BUTTON_PARTICIPATE_PREFIX = "evt:participate:";
/** Prefixo do botão para ver todos os participantes nas estatísticas. */
exports.BUTTON_VIEW_PARTICIPANTS_PREFIX = "evt:view-participants:";
/** Prefixo do botão para adicionar pontos aos participantes. */
exports.BUTTON_ADD_POINTS_PREFIX = "evt:add-points:";
/** Prefixo do modal de quantidade de pontos. */
exports.MODAL_ADD_POINTS_PREFIX = "evt:add-points-modal:";
/** Campo do modal com a quantidade. */
exports.ADD_POINTS_QTY_INPUT = "quantidade";
/** Janela do botão "Adicionar pontos" após finalizar (1 hora). */
exports.ADD_POINTS_BUTTON_TTL_MS = 60 * 60 * 1000;
/** Botão do anúncio: abre confirmação. */
function buildParticipatePromptId(eventId) {
    return `${exports.BUTTON_PARTICIPATE_PREFIX}prompt:${eventId}`;
}
/** Confirma participação (mensagem ephemeral). */
function buildParticipateConfirmId(eventId) {
    return `${exports.BUTTON_PARTICIPATE_PREFIX}confirm:${eventId}`;
}
exports.PARTICIPATE_CANCEL_ID = `${exports.BUTTON_PARTICIPATE_PREFIX}cancel`;
/** Botão do anúncio: abre confirmação para sair da dinâmica. */
function buildLeavePromptId(eventId) {
    return `${exports.BUTTON_PARTICIPATE_PREFIX}leave:prompt:${eventId}`;
}
/** Confirma saída (ephemeral). */
function buildLeaveConfirmId(eventId) {
    return `${exports.BUTTON_PARTICIPATE_PREFIX}leave:confirm:${eventId}`;
}
exports.PARTICIPATE_LEAVE_CANCEL_ID = `${exports.BUTTON_PARTICIPATE_PREFIX}leave:cancel`;
/** Botão para listar todos os participantes como <@ID> por categoria. */
function buildViewParticipantsId(eventId) {
    return `${exports.BUTTON_VIEW_PARTICIPANTS_PREFIX}${eventId}`;
}
function parseViewParticipantsCustomId(customId) {
    if (!customId.startsWith(exports.BUTTON_VIEW_PARTICIPANTS_PREFIX))
        return null;
    const id = customId.slice(exports.BUTTON_VIEW_PARTICIPANTS_PREFIX.length);
    return /^\d+$/.test(id) ? { eventId: id } : null;
}
/** Botão para adicionar pontos. `expiresAtSec` = unix; omitir = sem expiração (ex.: /evento detalhes). */
function buildAddPointsId(eventId, expiresAtSec) {
    if (expiresAtSec != null)
        return `${exports.BUTTON_ADD_POINTS_PREFIX}${eventId}:${expiresAtSec}`;
    return `${exports.BUTTON_ADD_POINTS_PREFIX}${eventId}`;
}
function parseAddPointsCustomId(customId) {
    if (!customId.startsWith(exports.BUTTON_ADD_POINTS_PREFIX))
        return null;
    // Evita colidir com o modal `evt:add-points-modal:...`
    if (customId.startsWith(exports.MODAL_ADD_POINTS_PREFIX))
        return null;
    const rest = customId.slice(exports.BUTTON_ADD_POINTS_PREFIX.length);
    const m = /^(\d+)(?::(\d+))?$/.exec(rest);
    if (!m)
        return null;
    return {
        eventId: m[1],
        expiresAtSec: m[2] != null ? Number(m[2]) : null,
    };
}
function buildAddPointsModalId(eventId, expiresAtSec) {
    if (expiresAtSec != null)
        return `${exports.MODAL_ADD_POINTS_PREFIX}${eventId}:${expiresAtSec}`;
    return `${exports.MODAL_ADD_POINTS_PREFIX}${eventId}`;
}
function parseAddPointsModalCustomId(customId) {
    if (!customId.startsWith(exports.MODAL_ADD_POINTS_PREFIX))
        return null;
    const rest = customId.slice(exports.MODAL_ADD_POINTS_PREFIX.length);
    const m = /^(\d+)(?::(\d+))?$/.exec(rest);
    if (!m)
        return null;
    return {
        eventId: m[1],
        expiresAtSec: m[2] != null ? Number(m[2]) : null,
    };
}
function isAddPointsExpired(expiresAtSec) {
    if (expiresAtSec == null || !Number.isFinite(expiresAtSec))
        return false;
    return Math.floor(Date.now() / 1000) > expiresAtSec;
}
/**
 * Interpreta customId dos botões de participação / saída.
 * Legacy `evt:participate:<id>` (só dígitos) é tratado como prompt de confirmação.
 */
function parseParticipateCustomId(customId) {
    if (!customId.startsWith(exports.BUTTON_PARTICIPATE_PREFIX))
        return null;
    const rest = customId.slice(exports.BUTTON_PARTICIPATE_PREFIX.length);
    if (rest === "cancel")
        return { kind: "cancel" };
    if (rest === "leave:cancel")
        return { kind: "leaveCancel" };
    if (rest.startsWith("leave:prompt:")) {
        const id = rest.slice("leave:prompt:".length);
        return /^\d+$/.test(id) ? { kind: "leavePrompt", eventId: id } : null;
    }
    if (rest.startsWith("leave:confirm:")) {
        const id = rest.slice("leave:confirm:".length);
        return /^\d+$/.test(id) ? { kind: "leaveConfirm", eventId: id } : null;
    }
    if (rest.startsWith("prompt:")) {
        const id = rest.slice("prompt:".length);
        return /^\d+$/.test(id) ? { kind: "prompt", eventId: id } : null;
    }
    if (rest.startsWith("confirm:")) {
        const id = rest.slice("confirm:".length);
        return /^\d+$/.test(id) ? { kind: "confirm", eventId: id } : null;
    }
    if (/^\d+$/.test(rest))
        return { kind: "legacy", eventId: rest };
    return null;
}
