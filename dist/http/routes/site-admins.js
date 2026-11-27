"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerSiteAdminRoutes = registerSiteAdminRoutes;
exports.authFromHeaders = authFromHeaders;
const siteAdminStore_1 = require("../../services/siteAdminStore");
const clientIp_1 = require("../../utils/clientIp");
function clientIp(req) {
    const xf = req.headers['x-forwarded-for'];
    const forwarded = typeof xf === 'string' ? xf : null;
    return (0, clientIp_1.resolveClientIp)(forwarded, req.ip ?? null);
}
function clientUa(req) {
    const ua = req.headers['user-agent'];
    return typeof ua === 'string' ? ua : null;
}
function authFromHeaders(req) {
    const sessionId = req.headers['x-site-session-id'];
    const userId = req.headers['x-site-user-id'];
    if (typeof sessionId !== 'string' || typeof userId !== 'string')
        return null;
    const result = (0, siteAdminStore_1.getSiteAdminStore)().assertSession(sessionId, userId);
    return result.ok ? result.user : null;
}
function requireDeveloper(req, reply) {
    const user = authFromHeaders(req);
    if (!user) {
        void reply.code(401).send({ ok: false, error: 'nao_autenticado' });
        return null;
    }
    if (user.role !== 'developer') {
        void reply.code(403).send({ ok: false, error: 'sem_permissao' });
        return null;
    }
    return user;
}
const ROLES = ['developer', 'community_manager', 'moderator'];
/** Limite de tentativas de login: 8 falhas por IP ou usuário a cada 15 minutos. */
const LOGIN_JANELA_MS = 15 * 60 * 1000;
const LOGIN_MAX_FALHAS = 8;
const falhasLogin = new Map();
function loginBloqueado(chave) {
    const f = falhasLogin.get(chave);
    if (!f || f.desde + LOGIN_JANELA_MS < Date.now())
        return false;
    return f.total >= LOGIN_MAX_FALHAS;
}
function registrarFalhaLogin(chave) {
    const agora = Date.now();
    const f = falhasLogin.get(chave);
    if (!f || f.desde + LOGIN_JANELA_MS < agora)
        falhasLogin.set(chave, { desde: agora, total: 1 });
    else
        f.total++;
}
setInterval(() => {
    const limite = Date.now() - LOGIN_JANELA_MS;
    for (const [k, v] of falhasLogin)
        if (v.desde < limite)
            falhasLogin.delete(k);
}, LOGIN_JANELA_MS).unref();
function registerSiteAdminRoutes(app) {
    const store = () => (0, siteAdminStore_1.getSiteAdminStore)();
    app.post('/api/site/auth/login', async (req, reply) => {
        const body = req.body;
        const username = body.username?.trim() ?? '';
        const password = body.password ?? '';
        if (!username || !password) {
            return reply.code(400).send({ ok: false, error: 'credenciais_ausentes' });
        }
        if (username.length > 64 || password.length > 256) {
            return reply.code(400).send({ ok: false, error: 'credenciais_invalidas' });
        }
        const chaves = [`ip:${req.ip}`, `user:${username.toLowerCase()}`];
        if (chaves.some((k) => loginBloqueado(k))) {
            return reply.code(429).send({ ok: false, error: 'muitas_tentativas', message: 'Muitas tentativas. Espere 15 minutos.' });
        }
        const result = store().login(username, password, clientIp(req), clientUa(req));
        if (!result.ok) {
            chaves.forEach(registrarFalhaLogin);
            const status = result.error === 'conta_desativada' ? 403 : 401;
            return reply.code(status).send({ ok: false, error: result.error });
        }
        return {
            ok: true,
            user: {
                id: result.user.id,
                username: result.user.username,
                role: result.user.role,
                roleLabel: siteAdminStore_1.SITE_ADMIN_ROLE_LABELS[result.user.role],
            },
            sessionId: result.session.id,
        };
    });
    app.post('/api/site/auth/verify', async (req, reply) => {
        const body = req.body;
        if (!body.sessionId || !body.userId) {
            return reply.code(400).send({ ok: false, error: 'sessao_ausente' });
        }
        const result = store().assertSession(body.sessionId, body.userId);
        if (!result.ok) {
            const status = result.error === 'conta_desativada' ? 403 : 401;
            return reply.code(status).send({ ok: false, error: result.error });
        }
        return {
            ok: true,
            user: {
                id: result.user.id,
                username: result.user.username,
                role: result.user.role,
                roleLabel: siteAdminStore_1.SITE_ADMIN_ROLE_LABELS[result.user.role],
            },
        };
    });
    app.post('/api/site/auth/logout', async (req) => {
        const body = req.body;
        if (body.sessionId)
            store().revokeSession(body.sessionId);
        return { ok: true };
    });
    app.post('/api/site/auth/change-password', async (req, reply) => {
        const user = authFromHeaders(req);
        if (!user) {
            return reply.code(401).send({ ok: false, error: 'nao_autenticado' });
        }
        const body = req.body;
        const currentPassword = body.currentPassword ?? '';
        const newPassword = body.newPassword ?? '';
        if (!currentPassword || !newPassword) {
            return reply.code(400).send({ ok: false, error: 'dados_invalidos' });
        }
        const result = store().changePassword(user.id, currentPassword, newPassword);
        if (result !== 'ok') {
            const status = result === 'conta_desativada' ? 403 : 400;
            return reply.code(status).send({ ok: false, error: result });
        }
        store().revokeAllSessions(user.id);
        return { ok: true };
    });
    app.get('/api/site/admins', async (req, reply) => {
        if (!requireDeveloper(req, reply))
            return;
        const users = store().listUsers().map((u) => ({
            id: u.id,
            username: u.username,
            role: u.role,
            roleLabel: siteAdminStore_1.SITE_ADMIN_ROLE_LABELS[u.role],
            active: u.active,
            createdAt: u.createdAt,
            deactivatedAt: u.deactivatedAt,
            purgeAt: u.purgeAt,
            lastLoginAt: u.lastLoginAt,
            lastLoginIp: u.lastLoginIp,
            lastLoginUserAgent: u.lastLoginUserAgent,
            activeSessions: u.activeSessions,
        }));
        return { ok: true, users };
    });
    app.post('/api/site/admins', async (req, reply) => {
        const actor = requireDeveloper(req, reply);
        if (!actor)
            return;
        const body = req.body;
        const username = body.username?.trim() ?? '';
        const password = body.password ?? '';
        const role = body.role;
        if (!username || !password || !role || !ROLES.includes(role)) {
            return reply.code(400).send({ ok: false, error: 'dados_invalidos' });
        }
        if (password.length < 8) {
            return reply.code(400).send({ ok: false, error: 'senha_curta' });
        }
        try {
            const user = store().createUser(username, password, role);
            return {
                ok: true,
                user: {
                    id: user.id,
                    username: user.username,
                    role: user.role,
                    roleLabel: siteAdminStore_1.SITE_ADMIN_ROLE_LABELS[user.role],
                },
            };
        }
        catch {
            return reply.code(409).send({ ok: false, error: 'usuario_existe' });
        }
    });
    app.patch('/api/site/admins/:id', async (req, reply) => {
        const actor = requireDeveloper(req, reply);
        if (!actor)
            return;
        const body = req.body;
        const hasPassword = typeof body.password === 'string' && body.password.length > 0;
        const hasActive = typeof body.active === 'boolean';
        if (!hasPassword && !hasActive) {
            return reply.code(400).send({ ok: false, error: 'dados_invalidos' });
        }
        if (hasPassword) {
            const pwResult = store().adminSetPassword(req.params.id, body.password);
            if (pwResult !== 'ok') {
                return reply.code(400).send({ ok: false, error: pwResult });
            }
            store().revokeAllSessions(req.params.id);
        }
        if (hasActive) {
            const activeResult = store().setUserActive(req.params.id, body.active, actor.id);
            if (activeResult !== 'ok') {
                const status = activeResult === 'nao_pode_desativar_a_si' ? 400 : 404;
                return reply.code(status).send({ ok: false, error: activeResult });
            }
        }
        const user = store().findById(req.params.id);
        if (!user)
            return reply.code(404).send({ ok: false, error: 'nao_encontrado' });
        return {
            ok: true,
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
                roleLabel: siteAdminStore_1.SITE_ADMIN_ROLE_LABELS[user.role],
                active: user.active,
                deactivatedAt: user.deactivatedAt,
            },
        };
    });
    app.delete('/api/site/admins/:id', async (req, reply) => {
        const actor = requireDeveloper(req, reply);
        if (!actor)
            return;
        if (req.params.id === actor.id) {
            return reply.code(400).send({ ok: false, error: 'nao_pode_excluir_a_si' });
        }
        const ok = store().deleteUser(req.params.id);
        if (!ok)
            return reply.code(404).send({ ok: false, error: 'nao_encontrado' });
        return { ok: true };
    });
    app.post('/api/site/admins/:id/revoke-sessions', async (req, reply) => {
        if (!requireDeveloper(req, reply))
            return;
        const revoked = store().revokeAllSessions(req.params.id);
        return { ok: true, revoked };
    });
    app.get('/api/site/admins/:id/logins', async (req, reply) => {
        if (!requireDeveloper(req, reply))
            return;
        const logins = store().listLoginEvents(req.params.id);
        return { ok: true, logins };
    });
    app.get('/api/site/admins/:id/sessions', async (req, reply) => {
        if (!requireDeveloper(req, reply))
            return;
        const sessions = store().listSessions(req.params.id);
        return { ok: true, sessions };
    });
}
