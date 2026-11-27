"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLORS = void 0;
exports.parseEmbedColor = parseEmbedColor;
exports.medal = medal;
exports.rankBadge = rankBadge;
exports.resultadoEmoji = resultadoEmoji;
exports.formatDate = formatDate;
exports.toUnixTimestamp = toUnixTimestamp;
exports.formatDiscordTimestamp = formatDiscordTimestamp;
exports.formatDiscordTimestampFull = formatDiscordTimestampFull;
exports.formatEstadio = formatEstadio;
exports.defaultEmbedColor = defaultEmbedColor;
exports.accentEmbedColor = accentEmbedColor;
const theme_1 = require("../embeds/theme");
exports.COLORS = {
    primary: 0x5b4b8a,
    accent: 0xd4c5a0,
    error: 0xed4245,
};
function parseEmbedColor(hex) {
    const cleaned = hex.replace('#', '');
    const parsed = Number.parseInt(cleaned, 16);
    return Number.isNaN(parsed) ? exports.COLORS.primary : parsed;
}
function medal(position) {
    if (position === 1)
        return '🥇';
    if (position === 2)
        return '🥈';
    if (position === 3)
        return '🥉';
    return `\`#${String(position).padStart(2, '0')}\``;
}
function rankBadge(position) {
    return `\`#${String(position).padStart(2, '0')}\``;
}
function resultadoEmoji(tipo) {
    switch (tipo) {
        case 'exato':
            return '🎯';
        case 'vencedor':
            return '✅';
        case 'erro':
            return '❌';
    }
}
function formatDate(iso) {
    if (!iso)
        return 'Data a definir';
    const date = new Date(iso);
    return date.toLocaleString('pt-BR', {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Sao_Paulo',
    });
}
/** Unix timestamp (segundos) para uso em embeds e lógica */
function toUnixTimestamp(iso) {
    if (!iso)
        return null;
    const unix = Math.floor(new Date(iso).getTime() / 1000);
    return Number.isNaN(unix) ? null : unix;
}
function formatDiscordTimestamp(iso, style = 'F') {
    const unix = toUnixTimestamp(iso);
    if (unix === null)
        return 'Data a definir';
    return `<t:${unix}:${style}>`;
}
/** Data completa + contagem relativa (ex.: "24 de maio…" e "em 3 dias") */
function formatDiscordTimestampFull(iso) {
    const unix = toUnixTimestamp(iso);
    if (unix === null)
        return 'Data a definir';
    return `${formatDiscordTimestamp(iso, 'F')} (${formatDiscordTimestamp(iso, 'R')})`;
}
function formatEstadio(estadio) {
    if (!estadio)
        return '_Local a definir_';
    return `*${estadio}, Brazil*`;
}
function defaultEmbedColor(customHex) {
    return parseEmbedColor(customHex ?? theme_1.THEME.primary);
}
function accentEmbedColor() {
    return exports.COLORS.accent;
}
