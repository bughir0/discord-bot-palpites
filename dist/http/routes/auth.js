"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerAuthRoutes = registerAuthRoutes;
const config_1 = require("../../config");
const discord_client_1 = require("../discord-client");
const discord_admin_1 = require("../../utils/discord-admin");
function registerAuthRoutes(app) {
    app.post('/api/auth/check-admin', async (request, reply) => {
        const body = request.body;
        const accessToken = body.accessToken?.trim();
        if (!accessToken) {
            return reply.code(400).send({ ok: false, error: 'token_ausente' });
        }
        const guildId = config_1.env.discordGuildId;
        if (!guildId) {
            return reply.code(503).send({ ok: false, error: 'guild_nao_configurado' });
        }
        let user;
        try {
            const userRes = await fetch('https://discord.com/api/v10/users/@me', {
                headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (!userRes.ok) {
                return reply.code(401).send({ ok: false, error: 'token_invalido' });
            }
            user = (await userRes.json());
        }
        catch {
            return reply.code(502).send({ ok: false, error: 'discord_indisponivel' });
        }
        const client = (0, discord_client_1.getHttpDiscordClient)();
        if (!client?.isReady()) {
            return reply.code(503).send({ ok: false, error: 'bot_nao_pronto' });
        }
        try {
            const guild = await client.guilds.fetch(guildId);
            const member = await guild.members.fetch(user.id);
            const isAdmin = (0, discord_admin_1.isSiteAdmin)(member);
            return {
                ok: true,
                isAdmin,
                user: {
                    id: user.id,
                    username: user.global_name ?? user.username,
                    avatar: user.avatar,
                },
            };
        }
        catch {
            return {
                ok: true,
                isAdmin: false,
                user: {
                    id: user.id,
                    username: user.global_name ?? user.username,
                    avatar: user.avatar,
                },
            };
        }
    });
}
