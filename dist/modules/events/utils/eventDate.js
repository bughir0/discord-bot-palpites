"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatEventStartForTitle = formatEventStartForTitle;
exports.buildEventNameWithStartDate = buildEventNameWithStartDate;
exports.eventBaseNameForSheet = eventBaseNameForSheet;
exports.formatEventDateOnlyPtBr = formatEventDateOnlyPtBr;
/** Fuso usado para exibir início do evento no nome (PT-BR). */
const DISPLAY_TIMEZONE = "America/Sao_Paulo";
/**
 * Data/hora de início legível para compor o título do evento (ex.: lista, export, embed).
 */
function formatEventStartForTitle(date) {
    return new Intl.DateTimeFormat("pt-BR", {
        timeZone: DISPLAY_TIMEZONE,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}
const DB_NAME_MAX = 256;
/**
 * Junta o nome base à data/hora de início (momento em que o evento é criado) e respeita o limite da coluna `name`.
 */
function buildEventNameWithStartDate(baseName, startedAt) {
    const base = baseName.trim();
    const suffix = ` — ${formatEventStartForTitle(startedAt)}`;
    if (base.length + suffix.length <= DB_NAME_MAX) {
        return base + suffix;
    }
    const maxBase = DB_NAME_MAX - suffix.length;
    const cut = base.slice(0, Math.max(0, maxBase)).trimEnd();
    return `${cut}${suffix}`;
}
/** Nome base sem sufixo de data (para planilhas). */
function eventBaseNameForSheet(fullName) {
    const idx = fullName.indexOf(' — ');
    return idx >= 0 ? fullName.slice(0, idx).trim() : fullName.trim();
}
function formatEventDateOnlyPtBr(date) {
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat('pt-BR', {
        timeZone: DISPLAY_TIMEZONE,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(d);
}
