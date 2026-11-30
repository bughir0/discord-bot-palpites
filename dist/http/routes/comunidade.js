"use strict";
/**
 * Rotas públicas da comunidade para o site (sem IDs do Discord):
 *   GET /api/comunidade/rodada        rodada ao vivo + o que a comunidade palpitou
 *   GET /api/comunidade/hall          hall da fama (temporadas e recordes)
 *   GET /api/comunidade/agenda        próximos jogos, sorteios e fim de temporada
 *   GET /api/comunidade/membro/:slug  perfil público (só de quem ativou em /preferencias)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerComunidadeRoutes = registerComunidadeRoutes;
const C = require("../../services/comunidade");
const logger_1 = require("../../utils/logger");

/** Cache curto em memória para não refazer as consultas a cada visita. */
const cache = new Map();
async function comCache(chave, ms, fn) {
    const c = cache.get(chave);
    if (c && c.exp > Date.now())
        return c.v;
    const v = await fn();
    cache.set(chave, { v, exp: Date.now() + ms });
    return v;
}
function rota(fastify, url, segundos, fn) {
    fastify.get(url, async (request, reply) => {
        try {
            const dados = await fn(request);
            if (!dados)
                return reply.status(404).send({ ok: false, error: 'Não encontrado.' });
            reply.header('cache-control', `public, max-age=${segundos}`);
            return dados;
        }
        catch (e) {
            logger_1.log.error(`Falha em ${url}:`, e);
            return reply.status(500).send({ ok: false, error: 'Não foi possível montar os dados agora.' });
        }
    });
}
function registerComunidadeRoutes(fastify) {
    rota(fastify, '/api/comunidade/rodada', 30, () => comCache('rodada', 30_000, () => C.rodadaAoVivo()));
    rota(fastify, '/api/comunidade/hall', 300, () => comCache('hall', 10 * 60_000, () => C.hallDaFama()));
    rota(fastify, '/api/comunidade/agenda', 120, () => comCache('agenda', 2 * 60_000, () => C.agenda()));
    rota(fastify, '/api/comunidade/membro/:slug', 120, async (request) => {
        const slug = String(request.params.slug ?? '').toLowerCase().slice(0, 40);
        if (!/^[a-z0-9-]+$/.test(slug))
            return null;
        return comCache(`membro:${slug}`, 2 * 60_000, async () => {
            const uid = C.userIdPorSlug(slug);
            if (!uid)
                return null;
            const p = await C.perfil(uid);
            return { ok: true, geradoEm: new Date().toISOString(), slug, ...p };
        });
    });
}
