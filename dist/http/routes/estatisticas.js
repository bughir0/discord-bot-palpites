"use strict";
/** GET /api/estatisticas: estatísticas públicas da comunidade (nome e avatar, sem IDs). Cache de 5 min no serviço. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerEstatisticasRoutes = registerEstatisticasRoutes;
const estatisticas_1 = require("../../services/estatisticas");
const logger_1 = require("../../utils/logger");
function registerEstatisticasRoutes(fastify) {
    fastify.get('/api/estatisticas', async (_request, reply) => {
        try {
            const dados = await (0, estatisticas_1.montarEstatisticas)();
            reply.header('cache-control', 'public, max-age=120');
            return dados;
        }
        catch (e) {
            logger_1.log.error('Falha ao montar estatísticas:', e);
            return reply.status(500).send({ ok: false, error: 'Não foi possível montar as estatísticas agora.' });
        }
    });
}
