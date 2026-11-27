"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerTranscriptRoutes = registerTranscriptRoutes;
const fs = require("node:fs");
const { resolveTranscriptPath } = require("../../modules/tickets/transcript");
/** Serve os transcripts HTML dos tickets (link público opcional). */
function registerTranscriptRoutes(fastify) {
    fastify.get('/transcripts/:file', async (request, reply) => {
        const filePath = resolveTranscriptPath(String(request.params.file ?? ''));
        if (!filePath) {
            return reply.status(404).send({ error: 'nao_encontrado', message: 'Transcript não encontrado.' });
        }
        reply.header('content-type', 'text/html; charset=utf-8');
        reply.header('cache-control', 'private, max-age=300');
        return reply.send(fs.createReadStream(filePath));
    });
}
