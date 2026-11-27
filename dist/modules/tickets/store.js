"use strict";
const { getDb } = require("../../db/database");
const SETTINGS_FIELDS = [
    'panel_channel_id',
    'panel_message_id',
    'open_category_id',
    'closed_category_id',
    'log_channel_id',
    'transcript_channel_id',
    'staff_role_ids',
    'panel_title',
    'panel_description',
    'panel_color',
    'panel_image',
    'panel_footer',
    'welcome_message',
    'ticket_limit',
    'claim_enabled',
    'close_confirm',
    'dm_transcript',
    'auto_close_hours',
    'auto_close_warn_hours',
    'name_format',
];
const TYPE_FIELDS = [
    'label',
    'emoji',
    'description',
    'category_id',
    'staff_role_ids',
    'questions',
    'color',
    'priority',
    'position',
    'enabled',
];
function db() {
    return getDb();
}
function parseIdList(raw) {
    if (!raw)
        return [];
    return String(raw).split(',').map((s) => s.trim()).filter(Boolean);
}
function joinIdList(ids) {
    return [...new Set((ids ?? []).map((id) => String(id).trim()).filter(Boolean))].join(',');
}
function parseJson(raw, fallback) {
    try {
        const parsed = JSON.parse(raw);
        return parsed ?? fallback;
    }
    catch {
        return fallback;
    }
}
function ensureSettings(guildId) {
    db()
        .prepare('INSERT OR IGNORE INTO ticket_settings (guild_id) VALUES (?)')
        .run(guildId);
    return getSettings(guildId);
}
function getSettings(guildId) {
    const row = db().prepare('SELECT * FROM ticket_settings WHERE guild_id = ?').get(guildId);
    if (!row)
        return null;
    return { ...row, staff_role_ids_list: parseIdList(row.staff_role_ids) };
}
function updateSettings(guildId, patch) {
    ensureSettings(guildId);
    const entries = Object.entries(patch).filter(([key]) => SETTINGS_FIELDS.includes(key));
    if (entries.length === 0)
        return getSettings(guildId);
    const sets = entries.map(([key]) => `${key} = ?`).join(', ');
    const values = entries.map(([, value]) => (typeof value === 'boolean' ? (value ? 1 : 0) : value));
    db()
        .prepare(`UPDATE ticket_settings SET ${sets}, updated_at = datetime('now') WHERE guild_id = ?`)
        .run(...values, guildId);
    return getSettings(guildId);
}
function setStaffRoles(guildId, roleIds) {
    return updateSettings(guildId, { staff_role_ids: joinIdList(roleIds) });
}
function hydrateType(row) {
    if (!row)
        return null;
    return {
        ...row,
        questions: parseJson(row.questions, []),
        staff_role_ids_list: parseIdList(row.staff_role_ids),
    };
}
function listTypes(guildId, { onlyEnabled = false } = {}) {
    const where = onlyEnabled ? 'AND enabled = 1' : '';
    return db()
        .prepare(`SELECT * FROM ticket_types WHERE guild_id = ? ${where} ORDER BY position ASC, id ASC`)
        .all(guildId)
        .map(hydrateType);
}
function getType(guildId, typeId) {
    return hydrateType(db()
        .prepare('SELECT * FROM ticket_types WHERE guild_id = ? AND id = ?')
        .get(guildId, typeId));
}
function addType(guildId, input) {
    const position = input.position ?? (db()
        .prepare('SELECT COALESCE(MAX(position), 0) + 1 AS next FROM ticket_types WHERE guild_id = ?')
        .get(guildId)?.next ?? 1);
    const r = db()
        .prepare(`INSERT INTO ticket_types
        (guild_id, label, emoji, description, category_id, staff_role_ids, questions, color, priority, position, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
        .run(guildId, input.label, input.emoji ?? null, input.description ?? null, input.categoryId ?? null, joinIdList(input.staffRoleIds), JSON.stringify(input.questions ?? []), input.color ?? null, input.priority ?? 'media', position);
    return getType(guildId, Number(r.lastInsertRowid));
}
function updateType(guildId, typeId, patch) {
    const entries = Object.entries(patch).filter(([key]) => TYPE_FIELDS.includes(key));
    if (entries.length === 0)
        return getType(guildId, typeId);
    const sets = entries.map(([key]) => `${key} = ?`).join(', ');
    const values = entries.map(([, value]) => (typeof value === 'boolean' ? (value ? 1 : 0) : value));
    db()
        .prepare(`UPDATE ticket_types SET ${sets} WHERE guild_id = ? AND id = ?`)
        .run(...values, guildId, typeId);
    return getType(guildId, typeId);
}
function removeType(guildId, typeId) {
    const info = db()
        .prepare('DELETE FROM ticket_types WHERE guild_id = ? AND id = ?')
        .run(guildId, typeId);
    return info.changes > 0;
}
/** Reserva o próximo número sequencial do servidor. */
function takeNextNumber(guildId) {
    const tx = db().transaction(() => {
        ensureSettings(guildId);
        const row = db().prepare('SELECT next_number FROM ticket_settings WHERE guild_id = ?').get(guildId);
        const number = row?.next_number ?? 1;
        db()
            .prepare(`UPDATE ticket_settings SET next_number = ?, updated_at = datetime('now') WHERE guild_id = ?`)
            .run(number + 1, guildId);
        return number;
    });
    return tx();
}
function hydrateTicket(row) {
    if (!row)
        return null;
    return { ...row, answers: parseJson(row.answers, []) };
}
function createTicket(input) {
    const r = db()
        .prepare(`INSERT INTO tickets
        (guild_id, number, channel_id, type_id, type_label, user_id, username, priority, answers, last_message_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`)
        .run(input.guildId, input.number, input.channelId, input.typeId ?? null, input.typeLabel ?? null, input.userId, input.username ?? null, input.priority ?? 'media', JSON.stringify(input.answers ?? []));
    return getTicketById(Number(r.lastInsertRowid));
}
function getTicketById(id) {
    return hydrateTicket(db().prepare('SELECT * FROM tickets WHERE id = ?').get(id));
}
function getTicketByChannel(channelId) {
    return hydrateTicket(db().prepare('SELECT * FROM tickets WHERE channel_id = ?').get(channelId));
}
function getTicketByNumber(guildId, number) {
    return hydrateTicket(db()
        .prepare('SELECT * FROM tickets WHERE guild_id = ? AND number = ?')
        .get(guildId, number));
}
function listOpenTicketsByUser(guildId, userId) {
    return db()
        .prepare(`SELECT * FROM tickets WHERE guild_id = ? AND user_id = ? AND status = 'open' ORDER BY id ASC`)
        .all(guildId, userId)
        .map(hydrateTicket);
}
function listOpenTickets(guildId) {
    return db()
        .prepare(`SELECT * FROM tickets WHERE guild_id = ? AND status = 'open' ORDER BY id ASC`)
        .all(guildId)
        .map(hydrateTicket);
}
function listAllOpenTickets() {
    return db()
        .prepare(`SELECT * FROM tickets WHERE status = 'open' ORDER BY id ASC`)
        .all()
        .map(hydrateTicket);
}
function setTicketMessage(ticketId, messageId) {
    db().prepare('UPDATE tickets SET message_id = ? WHERE id = ?').run(messageId, ticketId);
}
function markClosed(ticketId, { closedBy, reason, transcriptFile, transcriptUrl, messageCount }) {
    db()
        .prepare(`UPDATE tickets SET
        status = 'closed', closed_by = ?, close_reason = ?,
        transcript_file = COALESCE(?, transcript_file),
        transcript_url = COALESCE(?, transcript_url),
        message_count = COALESCE(?, message_count),
        closed_at = datetime('now')
       WHERE id = ?`)
        .run(closedBy ?? null, reason ?? null, transcriptFile ?? null, transcriptUrl ?? null, messageCount ?? null, ticketId);
    return getTicketById(ticketId);
}
function markReopened(ticketId) {
    db()
        .prepare(`UPDATE tickets SET status = 'open', closed_at = NULL, closed_by = NULL, close_reason = NULL,
        warned_at = NULL, last_message_at = datetime('now') WHERE id = ?`)
        .run(ticketId);
    return getTicketById(ticketId);
}
function markDeleted(ticketId) {
    db()
        .prepare(`UPDATE tickets SET status = 'deleted', channel_id = NULL, closed_at = COALESCE(closed_at, datetime('now')) WHERE id = ?`)
        .run(ticketId);
    return getTicketById(ticketId);
}
function setClaim(ticketId, staffId) {
    db()
        .prepare(`UPDATE tickets SET claimed_by = ?, claimed_at = CASE WHEN ? IS NULL THEN NULL ELSE datetime('now') END WHERE id = ?`)
        .run(staffId ?? null, staffId ?? null, ticketId);
    return getTicketById(ticketId);
}
function setPriority(ticketId, priority) {
    db().prepare('UPDATE tickets SET priority = ? WHERE id = ?').run(priority, ticketId);
    return getTicketById(ticketId);
}
function setLocked(ticketId, locked) {
    db().prepare('UPDATE tickets SET locked = ? WHERE id = ?').run(locked ? 1 : 0, ticketId);
    return getTicketById(ticketId);
}
function setTranscript(ticketId, file, url) {
    db()
        .prepare('UPDATE tickets SET transcript_file = ?, transcript_url = ? WHERE id = ?')
        .run(file ?? null, url ?? null, ticketId);
    return getTicketById(ticketId);
}
/** Marca atividade no canal (usado pelo auto-fechamento por inatividade). */
function touchTicket(channelId) {
    db()
        .prepare(`UPDATE tickets SET last_message_at = datetime('now'), warned_at = NULL,
        message_count = message_count + 1 WHERE channel_id = ? AND status = 'open'`)
        .run(channelId);
}
function markWarned(ticketId) {
    db().prepare(`UPDATE tickets SET warned_at = datetime('now') WHERE id = ?`).run(ticketId);
    return getTicketById(ticketId);
}
function addParticipant(ticketId, userId, addedBy) {
    db()
        .prepare('INSERT OR IGNORE INTO ticket_participants (ticket_id, user_id, added_by) VALUES (?, ?, ?)')
        .run(ticketId, userId, addedBy ?? null);
}
function removeParticipant(ticketId, userId) {
    db()
        .prepare('DELETE FROM ticket_participants WHERE ticket_id = ? AND user_id = ?')
        .run(ticketId, userId);
}
function listParticipants(ticketId) {
    return db()
        .prepare('SELECT * FROM ticket_participants WHERE ticket_id = ? ORDER BY added_at ASC')
        .all(ticketId);
}
function addNote(ticketId, authorId, authorTag, content) {
    const r = db()
        .prepare('INSERT INTO ticket_notes (ticket_id, author_id, author_tag, content) VALUES (?, ?, ?, ?)')
        .run(ticketId, authorId, authorTag ?? null, content);
    return db().prepare('SELECT * FROM ticket_notes WHERE id = ?').get(Number(r.lastInsertRowid));
}
function listNotes(ticketId) {
    return db()
        .prepare('SELECT * FROM ticket_notes WHERE ticket_id = ? ORDER BY id ASC')
        .all(ticketId);
}
function addToBlacklist(guildId, userId, reason, addedBy) {
    db()
        .prepare(`INSERT INTO ticket_blacklist (guild_id, user_id, reason, added_by) VALUES (?, ?, ?, ?)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET reason = excluded.reason, added_by = excluded.added_by`)
        .run(guildId, userId, reason ?? null, addedBy ?? null);
}
function removeFromBlacklist(guildId, userId) {
    const info = db()
        .prepare('DELETE FROM ticket_blacklist WHERE guild_id = ? AND user_id = ?')
        .run(guildId, userId);
    return info.changes > 0;
}
function getBlacklistEntry(guildId, userId) {
    return db()
        .prepare('SELECT * FROM ticket_blacklist WHERE guild_id = ? AND user_id = ?')
        .get(guildId, userId) ?? null;
}
function listBlacklist(guildId) {
    return db()
        .prepare('SELECT * FROM ticket_blacklist WHERE guild_id = ? ORDER BY created_at DESC')
        .all(guildId);
}
function getStats(guildId) {
    const totals = db()
        .prepare(`SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS abertos,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS fechados,
        SUM(CASE WHEN status = 'deleted' THEN 1 ELSE 0 END) AS excluidos
       FROM tickets WHERE guild_id = ?`)
        .get(guildId);
    const staffRanking = db()
        .prepare(`SELECT closed_by AS user_id, COUNT(*) AS qtd
       FROM tickets WHERE guild_id = ? AND closed_by IS NOT NULL AND status != 'open'
       GROUP BY closed_by ORDER BY qtd DESC LIMIT 5`)
        .all(guildId);
    const avg = db()
        .prepare(`SELECT AVG(strftime('%s', closed_at) - strftime('%s', created_at)) AS segundos
       FROM tickets WHERE guild_id = ? AND closed_at IS NOT NULL`)
        .get(guildId);
    const byType = db()
        .prepare(`SELECT COALESCE(type_label, 'Sem tipo') AS label, COUNT(*) AS qtd
       FROM tickets WHERE guild_id = ? GROUP BY type_label ORDER BY qtd DESC LIMIT 10`)
        .all(guildId);
    return {
        total: totals?.total ?? 0,
        abertos: totals?.abertos ?? 0,
        fechados: totals?.fechados ?? 0,
        excluidos: totals?.excluidos ?? 0,
        tempoMedioSegundos: avg?.segundos ? Math.round(avg.segundos) : null,
        staffRanking,
        byType,
    };
}
module.exports = {
    parseIdList,
    joinIdList,
    ensureSettings,
    getSettings,
    updateSettings,
    setStaffRoles,
    listTypes,
    getType,
    addType,
    updateType,
    removeType,
    takeNextNumber,
    createTicket,
    getTicketById,
    getTicketByChannel,
    getTicketByNumber,
    listOpenTicketsByUser,
    listOpenTickets,
    listAllOpenTickets,
    setTicketMessage,
    markClosed,
    markReopened,
    markDeleted,
    setClaim,
    setPriority,
    setLocked,
    setTranscript,
    touchTicket,
    markWarned,
    addParticipant,
    removeParticipant,
    listParticipants,
    addNote,
    listNotes,
    addToBlacklist,
    removeFromBlacklist,
    getBlacklistEntry,
    listBlacklist,
    getStats,
};
