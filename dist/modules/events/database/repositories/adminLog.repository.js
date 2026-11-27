"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminLogRepository = void 0;
class AdminLogRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async insert(entry) {
        await this.db.query(`INSERT INTO admin_logs (guild_id, actor_id, action, target_type, target_id, payload)
       VALUES ($1,$2,$3,$4,$5,$6)`, [
            entry.guildId,
            entry.actorId,
            entry.action,
            entry.targetType ?? null,
            entry.targetId ?? null,
            entry.payload != null ? JSON.stringify(entry.payload) : null,
        ]);
    }
}
exports.AdminLogRepository = AdminLogRepository;
