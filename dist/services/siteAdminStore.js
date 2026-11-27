"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SITE_ADMIN_ROLE_LABELS = exports.SiteAdminStore = void 0;
exports.verifyPassword = verifyPassword;
exports.getSiteAdminStore = getSiteAdminStore;
const node_crypto_1 = require("node:crypto");
const database_1 = require("../db/database");
const logger_1 = require("../utils/logger");
const SESSION_DAYS = 7;
const SCRYPT_KEYLEN = 64;
function hashPassword(password) {
    const salt = (0, node_crypto_1.randomBytes)(16).toString('hex');
    const hash = (0, node_crypto_1.scryptSync)(password, salt, SCRYPT_KEYLEN).toString('hex');
    return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
    const [salt, hash] = stored.split(':');
    if (!salt || !hash)
        return false;
    const derived = (0, node_crypto_1.scryptSync)(password, salt, SCRYPT_KEYLEN).toString('hex');
    try {
        return (0, node_crypto_1.timingSafeEqual)(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
    }
    catch {
        return false;
    }
}
const DEACTIVATED_RETENTION_DAYS = 30;
function mapUser(row) {
    return {
        id: String(row.id),
        username: String(row.username),
        role: row.role,
        active: Boolean(row.active),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        deactivatedAt: row.deactivated_at ? String(row.deactivated_at) : null,
    };
}
function purgeAtFromDeactivatedAt(deactivatedAt) {
    if (!deactivatedAt)
        return null;
    const d = new Date(deactivatedAt);
    if (Number.isNaN(d.getTime()))
        return null;
    d.setDate(d.getDate() + DEACTIVATED_RETENTION_DAYS);
    return d.toISOString();
}
function nowIso() {
    return new Date().toISOString();
}
function sessionExpiry() {
    const d = new Date();
    d.setDate(d.getDate() + SESSION_DAYS);
    return d.toISOString();
}
class SiteAdminStore {
    db;
    constructor(db) {
        this.db = db;
    }
    /** Cria ou atualiza o usuário bootstrap (ADMIN_USERNAME) a partir do .env. */
    ensureEnvBootstrapAdmin(username, password) {
        if (!username?.trim() || !password)
            return;
        const trimmed = username.trim();
        const ts = nowIso();
        const existing = this.findByUsername(trimmed);
        if (!existing) {
            const count = this.db
                .prepare('SELECT COUNT(*) AS c FROM site_admin_users')
                .get();
            if (count.c > 0)
                return;
            this.db
                .prepare(`INSERT INTO site_admin_users (id, username, password_hash, role, active, created_at, updated_at)
           VALUES (?, ?, ?, 'developer', 1, ?, ?)`)
                .run((0, node_crypto_1.randomUUID)(), trimmed, hashPassword(password), ts, ts);
            return;
        }
        // A senha do .env só cria a conta. Para forçar a volta dela (senha perdida),
        // suba o bot uma vez com ADMIN_PASSWORD_RESET=true.
        if (process.env.ADMIN_PASSWORD_RESET === 'true' && !verifyPassword(password, existing.passwordHash)) {
            this.db
                .prepare(`UPDATE site_admin_users SET password_hash = ?, updated_at = ? WHERE id = ?`)
                .run(hashPassword(password), ts, existing.id);
        }
    }
    findByUsername(username) {
        const row = this.findUsernameRow(username);
        if (!row || !row.active)
            return null;
        return row;
    }
    findUsernameRow(username) {
        const row = this.db
            .prepare(`SELECT id, username, password_hash, role, active, created_at, updated_at, deactivated_at
         FROM site_admin_users WHERE username = ? COLLATE NOCASE LIMIT 1`)
            .get(username.trim());
        if (!row)
            return null;
        return { ...mapUser(row), passwordHash: String(row.password_hash) };
    }
    findById(id) {
        const row = this.db
            .prepare(`SELECT id, username, role, active, created_at, updated_at, deactivated_at
         FROM site_admin_users WHERE id = ? LIMIT 1`)
            .get(id);
        if (!row)
            return null;
        return mapUser(row);
    }
    findByIdWithPassword(id) {
        const row = this.db
            .prepare(`SELECT id, username, password_hash, role, active, created_at, updated_at, deactivated_at
         FROM site_admin_users WHERE id = ? LIMIT 1`)
            .get(id);
        if (!row)
            return null;
        return { ...mapUser(row), passwordHash: String(row.password_hash) };
    }
    recordLoginAttempt(username, success, userId, ip, userAgent) {
        this.db
            .prepare(`INSERT INTO site_admin_login_events (user_id, username_attempt, success, ip, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`)
            .run(userId, username, success ? 1 : 0, ip, userAgent, nowIso());
    }
    createSession(userId, ip, userAgent) {
        const id = (0, node_crypto_1.randomUUID)();
        const ts = nowIso();
        const expiresAt = sessionExpiry();
        this.db
            .prepare(`INSERT INTO site_admin_sessions (id, user_id, created_at, last_seen_at, expires_at, revoked, ip, user_agent)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`)
            .run(id, userId, ts, ts, expiresAt, ip, userAgent);
        return {
            id,
            userId,
            createdAt: ts,
            lastSeenAt: ts,
            expiresAt,
            revoked: false,
            ip,
            userAgent,
        };
    }
    getSession(sessionId) {
        const row = this.db
            .prepare(`SELECT id, user_id, created_at, last_seen_at, expires_at, revoked, ip, user_agent
         FROM site_admin_sessions WHERE id = ? LIMIT 1`)
            .get(sessionId);
        if (!row)
            return null;
        if (row.revoked)
            return null;
        if (new Date(String(row.expires_at)).getTime() < Date.now())
            return null;
        return {
            id: String(row.id),
            userId: String(row.user_id),
            createdAt: String(row.created_at),
            lastSeenAt: String(row.last_seen_at),
            expiresAt: String(row.expires_at),
            revoked: false,
            ip: row.ip ? String(row.ip) : null,
            userAgent: row.user_agent ? String(row.user_agent) : null,
        };
    }
    touchSession(sessionId) {
        this.db
            .prepare(`UPDATE site_admin_sessions SET last_seen_at = ? WHERE id = ? AND revoked = 0`)
            .run(nowIso(), sessionId);
    }
    revokeSession(sessionId) {
        this.db
            .prepare(`UPDATE site_admin_sessions SET revoked = 1 WHERE id = ?`)
            .run(sessionId);
    }
    revokeAllSessions(userId) {
        const r = this.db
            .prepare(`UPDATE site_admin_sessions SET revoked = 1 WHERE user_id = ? AND revoked = 0`)
            .run(userId);
        return r.changes;
    }
    listUsers() {
        const rows = this.db
            .prepare(`SELECT u.id, u.username, u.role, u.active, u.created_at, u.updated_at, u.deactivated_at,
                (SELECT created_at FROM site_admin_login_events e
                 WHERE e.user_id = u.id AND e.success = 1
                 ORDER BY e.id DESC LIMIT 1) AS last_login_at,
                (SELECT ip FROM site_admin_login_events e
                 WHERE e.user_id = u.id AND e.success = 1
                 ORDER BY e.id DESC LIMIT 1) AS last_login_ip,
                (SELECT user_agent FROM site_admin_login_events e
                 WHERE e.user_id = u.id AND e.success = 1
                 ORDER BY e.id DESC LIMIT 1) AS last_login_user_agent,
                (SELECT COUNT(*) FROM site_admin_sessions s
                 WHERE s.user_id = u.id AND s.revoked = 0 AND s.expires_at > datetime('now')) AS active_sessions
         FROM site_admin_users u
         ORDER BY u.username COLLATE NOCASE`)
            .all();
        return rows.map((row) => {
            const user = mapUser(row);
            return {
                ...user,
                lastLoginAt: row.last_login_at ? String(row.last_login_at) : null,
                lastLoginIp: row.last_login_ip ? String(row.last_login_ip) : null,
                lastLoginUserAgent: row.last_login_user_agent ? String(row.last_login_user_agent) : null,
                activeSessions: Number(row.active_sessions ?? 0),
                purgeAt: purgeAtFromDeactivatedAt(user.deactivatedAt),
            };
        });
    }
    listLoginEvents(userId, limit = 50) {
        const rows = this.db
            .prepare(`SELECT id, user_id, username_attempt, success, ip, user_agent, created_at
         FROM site_admin_login_events
         WHERE user_id = ?
         ORDER BY id DESC
         LIMIT ?`)
            .all(userId, limit);
        return rows.map((row) => ({
            id: Number(row.id),
            userId: row.user_id ? String(row.user_id) : null,
            usernameAttempt: String(row.username_attempt),
            success: Boolean(row.success),
            ip: row.ip ? String(row.ip) : null,
            userAgent: row.user_agent ? String(row.user_agent) : null,
            createdAt: String(row.created_at),
        }));
    }
    listSessions(userId) {
        const rows = this.db
            .prepare(`SELECT id, user_id, created_at, last_seen_at, expires_at, revoked, ip, user_agent
         FROM site_admin_sessions WHERE user_id = ?
         ORDER BY created_at DESC LIMIT 30`)
            .all(userId);
        return rows.map((row) => ({
            id: String(row.id),
            userId: String(row.user_id),
            createdAt: String(row.created_at),
            lastSeenAt: String(row.last_seen_at),
            expiresAt: String(row.expires_at),
            revoked: Boolean(row.revoked),
            ip: row.ip ? String(row.ip) : null,
            userAgent: row.user_agent ? String(row.user_agent) : null,
        }));
    }
    createUser(username, password, role) {
        const ts = nowIso();
        const id = (0, node_crypto_1.randomUUID)();
        this.db
            .prepare(`INSERT INTO site_admin_users (id, username, password_hash, role, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)`)
            .run(id, username.trim(), hashPassword(password), role, ts, ts);
        return this.findById(id);
    }
    deleteUser(userId) {
        const r = this.db.prepare(`DELETE FROM site_admin_users WHERE id = ?`).run(userId);
        return r.changes > 0;
    }
    changePassword(userId, currentPassword, newPassword) {
        if (newPassword.length < 8)
            return 'senha_curta';
        const user = this.findByIdWithPassword(userId);
        if (!user)
            return 'nao_encontrado';
        if (!user.active)
            return 'conta_desativada';
        if (!verifyPassword(currentPassword, user.passwordHash))
            return 'senha_atual_invalida';
        const ts = nowIso();
        this.db
            .prepare(`UPDATE site_admin_users SET password_hash = ?, updated_at = ? WHERE id = ?`)
            .run(hashPassword(newPassword), ts, userId);
        return 'ok';
    }
    adminSetPassword(userId, newPassword) {
        if (newPassword.length < 8)
            return 'senha_curta';
        const user = this.findById(userId);
        if (!user)
            return 'nao_encontrado';
        const ts = nowIso();
        this.db
            .prepare(`UPDATE site_admin_users SET password_hash = ?, updated_at = ? WHERE id = ?`)
            .run(hashPassword(newPassword), ts, userId);
        return 'ok';
    }
    setUserActive(userId, active, actorId) {
        if (!active && actorId && actorId === userId)
            return 'nao_pode_desativar_a_si';
        const user = this.findById(userId);
        if (!user)
            return 'nao_encontrado';
        const ts = nowIso();
        if (active) {
            this.db
                .prepare(`UPDATE site_admin_users SET active = 1, deactivated_at = NULL, updated_at = ? WHERE id = ?`)
                .run(ts, userId);
        }
        else {
            this.db
                .prepare(`UPDATE site_admin_users SET active = 0, deactivated_at = ?, updated_at = ? WHERE id = ?`)
                .run(ts, ts, userId);
            this.revokeAllSessions(userId);
        }
        return 'ok';
    }
    purgeDeactivatedUsers(retentionDays = DEACTIVATED_RETENTION_DAYS) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - retentionDays);
        const r = this.db
            .prepare(`DELETE FROM site_admin_users
         WHERE active = 0 AND deactivated_at IS NOT NULL AND deactivated_at < ?`)
            .run(cutoff.toISOString());
        return r.changes;
    }
    login(username, password, ip, userAgent) {
        const found = this.findUsernameRow(username);
        if (!found) {
            this.recordLoginAttempt(username, false, null, ip, userAgent);
            return { ok: false, error: 'credenciais_invalidas' };
        }
        if (!found.active) {
            this.recordLoginAttempt(username, false, found.id, ip, userAgent);
            return { ok: false, error: 'conta_desativada' };
        }
        if (!verifyPassword(password, found.passwordHash)) {
            this.recordLoginAttempt(username, false, found.id, ip, userAgent);
            return { ok: false, error: 'credenciais_invalidas' };
        }
        const { passwordHash: _, ...user } = found;
        const session = this.createSession(user.id, ip, userAgent);
        this.recordLoginAttempt(username, true, user.id, ip, userAgent);
        return { user, session, ok: true };
    }
    assertSession(sessionId, userId) {
        const session = this.getSession(sessionId);
        if (!session || session.userId !== userId) {
            return { ok: false, error: 'sessao_invalida' };
        }
        const user = this.findById(userId);
        if (!user) {
            this.revokeSession(sessionId);
            return { ok: false, error: 'sessao_invalida' };
        }
        if (!user.active) {
            this.revokeSession(sessionId);
            return { ok: false, error: 'conta_desativada' };
        }
        this.touchSession(sessionId);
        return { ok: true, user };
    }
}
exports.SiteAdminStore = SiteAdminStore;
let storeSingleton = null;
function getSiteAdminStore() {
    if (!storeSingleton) {
        const db = (0, database_1.getDb)();
        storeSingleton = new SiteAdminStore(db);
        storeSingleton.ensureEnvBootstrapAdmin(process.env.ADMIN_USERNAME, process.env.ADMIN_PASSWORD);
        const purged = storeSingleton.purgeDeactivatedUsers();
        if (purged > 0) {
            logger_1.log.info(`[site-admin] ${purged} conta(s) desativada(s) removida(s) após 30 dias.`);
        }
    }
    return storeSingleton;
}
exports.SITE_ADMIN_ROLE_LABELS = {
    developer: 'Developer',
    community_manager: 'Community Manager',
    moderator: 'Moderator',
};
