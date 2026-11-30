"use strict";
/**
 * Rotas públicas das competições para o site (sem IDs do Discord):
 *   GET /api/temporada/divisoes          Séries A, B e C do mês
 *   GET /api/temporada/copa              chaveamento da copa atual (ou da última)
 *   GET /api/temporada/reis              últimos reis da rodada
 *   GET /api/temporada/liga/:codigo      ranking de uma liga (quem tem o código vê)
 *   GET /api/temporada/comparar?a=&b=    cara a cara entre dois perfis públicos
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerTemporadaRoutes = registerTemporadaRoutes;
const C = require("../../services/comunidade");
const V = require("../../services/visuais");
const K = require("../../services/competicoes");
const A = require("../../services/analise");
const estatisticas_1 = require("../../services/estatisticas");
const logger_1 = require("../../utils/logger");

const cache = new Map();
async function comCache(chave, ms, fn) {
    const c = cache.get(chave);
    if (c && c.exp > Date.now())
        return c.v;
    const v = await fn();
    cache.set(chave, { v, exp: Date.now() + ms });
    if (cache.size > 500)
        cache.delete(cache.keys().next().value);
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
/** Troca IDs por nome, foto, link do perfil (se público) e selo. */
async function pessoas(ids) {
    const lista = [...new Set(ids.filter(Boolean))];
    const p = await (0, estatisticas_1.resolverPessoas)(lista, 64);
    const slugs = C.slugsPublicos();
    const selos = V.selos();
    return (id) => {
        if (!id)
            return null;
        const x = p(id, (0, estatisticas_1.nomeReserva)(id));
        return { nome: x.nome, avatar: x.avatar ?? null, slug: slugs.get(id) ?? null, selo: selos.get(id) ?? null };
    };
}
function registerTemporadaRoutes(fastify) {
    rota(fastify, '/api/temporada/divisoes', 120, () => comCache('divisoes', 2 * 60_000, async () => {
        const r = K.resumoDivisoes();
        const pe = await pessoas(r.divisoes.flatMap((d) => d.tabela.map((l) => l.userId)));
        return {
            ok: true, mes: r.mes, nomeMes: r.nomeMes,
            divisoes: r.divisoes.map((d) => ({ ...d, tabela: d.tabela.map(({ userId, ...l }) => ({ ...l, pessoa: pe(userId) })) })),
        };
    }));
    rota(fastify, '/api/temporada/copa', 60, () => comCache('copa', 60_000, async () => {
        const c = K.chaveamento();
        if (!c)
            return { ok: true, copa: null };
        const ids = [...c.inscritos, c.copa.campeao_id, c.copa.vice_id];
        const pe = await pessoas(ids);
        return {
            ok: true,
            copa: { nome: c.copa.nome, status: c.copa.status, vagas: c.copa.vagas, premio: c.copa.premio, inscritos: c.inscritos.length, campeao: pe(c.copa.campeao_id), vice: pe(c.copa.vice_id) },
            fases: c.fases.map((f) => ({
                nome: f.nome,
                jogos: f.jogos.map((j) => ({
                    a: pe(j.a_id), b: pe(j.b_id), rodada: j.numero_rodada ?? null,
                    pontosA: j.pontos_a ?? j.parcialA ?? null, pontosB: j.pontos_b ?? j.parcialB ?? null,
                    decidido: !!j.vencedor_id, venceu: j.vencedor_id ? (j.vencedor_id === j.a_id ? 'a' : 'b') : null, folga: !j.b_id,
                })),
            })),
        };
    }));
    rota(fastify, '/api/temporada/reis', 300, () => comCache('reis', 5 * 60_000, async () => {
        const h = V.historicoReis(10);
        const pe = await pessoas(h.flatMap((r) => r.ids));
        return { ok: true, reis: h.map((r) => ({ numero: r.numero, pontos: r.pontos, pessoas: r.ids.map(pe) })) };
    }));
    rota(fastify, '/api/temporada/liga/:codigo', 120, async (request) => {
        const codigo = String(request.params.codigo ?? '').toUpperCase();
        if (!/^[A-Z0-9]{6}$/.test(codigo))
            return null;
        return comCache(`liga:${codigo}`, 2 * 60_000, async () => {
            const l = C.getLiga(codigo);
            if (!l)
                return null;
            const rk = C.rankingLiga(l.id, l.desde_rodada_id);
            const pe = await pessoas(rk.map((r) => r.id));
            return { ok: true, nome: l.nome, codigo: l.codigo, membros: rk.length, criadaEm: l.criada_em, ranking: rk.map(({ id, ...r }, i) => ({ posicao: i + 1, ...r, pessoa: pe(id) })) };
        });
    });
    rota(fastify, '/api/temporada/comparar', 120, async (request) => {
        const a = String(request.query?.a ?? '').toLowerCase().slice(0, 40);
        const b = String(request.query?.b ?? '').toLowerCase().slice(0, 40);
        if (!/^[a-z0-9-]+$/.test(a) || !/^[a-z0-9-]+$/.test(b) || a === b)
            return null;
        return comCache(`cmp:${a}:${b}`, 2 * 60_000, async () => {
            const ua = C.userIdPorSlug(a);
            const ub = C.userIdPorSlug(b);
            if (!ua || !ub)
                return null;
            const pe = await pessoas([ua, ub]);
            const c = A.comparar(ua, ub);
            return { ok: true, ...c, a: { ...pe(ua), ...c.a }, b: { ...pe(ub), ...c.b } };
        });
    });
}
