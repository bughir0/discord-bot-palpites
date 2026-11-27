"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSheetReportRow = buildSheetReportRow;
exports.sheetReportRowToValues = sheetReportRowToValues;
exports.formatSheetReportRowCopyPaste = formatSheetReportRowCopyPaste;
const eventDate_1 = require("./eventDate");
function buildSheetReportRow(event, stats, hostLabel) {
    return {
        dia: (0, eventDate_1.formatEventDateOnlyPtBr)(event.started_at),
        dinamica: (0, eventDate_1.eventBaseNameForSheet)(event.name),
        participantesUnicos: String(stats.snapshot.unique_participants),
        totalMensagens: String(stats.snapshot.total_messages),
        host: hostLabel,
    };
}
function sheetReportRowToValues(row) {
    return [row.dia, row.dinamica, row.participantesUnicos, row.totalMensagens, row.host];
}
function formatSheetReportRowCopyPaste(row) {
    return sheetReportRowToValues(row).join("\t");
}
