"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ParticipantRepository = void 0;
function toDate(value) {
    if (value instanceof Date)
        return value;
    return new Date(String(value));
}
function mapParticipant(r) {
    return {
        id: String(r.id),
        event_id: String(r.event_id),
        user_id: String(r.user_id),
        clicked_button_at: r.clicked_button_at != null ? toDate(r.clicked_button_at) : null,
        first_message_at: r.first_message_at != null ? toDate(r.first_message_at) : null,
        last_message_at: r.last_message_at != null ? toDate(r.last_message_at) : null,
        message_count: Number(r.message_count),
        created_at: toDate(r.created_at),
    };
}
class ParticipantRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    /**
     * Registra clique no botão. Idempotente: repetição retorna firstRegistration=false.
     * Cobre linha criada só por mensagens (preenche clicked_button_at se estava nulo).
     */
    async registerButtonClick(eventId, userId, at) {
        // Voltou pelo botão: mensagens dele passam a contar de novo.
        await this.db.query(`DELETE FROM event_saidas WHERE event_id = $1 AND user_id = $2`, [eventId, userId]);
        const ins = await this.db.query(`INSERT INTO event_participants (event_id, user_id, clicked_button_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (event_id, user_id) DO NOTHING
       RETURNING id`, [eventId, userId, at]);
        if (ins.rowCount && ins.rowCount > 0) {
            return { firstRegistration: true };
        }
        const upd = await this.db.query(`UPDATE event_participants
       SET clicked_button_at = $3
       WHERE event_id = $1 AND user_id = $2 AND clicked_button_at IS NULL
       RETURNING id`, [eventId, userId, at]);
        if (upd.rowCount && upd.rowCount > 0) {
            return { firstRegistration: true };
        }
        return { firstRegistration: false };
    }
    /**
     * Contabiliza mensagem durante o evento (canal já validado pelo caller).
     */
    async recordMessage(eventId, userId, at) {
        // Quem saiu da dinâmica não volta para a lista só por mandar mensagem.
        const saiu = await this.db.query(`SELECT 1 FROM event_saidas WHERE event_id = $1 AND user_id = $2`, [eventId, userId]);
        if (saiu.rows.length > 0)
            return { messageCount: 0, wasNewParticipant: false, ignorado: true };
        const wasNew = !(await this.hasAnyParticipation(eventId, userId));
        const res = await this.db.query(`INSERT INTO event_participants (event_id, user_id, message_count, first_message_at, last_message_at)
       VALUES ($1, $2, 1, $3, $3)
       ON CONFLICT (event_id, user_id) DO UPDATE SET
         message_count = event_participants.message_count + 1,
         first_message_at = COALESCE(event_participants.first_message_at, excluded.first_message_at),
         last_message_at = excluded.last_message_at
       RETURNING message_count`, [eventId, userId, at]);
        const row = res.rows[0];
        return {
            messageCount: Number(row.message_count),
            wasNewParticipant: wasNew,
        };
    }
    /** Já existe registro de clique no botão "participar" neste evento. */
    async hasButtonConfirmation(eventId, userId) {
        const res = await this.db.query(`SELECT 1 FROM event_participants
       WHERE event_id = $1 AND user_id = $2 AND clicked_button_at IS NOT NULL`, [eventId, userId]);
        return res.rows.length > 0;
    }
    /** Remove o participante deste evento. Retorna true se havia linha. */
    async deleteByEventAndUser(eventId, userId) {
        const res = await this.db.query(`DELETE FROM event_participants WHERE event_id = $1 AND user_id = $2`, [eventId, userId]);
        await this.db.query(`INSERT OR IGNORE INTO event_saidas (event_id, user_id) VALUES ($1, $2)`, [eventId, userId]);
        return (res.rowCount ?? 0) > 0;
    }
    /** Existe qualquer registro de participação (botão e/ou mensagens). */
    async hasAnyParticipation(eventId, userId) {
        const res = await this.db.query(`SELECT 1 FROM event_participants WHERE event_id = $1 AND user_id = $2`, [eventId, userId]);
        return res.rows.length > 0;
    }
    /**
     * Participantes da dinâmica (exclui o organizador — não entra na lista nem nas estatísticas).
     */
    async listByEvent(eventId) {
        const res = await this.db.query(`SELECT p.*
       FROM event_participants p
       INNER JOIN events e ON e.id = p.event_id
       WHERE p.event_id = $1 AND p.user_id <> e.organizer_id
       ORDER BY p.user_id`, [eventId]);
        return res.rows.map(mapParticipant);
    }
    /**
     * Quantos eventos distintos o membro participou neste servidor, por estado do evento.
     * Não conta eventos em que o membro é só o organizador (organizador não entra na dinâmica).
     */
    async participationCountsByMember(guildId, userId) {
        const res = await this.db.query(`SELECT
         COUNT(DISTINCT CASE WHEN e.status = 'ended' THEN p.event_id END) AS ended,
         COUNT(DISTINCT CASE WHEN e.status = 'active' THEN p.event_id END) AS active
       FROM event_participants p
       INNER JOIN events e ON e.id = p.event_id
       WHERE e.guild_id = $1 AND p.user_id = $2
         AND p.user_id <> e.organizer_id`, [guildId, userId]);
        const row = res.rows[0];
        return { ended: row?.ended ?? 0, active: row?.active ?? 0 };
    }
    /** Ranking global de usuários por mensagens em eventos finalizados no período. */
    async rankingByGuildMonth(guildId, year, month, limit) {
        const key = `${year}-${String(month).padStart(2, '0')}`;
        const res = await this.db.query(`SELECT p.user_id,
              CAST(SUM(p.message_count) AS TEXT) AS total_messages,
              CAST(COUNT(DISTINCT p.event_id) AS TEXT) AS events_joined
       FROM event_participants p
       INNER JOIN events e ON e.id = p.event_id
       WHERE e.guild_id = $1 AND e.status = 'ended'
         AND strftime('%Y-%m', e.ended_at) = $2
         AND p.user_id <> e.organizer_id
       GROUP BY p.user_id
       ORDER BY SUM(p.message_count) DESC
       LIMIT $3`, [guildId, key, limit]);
        return res.rows;
    }
    /** Ranking do ano inteiro. */
    async rankingByGuildYear(guildId, year, limit) {
        const y = String(year);
        const res = await this.db.query(`SELECT p.user_id,
              CAST(SUM(p.message_count) AS TEXT) AS total_messages,
              CAST(COUNT(DISTINCT p.event_id) AS TEXT) AS events_joined
       FROM event_participants p
       INNER JOIN events e ON e.id = p.event_id
       WHERE e.guild_id = $1 AND e.status = 'ended'
         AND strftime('%Y', e.ended_at) = $2
         AND p.user_id <> e.organizer_id
       GROUP BY p.user_id
       ORDER BY SUM(p.message_count) DESC
       LIMIT $3`, [guildId, y, limit]);
        return res.rows;
    }
}
exports.ParticipantRepository = ParticipantRepository;
