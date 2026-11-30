"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startHttpServer = startHttpServer;
exports.stopHttpServer = stopHttpServer;
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const config_1 = require("../config");
const logger_1 = require("../utils/logger");
const maintenanceMode_1 = require("../services/maintenanceMode");
const quiz_1 = require("./routes/quiz");
const site_admins_1 = require("./routes/site-admins");
const transcripts_1 = require("./routes/transcripts");
const palpites_web_1 = require("./routes/palpites-web");
const estatisticas_1 = require("./routes/estatisticas");
const comunidade_1 = require("./routes/comunidade");
const equipe_1 = require("./routes/equipe");
const temporada_1 = require("./routes/temporada");
let serverSingleton = null;
async function startHttpServer() {
    if (serverSingleton)
        return serverSingleton;
    // trustProxy: atrás do proxy da Square Cloud, req.ip passa a ser o IP real do visitante (limites por IP).
    const fastify = (0, fastify_1.default)({ logger: false, trustProxy: true });
    const origin = config_1.env.botApiCorsOrigin
        ? [config_1.env.botApiCorsOrigin, 'http://localhost:3000', 'http://127.0.0.1:3000']
        : ['http://localhost:3000', 'http://127.0.0.1:3000'];
    await fastify.register(cors_1.default, { origin });
    fastify.get('/healthz', async () => ({
        ok: true,
        ts: Date.now(),
        maintenance: (0, maintenanceMode_1.isMaintenanceActive)(),
    }));
    fastify.addHook('onRequest', async (request, reply) => {
        if (request.url === '/healthz' || request.url.startsWith('/healthz?'))
            return;
        if (!(0, maintenanceMode_1.isMaintenanceActive)())
            return;
        return reply.status(503).send({
            error: 'manutencao',
            message: 'Bot em modo manutenção. Tente novamente em breve.',
        });
    });
    (0, site_admins_1.registerSiteAdminRoutes)(fastify);
    (0, quiz_1.registerQuizRoutes)(fastify);
    (0, transcripts_1.registerTranscriptRoutes)(fastify);
    (0, palpites_web_1.registerPalpitesWebRoutes)(fastify);
    (0, estatisticas_1.registerEstatisticasRoutes)(fastify);
    (0, comunidade_1.registerComunidadeRoutes)(fastify);
    (0, equipe_1.registerEquipeRoutes)(fastify);
    (0, temporada_1.registerTemporadaRoutes)(fastify);
    try {
        const address = await fastify.listen({ port: config_1.env.botApiPort, host: '0.0.0.0' });
        logger_1.log.info(`HTTP server interno ativo em ${address} (CORS: ${JSON.stringify(origin)})`);
        serverSingleton = fastify;
        return fastify;
    }
    catch (err) {
        logger_1.log.error('Falha ao iniciar HTTP server:', err);
        return null;
    }
}
async function stopHttpServer() {
    if (serverSingleton) {
        await serverSingleton.close();
        serverSingleton = null;
    }
}
