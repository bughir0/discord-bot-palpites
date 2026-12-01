"use strict";
/**
 * Palpites pelo site — mesma regra dos botões do Discord.
 *
 * GET  /palpites               → página (web/palpites.html)
 * GET  /api/palpites/config    → client id do Discord para o login (OAuth2 implicit, scope identify)
 * GET  /api/palpites/estado    → rodada aberta, jogos, saldos e palpites do usuário   (Bearer token Discord)
 * POST /api/palpites           → registra palpite { modo, rodadaId, partidaId, mandante, visitante, valor }
 *
 * modo: 'chz' (Palpito CHZ/Fan Token) · 'pimentinhas' (Palpito Pimentinhas) · 'gratis' (Palpito Grátis)
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerPalpitesWebRoutes = registerPalpitesWebRoutes;
exports._interno = { montarContaChz: (...x) => montarContaChz(...x) };
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const config_1 = require("../../config");
const discord_client_1 = require("../discord-client");
const rodadaService_1 = require("../../services/rodadaService");
const configService_1 = require("../../services/configService");
const pontuacao_1 = require("../../services/pontuacao");
const apostas_1 = require("../../services/apostas");
const points_store_1 = require("../../modules/points/store");
const chz_store_1 = require("../../modules/chz/store");
const chz_bets_1 = require("../../modules/chz/bets");
const chz_amount_1 = require("../../modules/chz/amount");
const logger_1 = require("../../utils/logger");
const verify_1 = require("../../modules/wallets/verify");
const database_1 = require("../../db/database");
const PAGE_PATH = node_path_1.default.resolve(__dirname, '../../../web/palpites.html');
const SITE_DIR = node_path_1.default.resolve(__dirname, '../../../web/site');
const TIPOS = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.txt': 'text/plain; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
};
const TOKEN_TTL_MS = 10 * 60 * 1000;
const MEMBER_TTL_MS = 10 * 60 * 1000;
/** token → { user, exp } — evita bater no /users/@me do Discord a cada request */
const tokenCache = new Map();
/** userId → { ok, exp } */
const memberCache = new Map();
function limparCaches() {
    const now = Date.now();
    for (const [k, v] of tokenCache)
        if (v.exp < now)
            tokenCache.delete(k);
    for (const [k, v] of memberCache)
        if (v.exp < now)
            memberCache.delete(k);
}
setInterval(limparCaches, 5 * 60 * 1000).unref();
class HttpError extends Error {
    constructor(status, code, message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}
function limparMarkdown(texto) {
    return String(texto ?? '').replace(/\*\*/g, '').replace(/`/g, '');
}
async function usuarioDoToken(request) {
    const header = String(request.headers.authorization ?? '');
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || token.length > 200)
        throw new HttpError(401, 'nao_autenticado', 'Entre com o Discord para palpitar.');
    const cached = tokenCache.get(token);
    if (cached && cached.exp > Date.now())
        return cached.user;
    let res;
    try {
        // /oauth2/@me diz para qual aplicativo o token foi emitido: só aceitamos tokens do Palpito.
        res = await fetch('https://discord.com/api/v10/oauth2/@me', {
            headers: { Authorization: `Bearer ${token}` },
        });
    }
    catch {
        throw new HttpError(502, 'discord_indisponivel', 'Não foi possível falar com o Discord. Tente de novo.');
    }
    if (!res.ok)
        throw new HttpError(401, 'token_invalido', 'Sua sessão expirou. Entre com o Discord de novo.');
    const info = await res.json();
    if (String(info?.application?.id ?? '') !== String(config_1.env.discordClientId) || !info?.user?.id) {
        throw new HttpError(401, 'token_de_outro_app', 'Login inválido. Entre de novo pelo botão do site.');
    }
    const raw = info.user;
    const user = {
        id: String(raw.id),
        username: String(raw.username),
        displayName: String(raw.global_name ?? raw.username),
        avatar: raw.avatar
            ? `https://cdn.discordapp.com/avatars/${raw.id}/${raw.avatar}.png?size=64`
            : null,
    };
    const expiraToken = info.expires ? new Date(info.expires).getTime() : Infinity;
    tokenCache.set(token, { user, exp: Math.min(Date.now() + TOKEN_TTL_MS, expiraToken) });
    return user;
}
/** Limite simples por usuário/IP: evita abuso da API (e do /oauth2/@me do Discord). */
const LIMITE_JANELA_MS = 60 * 1000;
const limites = new Map();
function limitar(chave, max) {
    const agora = Date.now();
    const atual = limites.get(chave);
    if (!atual || atual.desde + LIMITE_JANELA_MS < agora) {
        limites.set(chave, { desde: agora, total: 1 });
        return;
    }
    atual.total++;
    if (atual.total > max)
        throw new HttpError(429, 'muitas_requisicoes', 'Muitas tentativas seguidas. Espere um minuto.');
}
setInterval(() => {
    const limite = Date.now() - LIMITE_JANELA_MS;
    for (const [k, v] of limites)
        if (v.desde < limite)
            limites.delete(k);
}, LIMITE_JANELA_MS).unref();
/**
 * Liga pública: qualquer conta do Discord com pelo menos 7 dias palpita pelo site (Grátis e Pimentinhas).
 * CHZ e carteira (`oficial = true`) continuam exigindo ser membro do servidor oficial.
 */
async function exigirMembro(userId, oficial = false) {
    if (!oficial) {
        if (require("../../services/antifraude").idadeDias(userId) < 7)
            throw new HttpError(403, 'conta_nova', 'Sua conta do Discord precisa ter pelo menos 7 dias para palpitar.');
        return;
    }
    const guildId = require("../../services/liga").chzId();
    if (!guildId)
        throw new HttpError(503, 'guild_nao_configurado', 'Servidor do CHZ não configurado no bot (/dono chz).');
    const cached = memberCache.get(userId);
    if (cached && cached.exp > Date.now()) {
        if (!cached.ok)
            throw new HttpError(403, 'nao_membro', 'CHZ/Fan Token é só para membros do servidor do CHZ do Palpito.');
        return;
    }
    const client = (0, discord_client_1.getHttpDiscordClient)();
    if (!client?.isReady())
        throw new HttpError(503, 'bot_nao_pronto', 'O bot está iniciando. Tente em alguns segundos.');
    let ok = false;
    try {
        const guild = await client.guilds.fetch(guildId);
        await guild.members.fetch(userId);
        ok = true;
    }
    catch {
        ok = false;
    }
    memberCache.set(userId, { ok, exp: Date.now() + MEMBER_TTL_MS });
    if (!ok)
        throw new HttpError(403, 'nao_membro', 'CHZ/Fan Token é só para membros do servidor do CHZ do Palpito.');
}
function montarEstado(user) {
    const guildId = config_1.env.discordGuildId;
    const config = configService_1.configService.getOrCreate(guildId);
    const mult = configService_1.configService.getApostaMultipliers(config);
    const chzConfig = chz_store_1.getConfig();
    const chzSaldo = chz_store_1.getBalance(user.id);
    const rodada = rodadaService_1.rodadaService.getRodadaAberta(guildId);
    const base = {
        ok: true,
        user,
        regras: {
            pontosExato: config.pontos_exato,
            pontosVencedor: config.pontos_vencedor,
            multExato: mult.exato,
            multVencedor: mult.vencedor,
            apostaMin: config_1.env.apostaMin,
            apostaMax: config_1.env.apostaMax,
        },
        saldoPts: (0, points_store_1.getSaldo)(user.id),
        chz: {
            enabled: Boolean(chzConfig.enabled),
            saldo: (0, chz_amount_1.formatChz)(chzSaldo),
            saldoLabel: (0, chz_amount_1.formatChzLabel)(chzSaldo),
            min: (0, chz_amount_1.formatChz)(chzConfig.bet_min_wei),
            max: (0, chz_amount_1.formatChz)(chzConfig.bet_max_wei),
            multExato: chzConfig.mult_exato,
            multVencedor: chzConfig.mult_vencedor,
        },
        rodada: null,
        partidas: [],
    };
    if (!rodada)
        return base;
    const palpites = new Map(rodadaService_1.rodadaService.getPalpitesUsuario(rodada.id, user.id).map((p) => [p.partida_id, p]));
    const partidas = [...rodadaService_1.rodadaService.getPartidasRodada(rodada.id)]
        .sort((a, b) => (a.data_realizacao_iso ?? '').localeCompare(b.data_realizacao_iso ?? ''))
        .map((p) => {
        const palpite = palpites.get(p.partida_id);
        const bet = chz_bets_1.getPendingBet(rodada.id, p.partida_id, user.id);
        return {
            partidaId: p.partida_id,
            mandante: p.time_mandante,
            visitante: p.time_visitante,
            escudoMandante: p.escudo_mandante ?? null,
            escudoVisitante: p.escudo_visitante ?? null,
            dataIso: p.data_realizacao_iso ?? null,
            estadio: p.estadio ?? null,
            aberta: (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada),
            palpite: palpite
                ? {
                    mandante: palpite.palpite_mandante,
                    visitante: palpite.palpite_visitante,
                    aposta: palpite.aposta ?? 0,
                    apostaStatus: palpite.aposta_status ?? null,
                    pontos: palpite.pontos ?? null,
                }
                : null,
            chzBet: bet ? { valor: (0, chz_amount_1.formatChz)(bet.amount_wei), label: (0, chz_amount_1.formatChzLabel)(bet.amount_wei) } : null,
        };
    });
    return { ...base, rodada: { id: rodada.id, numero: rodada.numero_rodada }, partidas };
}
/** Ranking da rodada (aberta ou a mais recente) ou geral: top 20 + a posição de quem pediu. */
function montarRanking(user, tipo) {
    const guildId = config_1.env.discordGuildId;
    let entries;
    let rodada = null;
    if (tipo === 'geral') {
        entries = rodadaService_1.rodadaService.getRankingGeral(guildId);
    }
    else {
        const r = rodadaService_1.rodadaService.getRodadaAberta(guildId)
            ?? (0, database_1.getDb)().prepare(`SELECT * FROM rodadas WHERE guild_id = ? ORDER BY id DESC LIMIT 1`).get(guildId)
            ?? null;
        entries = r ? rodadaService_1.rodadaService.getRankingRodada(r.id) : [];
        rodada = r ? { id: r.id, numero: r.numero_rodada } : null;
    }
    const linha = (e, i) => ({
        posicao: i + 1,
        nome: limparMarkdown(String(e.discord_username ?? 'Torcedor')).slice(0, 40),
        pontos: Number(e.total_pontos ?? 0),
        exatos: Number(e.acertos_exatos ?? 0),
        vencedor: Number(e.acertos_vencedor ?? 0),
        palpites: Number(e.total_palpites ?? 0),
        voce: e.discord_user_id === user.id,
    });
    const todos = entries.map(linha);
    return { ok: true, tipo, rodada, total: todos.length, top: todos.slice(0, 20), voce: todos.find((x) => x.voce) ?? null };
}
/** Dados públicos da rodada para a home do site (sem nada de usuário). Cache curto. */
let publicoCache = null;
function montarPublico() {
    if (publicoCache && publicoCache.exp > Date.now())
        return publicoCache.dados;
    const guildId = config_1.env.discordGuildId;
    const config = configService_1.configService.getOrCreate(guildId);
    const mult = configService_1.configService.getApostaMultipliers(config);
    const chzConfig = chz_store_1.getConfig();
    const r = rodadaService_1.rodadaService.getRodadaAberta(guildId)
        ?? (0, database_1.getDb)().prepare(`SELECT * FROM rodadas WHERE guild_id = ? ORDER BY id DESC LIMIT 1`).get(guildId)
        ?? null;
    let partidas = [];
    let palpites = 0;
    let palpiteiros = 0;
    if (r) {
        partidas = [...rodadaService_1.rodadaService.getPartidasRodada(r.id)]
            .sort((a, b) => (a.data_realizacao_iso ?? '').localeCompare(b.data_realizacao_iso ?? ''))
            .map((p) => ({
            mandante: p.time_mandante,
            visitante: p.time_visitante,
            escudoMandante: p.escudo_mandante ?? null,
            escudoVisitante: p.escudo_visitante ?? null,
            dataIso: p.data_realizacao_iso ?? null,
            estadio: p.estadio ?? null,
            aberta: (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada),
            placar: p.processada && p.placar_mandante != null && p.placar_visitante != null
                ? { mandante: Number(p.placar_mandante), visitante: Number(p.placar_visitante) }
                : null,
        }));
        const c = (0, database_1.getDb)().prepare(`SELECT COUNT(*) AS n, COUNT(DISTINCT discord_user_id) AS u FROM palpites WHERE rodada_id = ?`).get(r.id);
        palpites = Number(c?.n ?? 0);
        palpiteiros = Number(c?.u ?? 0);
    }
    const dados = {
        ok: true,
        rodada: r ? { numero: r.numero_rodada, aberta: r.status === 'aberta' } : null,
        palpites,
        palpiteiros,
        regras: {
            pontosExato: config.pontos_exato,
            pontosVencedor: config.pontos_vencedor,
            multExato: mult.exato,
            multVencedor: mult.vencedor,
        },
        chz: {
            enabled: Boolean(chzConfig.enabled),
            multExato: chzConfig.mult_exato,
            multVencedor: chzConfig.mult_vencedor,
            min: (0, chz_amount_1.formatChz)(chzConfig.bet_min_wei),
            rede: config_1.env.chzNetworkName,
        },
        partidas,
    };
    publicoCache = { dados, exp: Date.now() + 60 * 1000 };
    return dados;
}
const chz_service = () => require("../../modules/chz/service");
/** Tudo da conta CHZ de um membro para o site: saldo, endereço de depósito, limites e histórico. */
function montarContaChz(user) {
    const S = chz_store_1;
    const A = chz_amount_1;
    const config = S.getConfig();
    const nomes = new Map();
    const nomeJogo = (rodadaId, partidaId) => {
        const k = `${rodadaId}:${partidaId}`;
        if (!nomes.has(k)) {
            const p = (0, database_1.getDb)().prepare(`SELECT time_mandante, time_visitante FROM partidas_rodada WHERE rodada_id = ? AND partida_id = ?`).get(rodadaId, partidaId);
            nomes.set(k, p ? `${p.time_mandante} x ${p.time_visitante}` : `Jogo ${partidaId}`);
        }
        return nomes.get(k);
    };
    return {
        ok: true,
        ativo: Boolean(config.enabled),
        rede: config_1.env.chzNetworkName,
        saldo: A.formatChz(S.getBalance(user.id)),
        saldoLabel: A.formatChzLabel(S.getBalance(user.id)),
        enderecoDeposito: S.depositAddress(config) ?? null,
        depositoMin: A.formatChzLabel(config.min_deposit_wei ?? 0n),
        saqueMin: A.formatChzLabel(config.withdraw_min_wei ?? 0n),
        apostaMin: A.formatChz(config.bet_min_wei),
        apostaMax: A.formatChz(config.bet_max_wei),
        multExato: config.mult_exato,
        multVencedor: config.mult_vencedor,
        carteiras: S.listUserAddresses(user.id),
        saquePendente: S.countPendingWithdrawals(user.id) > 0,
        apostas: chz_bets_1.listUserBets(user.id, 10).map((b) => ({
            id: b.id, jogo: nomeJogo(b.rodada_id, b.partida_id), valor: A.formatChzLabel(b.amount_wei),
            premio: b.payout_wei ? A.formatChzLabel(b.payout_wei) : null, status: b.status, quando: b.created_at ?? null,
        })),
        depositos: S.listUserDeposits(user.id, 5).map((d) => ({
            id: d.id, valor: A.formatChzLabel(d.amount_wei), status: d.status, hash: d.tx_hash, quando: d.created_at ?? null,
        })),
        saques: S.listUserWithdrawals(user.id, 5).map((w) => ({
            id: w.id, valor: A.formatChzLabel(w.amount_wei), status: w.status, destino: w.to_address, hash: w.tx_hash ?? null, nota: w.note ?? null, quando: w.created_at ?? null,
        })),
    };
}
function placarValido(n) {
    return Number.isInteger(n) && n >= 0 && n <= 20;
}
function registrarPalpite(user, body) {
    const guildId = config_1.env.discordGuildId;
    const modo = String(body?.modo ?? '');
    const rodadaId = Number(body?.rodadaId);
    const partidaId = Number(body?.partidaId);
    const mandante = Number(body?.mandante);
    const visitante = Number(body?.visitante);
    if (!['chz', 'pimentinhas', 'gratis'].includes(modo))
        throw new HttpError(400, 'modo_invalido', 'Escolha CHZ/Fan Token, Pimentinhas ou Grátis.');
    if (!placarValido(mandante) || !placarValido(visitante))
        throw new HttpError(400, 'placar_invalido', 'Placar inválido. Use números de 0 a 20.');
    const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
    if (!rodada || rodada.guild_id !== guildId || rodada.status !== 'aberta')
        throw new HttpError(409, 'rodada_fechada', 'Esta rodada não está mais aberta.');
    if (modo === 'gratis') {
        rodadaService_1.rodadaService.salvarPalpite(rodadaId, partidaId, user.id, user.username, mandante, visitante);
        return;
    }
    if (modo === 'pimentinhas') {
        const valor = Number.parseInt(String(body?.valor ?? '').trim(), 10);
        if (!Number.isInteger(valor) || valor < 1)
            throw new HttpError(400, 'valor_invalido', 'Informe um número inteiro de pimentinhas (pontos).');
        (0, apostas_1.registrarPalpiteComAposta)(rodadaId, partidaId, user.id, user.username, mandante, visitante, valor);
        return;
    }
    let amountWei;
    try {
        amountWei = (0, chz_amount_1.parseChz)(String(body?.valor ?? '').trim());
    }
    catch (error) {
        throw new HttpError(400, 'valor_invalido', error instanceof Error ? error.message : 'Valor em CHZ inválido.');
    }
    if (amountWei <= 0n)
        throw new HttpError(400, 'valor_invalido', 'O valor precisa ser maior que zero.');
    chz_bets_1.registrarPalpiteComChz({ rodadaId, partidaId, userId: user.id, username: user.username, mandante, visitante, amountWei });
}
function responderErro(reply, error) {
    if (error instanceof HttpError) {
        return reply.code(error.status).send({ ok: false, error: error.code, message: limparMarkdown(error.message) });
    }
    if (error instanceof verify_1.WalletVerifyError) {
        return reply.code(400).send({ ok: false, error: 'carteira', message: error.message });
    }
    // Erros de banco/código não vão para o navegador; só as mensagens de regra dos serviços.
    const codigo = String(error?.code ?? '');
    if (!(error instanceof Error) || codigo.startsWith('SQLITE') || error instanceof TypeError || error instanceof RangeError || error instanceof ReferenceError) {
        logger_1.log.error('[site] Erro inesperado:', error);
        return reply.code(500).send({ ok: false, error: 'interno', message: 'Algo deu errado do nosso lado. Tente de novo em instantes.' });
    }
    return reply.code(422).send({ ok: false, error: 'regra', message: limparMarkdown(error.message) });
}
/** PUBLIC_SITE_URL de outro domínio (o site saiu do bot). null quando o site é este mesmo servidor. */
function siteExterno(request) {
    const url = config_1.env.publicSiteUrl;
    if (!url)
        return null;
    try {
        const alvo = new URL(url);
        const host = String(request.headers['x-forwarded-host'] ?? request.headers.host ?? '').split(',')[0].trim().toLowerCase();
        return alvo.host.toLowerCase() === host ? null : alvo.origin;
    }
    catch {
        return null;
    }
}
function registerPalpitesWebRoutes(fastify) {
    fastify.get('/', async (request, reply) => reply.redirect(siteExterno(request) ? `${siteExterno(request)}/palpites` : '/palpites'));
    // Site novo (Next.js exportado em web/site). Se não existir, usa a página antiga (web/palpites.html).
    const servirSite = async (request, reply) => {
        const bruto = String(request.params?.['*'] ?? '');
        // Site principal em outro domínio (ex.: Vercel): a página daqui manda para lá, mantendo ?aba=...
        const externo = siteExterno(request);
        if (externo && (!bruto || bruto === '/')) {
            const consulta = request.url.includes('?') ? request.url.slice(request.url.indexOf('?')) : '';
            return reply.redirect(`${externo}/palpites${consulta}`);
        }
        if (node_fs_1.default.existsSync(SITE_DIR)) {
            let rel = bruto.split('?')[0];
            if (!rel || rel === '/')
                rel = 'index.html';
            const alvo = node_path_1.default.resolve(SITE_DIR, rel);
            // Impede sair da pasta do site (../).
            if (!alvo.startsWith(SITE_DIR + node_path_1.default.sep) && alvo !== SITE_DIR) {
                return reply.code(403).send('Proibido');
            }
            const candidatos = [alvo, `${alvo}.html`, node_path_1.default.join(alvo, 'index.html')];
            const arquivo = candidatos.find((c) => {
                try {
                    return node_fs_1.default.statSync(c).isFile();
                }
                catch {
                    return false;
                }
            });
            if (!arquivo) {
                return reply.code(404).type('text/plain; charset=utf-8').send('Página não encontrada.');
            }
            const ext = node_path_1.default.extname(arquivo).toLowerCase();
            const estatico = arquivo.includes(`${node_path_1.default.sep}_next${node_path_1.default.sep}static${node_path_1.default.sep}`);
            return reply
                .header('Cache-Control', estatico ? 'public, max-age=31536000, immutable' : 'no-cache')
                .header('X-Frame-Options', 'DENY')
                .header('X-Content-Type-Options', 'nosniff')
                .header('Referrer-Policy', 'no-referrer')
                .type(TIPOS[ext] ?? 'application/octet-stream')
                .send(node_fs_1.default.readFileSync(arquivo));
        }
        if (bruto && bruto !== '/')
            return reply.code(404).send('Página não encontrada.');
        try {
            const corpo = node_fs_1.default.readFileSync(PAGE_PATH, 'utf8');
            const html = /^\s*<!doctype/i.test(corpo) ? corpo : `<!doctype html>\n<html lang="pt-BR">\n<head>\n${corpo}`;
            return reply
                .header('Cache-Control', 'no-cache')
                .header('X-Frame-Options', 'DENY')
                .header('Referrer-Policy', 'no-referrer')
                .type('text/html; charset=utf-8')
                .send(html);
        }
        catch (error) {
            logger_1.log.error('Página de palpites ausente:', error);
            return reply.code(500).send('Página de palpites não encontrada.');
        }
    };
    fastify.get('/palpites', servirSite);
    fastify.get('/palpites/*', servirSite);
    // Convite do bot (liga pública): permissões para publicar a rodada, dar cargos e abrir tickets.
    fastify.get('/api/convite', async (request, reply) => {
        reply.header('cache-control', 'public, max-age=3600');
        const p = new URLSearchParams({ client_id: String(config_1.env.discordClientId), permissions: '268823632', scope: 'bot applications.commands' });
        let servidores = null;
        try {
            servidores = require("../../services/liga").servidoresAtivos().length;
        }
        catch { /* sem tabela */ }
        return { ok: true, url: `https://discord.com/oauth2/authorize?${p.toString()}`, servidores };
    });
    fastify.get('/api/palpites/config', async () => ({
        ok: true,
        clientId: config_1.env.discordClientId,
    }));
    fastify.get('/api/palpites/estado', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:get`, 60);
            const user = await usuarioDoToken(request);
            await exigirMembro(user.id);
            return montarEstado(user);
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.post('/api/palpites', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:post`, 40);
            const user = await usuarioDoToken(request);
            limitar(`user:${user.id}:post`, 20);
            await exigirMembro(user.id, request.body?.modo === 'chz');
            registrarPalpite(user, request.body ?? {});
            logger_1.log.info(`[site] palpite ${request.body?.modo} · ${user.id} · rodada ${request.body?.rodadaId} partida ${request.body?.partidaId}`);
            return montarEstado(user);
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    // Notificações no celular (Web Push) de quem entrou com o Discord no site.
    fastify.get('/api/push/chave', async (request, reply) => {
        const chave = require("../../services/push").chavePublica();
        if (!chave)
            return reply.code(503).send({ ok: false, error: 'push_indisponivel', message: 'Notificações indisponíveis agora.' });
        return { ok: true, chave };
    });
    fastify.post('/api/push/inscrever', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:push`, 20);
            const user = await usuarioDoToken(request);
            await exigirMembro(user.id);
            try {
                require("../../services/push").inscrever(user.id, request.body?.inscricao);
            }
            catch (e) {
                throw new HttpError(400, 'inscricao_invalida', e.message);
            }
            return { ok: true };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.post('/api/push/sair', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:push`, 20);
            const user = await usuarioDoToken(request);
            require("../../services/push").sair(user.id, request.body?.endpoint ?? '');
            return { ok: true };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.get('/api/palpites/publico', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:pub`, 60);
            reply.header('Cache-Control', 'public, max-age=60');
            return montarPublico();
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.get('/api/palpites/ranking', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:get`, 60);
            const user = await usuarioDoToken(request);
            await exigirMembro(user.id);
            const tipo = request.query?.tipo === 'geral' ? 'geral' : 'rodada';
            return montarRanking(user, tipo);
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    /* ---------- Minha carteira: verificação por assinatura ---------- */
    fastify.get('/api/carteira', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:get`, 60);
            const user = await usuarioDoToken(request);
            await exigirMembro(user.id, true);
            return { ok: true, carteiras: (0, verify_1.listarCarteiras)(user.id) };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.post('/api/carteira/desafio', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:post`, 40);
            const user = await usuarioDoToken(request);
            limitar(`user:${user.id}:carteira`, 10);
            await exigirMembro(user.id, true);
            return { ok: true, ...(0, verify_1.criarDesafio)(user, request.body?.address) };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.post('/api/carteira/verificar', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:post`, 40);
            const user = await usuarioDoToken(request);
            limitar(`user:${user.id}:carteira`, 10);
            await exigirMembro(user.id, true);
            const r = (0, verify_1.verificarAssinatura)(user, request.body?.address, request.body?.signature);
            logger_1.log.info(`[site] carteira verificada por ${user.id}` + (r.removidosDeOutros.length ? ` (removida de ${r.removidosDeOutros.length} outro(s) perfil(is))` : ''));
            return { ok: true, carteiras: (0, verify_1.listarCarteiras)(user.id) };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    /* ---------- Conta CHZ: saldo, depósito, saque e histórico (o CHZ fica só no site) ---------- */
    fastify.get('/api/chz', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:get`, 60);
            const user = await usuarioDoToken(request);
            await exigirMembro(user.id, true);
            return montarContaChz(user);
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.post('/api/chz/confirmar', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:post`, 40);
            const user = await usuarioDoToken(request);
            limitar(`user:${user.id}:chz`, 10);
            await exigirMembro(user.id, true);
            const client = (0, discord_client_1.getHttpDiscordClient)();
            const r = await chz_service().confirmByHash(client, { hash: String(request.body?.hash ?? '').trim(), userId: user.id });
            logger_1.log.info(`[site] depósito CHZ confirmado por ${user.id}`);
            return { ...montarContaChz(user), creditado: (0, chz_amount_1.formatChzLabel)(r.amount ?? 0n) };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.post('/api/chz/sacar', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:post`, 40);
            const user = await usuarioDoToken(request);
            limitar(`user:${user.id}:chz`, 10);
            await exigirMembro(user.id, true);
            let amountWei;
            try {
                amountWei = (0, chz_amount_1.parseChz)(String(request.body?.valor ?? '').trim());
            }
            catch (error) {
                throw new HttpError(400, 'valor_invalido', error instanceof Error ? error.message : 'Valor em CHZ inválido.');
            }
            if (amountWei <= 0n)
                throw new HttpError(400, 'valor_invalido', 'O valor precisa ser maior que zero.');
            const client = (0, discord_client_1.getHttpDiscordClient)();
            const w = await chz_service().requestWithdrawal(client, { userId: user.id, username: user.username, amountWei, address: String(request.body?.endereco ?? '').trim() || null });
            logger_1.log.info(`[site] saque CHZ #${w.id} pedido por ${user.id}`);
            return { ...montarContaChz(user), saque: w.id };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });
    fastify.post('/api/carteira/remover', async (request, reply) => {
        try {
            limitar(`ip:${request.ip}:post`, 40);
            const user = await usuarioDoToken(request);
            await exigirMembro(user.id, true);
            (0, verify_1.removerCarteira)(user.id, request.body?.address);
            return { ok: true, carteiras: (0, verify_1.listarCarteiras)(user.id) };
        }
        catch (error) {
            return responderErro(reply, error);
        }
    });

}
