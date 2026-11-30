"use strict";
/**
 * Painel da equipe no site (/equipe): relâmpago, anúncios e números da operação.
 * Exige sessão de admin do site (repassada pelo proxy /bot-api do dapp) ou BOT_API_KEY.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerEquipeRoutes = registerEquipeRoutes;
const node_crypto_1 = require("node:crypto");
const discord_js_1 = require("discord.js");
const config_1 = require("../../config");
const site_admins_1 = require("./site-admins");
const discord_client_1 = require("../discord-client");
const X = require("../../services/extras");
const logger_1 = require("../../utils/logger");

function quem(req) {
    const chave = req.headers['x-bot-api-key'];
    if (config_1.env.botApiKey && typeof chave === 'string' && chave.length === config_1.env.botApiKey.length &&
        (0, node_crypto_1.timingSafeEqual)(Buffer.from(chave), Buffer.from(config_1.env.botApiKey)))
        return { username: 'api' };
    return (0, site_admins_1.authFromHeaders)(req);
}
function cliente() {
    const c = (0, discord_client_1.getHttpDiscordClient)();
    if (!c?.isReady())
        throw Object.assign(new Error('O bot não está conectado ao Discord agora.'), { status: 503 });
    return c;
}
function comunidade() {
    return require("../../modules/comunidade/module");
}
function registerEquipeRoutes(app) {
    app.register(async (f) => {
        f.addHook('preHandler', (req, reply, done) => {
            const u = quem(req);
            if (!u)
                return void reply.code(401).send({ ok: false, error: 'nao_autenticado' });
            req.usuarioEquipe = u;
            done();
        });
        const rota = (metodo, url, fn) => f[metodo](url, async (req, reply) => {
            try {
                return await fn(req);
            }
            catch (e) {
                const status = e?.status ?? 400;
                if (status >= 500)
                    logger_1.log.error(`Equipe ${url}:`, e);
                return reply.code(status).send({ ok: false, error: e?.message ?? 'Erro' });
            }
        });
        rota('get', '/equipe/canais', async () => {
            const g = cliente().guilds.cache.get(config_1.env.discordGuildId);
            if (!g)
                throw Object.assign(new Error('Servidor não encontrado.'), { status: 503 });
            const canais = g.channels.cache
                .filter((c) => c.type === discord_js_1.ChannelType.GuildText || c.type === discord_js_1.ChannelType.GuildAnnouncement)
                .sort((a, b) => (a.parent?.rawPosition ?? -1) - (b.parent?.rawPosition ?? -1) || a.rawPosition - b.rawPosition)
                .map((c) => ({ id: c.id, nome: c.name, categoria: c.parent?.name ?? null }));
            return { ok: true, canais };
        });
        rota('get', '/equipe/painel', async () => ({
            ok: true,
            relampagos: comunidade().listarRelampagos(10),
            economia: X.economia(7),
            backups: X.listarBackups().slice(0, 5),
            ultimoBackup: X.kv('ultimo_backup'),
        }));
        rota('post', '/equipe/relampago', async (req) => {
            const b = req.body ?? {};
            const pergunta = String(b.pergunta ?? '').trim();
            const lista = (Array.isArray(b.opcoes) ? b.opcoes : []).map((o) => String(o).trim()).filter(Boolean).slice(0, 5);
            const minutos = Math.min(60, Math.max(1, Number(b.minutos) || 2));
            const pontos = Math.min(1000, Math.max(1, Number(b.pontos) || 5));
            if (!pergunta || pergunta.length > 200)
                throw new Error('Escreva a pergunta (até 200 caracteres).');
            if (lista.length < 2)
                throw new Error('Coloque pelo menos duas opções.');
            if (!/^\d{5,25}$/.test(String(b.canalId ?? '')))
                throw new Error('Escolha o canal.');
            const r = await comunidade().criarRelampago(cliente(), { channelId: String(b.canalId), criadorId: `site:${req.usuarioEquipe.username}`, pergunta, lista, minutos, pontos });
            return { ok: true, id: r.id };
        });
        rota('post', '/equipe/relampago/:id/resolver', async (req) => {
            const valor = req.body?.resposta === 'cancelar' ? 'cancelar' : Number(req.body?.resposta);
            const r = await comunidade().resolverRelampago(cliente(), Number(req.params.id), valor);
            return { ok: true, ganhadores: r.ganhadores.length };
        });
        rota('post', '/equipe/anuncio', async (req) => {
            const b = req.body ?? {};
            const titulo = String(b.titulo ?? '').trim().slice(0, 200);
            const texto = String(b.texto ?? '').trim();
            if (!texto || texto.length > 3500)
                throw new Error('Escreva o texto do anúncio (até 3.500 caracteres).');
            if (!/^\d{5,25}$/.test(String(b.canalId ?? '')))
                throw new Error('Escolha o canal.');
            const canal = await cliente().channels.fetch(String(b.canalId)).catch(() => null);
            if (!canal?.isTextBased() || canal.guildId !== config_1.env.discordGuildId)
                throw new Error('Canal não encontrado.');
            const e = new discord_js_1.EmbedBuilder().setColor(0xf7b731).setDescription(texto).setFooter({ text: 'Equipe Palpito' }).setTimestamp(new Date());
            if (titulo)
                e.setTitle(titulo);
            if (/^https:\/\/\S+\.(png|jpe?g|gif|webp)(\?\S*)?$/i.test(String(b.imagem ?? '')))
                e.setImage(String(b.imagem));
            const here = b.mencao === 'here';
            const msg = await canal.send({ content: here ? '@here' : undefined, embeds: [e], allowedMentions: { parse: here ? ['everyone'] : [] } });
            try {
                require("../../db/database").getDb().prepare(`INSERT INTO admin_logs (guild_id, actor_id, action, target_type, target_id, payload) VALUES (?, ?, 'anuncio_site', 'message', ?, ?)`)
                    .run(config_1.env.discordGuildId, `site:${req.usuarioEquipe.username}`, msg.id, JSON.stringify({ canal: canal.id, titulo }));
            }
            catch { /* log é extra */ }
            return { ok: true, url: msg.url };
        });
    });
}
