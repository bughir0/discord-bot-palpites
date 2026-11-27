"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerQuizRoutes = registerQuizRoutes;
const store_1 = require("../../modules/quiz/store");
const node_crypto_1 = require("node:crypto");
const config_1 = require("../../config");
const site_admins_1 = require("./site-admins");
function formatStatusResponse() {
    const status = store_1.quizStore.getStatus();
    if (!status) {
        return {
            ok: true,
            quiz: 'Nenhum quiz ativo',
            atual: { numero: 0, total: 0, enunciado: 'Aguardando quiz...', tempoRestante: '0s', terminaEm: null },
            proxima: { numero: 0, enunciado: 'Aguardando', prevista: '--', timestamp: null },
            progresso: 0,
            participantes: 0,
        };
    }
    const now = Date.now();
    let tempoRestante = 0;
    let terminaEm = null;
    if (status.currentQuestion) {
        const elapsed = Math.floor((now - status.startTime) / 1000);
        tempoRestante = Math.max(0, status.currentQuestion.tempoTotal - elapsed);
        terminaEm = status.currentQuestion.endsAt ?? status.startTime + status.currentQuestion.tempoTotal * 1000;
    }
    return {
        ok: true,
        quiz: status.quizTitle,
        atual: status.currentQuestion
            ? {
                numero: status.currentQuestion.numero,
                total: status.currentQuestion.total,
                enunciado: status.currentQuestion.enunciado,
                tempoRestante: `${tempoRestante}s`,
                terminaEm,
            }
            : { numero: 0, total: status.totalQuestions, enunciado: 'Aguardando...', tempoRestante: '0s', terminaEm: null },
        proxima: status.nextQuestion
            ? {
                numero: status.nextQuestion.numero,
                enunciado: status.nextQuestion.enunciado,
                prevista: `em ${status.nextQuestion.prevista}s`,
                timestamp: status.nextQuestion.startsAt ?? terminaEm,
            }
            : { numero: 0, enunciado: 'Fim do quiz', prevista: '--', timestamp: null },
        progresso: status.progresso,
        participantes: status.participantes,
    };
}
/** Rotas que o overlay público pode ler sem login. O resto exige admin do site ou BOT_API_KEY. */
const ROTAS_PUBLICAS = new Set(['GET /quiz/health', 'GET /api', 'GET /status']);
function exigirAdminQuiz(req, reply, done) {
    const rota = `${req.method} ${req.routeOptions?.url ?? req.routerPath ?? ''}`;
    if (ROTAS_PUBLICAS.has(rota))
        return done();
    const chave = req.headers['x-bot-api-key'];
    if (config_1.env.botApiKey && typeof chave === 'string' && chave.length === config_1.env.botApiKey.length &&
        (0, node_crypto_1.timingSafeEqual)(Buffer.from(chave), Buffer.from(config_1.env.botApiKey))) {
        return done();
    }
    if ((0, site_admins_1.authFromHeaders)(req))
        return done();
    void reply.code(401).send({ ok: false, error: 'nao_autenticado' });
}
function registerQuizRoutes(app) {
    // Plugin encapsulado: o hook vale só para as rotas do quiz.
    app.register(async (instancia) => {
        instancia.addHook('preHandler', exigirAdminQuiz);
        rotasQuiz(instancia);
    });
}
function rotasQuiz(fastify) {
    fastify.get('/quiz/health', async () => ({ ok: true, service: 'quiz-api' }));
    fastify.get('/api', async () => ({ ok: true, service: 'quiz-api' }));
    fastify.get('/config', async () => ({ ok: true, config: store_1.quizStore.getConfig() }));
    fastify.post('/config', async (req) => {
        const body = req.body;
        const config = store_1.quizStore.setConfig(body);
        return { ok: true, config };
    });
    fastify.get('/quizzes', async () => ({ ok: true, quizzes: store_1.quizStore.getQuizzes() }));
    fastify.get('/quizzes/:id', async (req) => {
        const quiz = store_1.quizStore.getQuiz(req.params.id);
        if (!quiz)
            return { ok: false, error: 'Quiz não encontrado' };
        return { ok: true, quiz };
    });
    fastify.post('/quizzes', async (req) => {
        const body = req.body;
        const quiz = store_1.quizStore.createQuiz(body);
        return { ok: true, quiz };
    });
    fastify.patch('/quizzes/:id', async (req) => {
        const quiz = store_1.quizStore.patchQuiz(req.params.id, req.body);
        if (!quiz)
            return { ok: false, error: 'Quiz não encontrado' };
        return { ok: true, quiz };
    });
    fastify.delete('/quizzes/:id', async (req) => {
        const ok = store_1.quizStore.deleteQuiz(req.params.id);
        return ok ? { ok: true } : { ok: false, error: 'Quiz não encontrado' };
    });
    fastify.post('/quizzes/:id/questions', async (req) => {
        const quiz = store_1.quizStore.addQuestion(req.params.id, req.body);
        if (!quiz)
            return { ok: false, error: 'Quiz não encontrado' };
        return { ok: true, quiz };
    });
    fastify.post('/quizzes/:id/questions/bulk', async (req) => {
        const body = req.body;
        const result = store_1.quizStore.addQuestionsBulk(req.params.id, body.questions ?? []);
        if (!result.quiz)
            return { ok: false, error: 'Quiz não encontrado' };
        return { ok: true, quiz: result.quiz, added: result.added, skipped: result.skipped };
    });
    fastify.put('/quizzes/:id/questions/:questionId', async (req) => {
        const quiz = store_1.quizStore.updateQuestion(req.params.id, req.params.questionId, req.body);
        if (!quiz)
            return { ok: false, error: 'Não encontrado' };
        return { ok: true, quiz };
    });
    fastify.delete('/quizzes/:id/questions/:questionId', async (req) => {
        const quiz = store_1.quizStore.deleteQuestion(req.params.id, req.params.questionId);
        if (!quiz)
            return { ok: false, error: 'Não encontrado' };
        return { ok: true, quiz };
    });
    fastify.get('/status', async () => formatStatusResponse());
    fastify.post('/status', async (req) => {
        store_1.quizStore.setStatus(req.body);
        return { ok: true, status: store_1.quizStore.getStatus() };
    });
    fastify.delete('/status', async () => {
        store_1.quizStore.setStatus(null);
        return { ok: true };
    });
}
