"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportService = void 0;
const event_repository_1 = require("../database/repositories/event.repository");
const participant_repository_1 = require("../database/repositories/participant.repository");
class ReportService {
    pool;
    constructor(pool) {
        this.pool = pool;
    }
    async getMonthlyReport(guildId, year, month) {
        const ev = new event_repository_1.EventRepository(this.pool);
        const eventsInMonth = await ev.listFinishedInMonth(guildId, year, month);
        const agg = await this.pool.query(`SELECT events_finished, total_participations, total_messages
       FROM monthly_aggregates WHERE guild_id = $1 AND year = $2 AND month = $3`, [guildId, year, month]);
        const row = agg.rows[0];
        return {
            year,
            month,
            guildId,
            eventsInMonth,
            aggregate: row
                ? {
                    events_finished: Number(row.events_finished),
                    total_participations: Number(row.total_participations),
                    total_messages: String(row.total_messages),
                }
                : null,
        };
    }
    /** Relatório do período: mês (1–12) ou ano inteiro (`month` null/0). */
    async getPeriodReport(guildId, year, month) {
        if (month == null || month === 0) {
            const ev = new event_repository_1.EventRepository(this.pool);
            const eventsInMonth = await ev.listFinishedInYear(guildId, year);
            const agg = await this.pool.query(`SELECT
          COALESCE(SUM(events_finished), 0) AS events_finished,
          COALESCE(SUM(total_participations), 0) AS total_participations,
          COALESCE(SUM(CAST(total_messages AS INTEGER)), 0) AS total_messages
         FROM monthly_aggregates WHERE guild_id = $1 AND year = $2`, [guildId, year]);
            const row = agg.rows[0];
            const finished = Number(row?.events_finished ?? 0);
            return {
                year,
                month: 0,
                guildId,
                eventsInMonth,
                aggregate: finished > 0 || eventsInMonth.length > 0
                    ? {
                        events_finished: finished || eventsInMonth.length,
                        total_participations: Number(row?.total_participations ?? 0),
                        total_messages: String(row?.total_messages ?? 0),
                    }
                    : null,
            };
        }
        return this.getMonthlyReport(guildId, year, month);
    }
    async getRanking(guildId, year, month, limit) {
        const repo = new participant_repository_1.ParticipantRepository(this.pool);
        if (month == null || month === 0)
            return repo.rankingByGuildYear(guildId, year, limit);
        return repo.rankingByGuildMonth(guildId, year, month, limit);
    }
}
exports.ReportService = ReportService;
