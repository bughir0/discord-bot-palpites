"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_GUILD_CONFIG = exports.API_BASE_URL = exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
function requireEnv(name) {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
    }
    return value;
}
/** Presets de rede CHZ — use CHZ_NETWORK=mainnet|spicy ou sobrescreva cada variável CHZ_* */
const CHZ_NETWORKS = {
    mainnet: {
        key: 'mainnet',
        name: 'Chiliz Chain Mainnet',
        rpcUrl: 'https://rpc.chiliz.com',
        chainId: 88888,
        explorerBaseUrl: 'https://scan.chiliz.com',
        minConfirmations: 12,
    },
    spicy: {
        key: 'spicy',
        name: 'Spicy Testnet',
        rpcUrl: 'https://spicy-rpc.chiliz.com',
        chainId: 88882,
        explorerBaseUrl: 'https://testnet.chiliscan.com',
        minConfirmations: 3,
    },
};
const chzNetworkKey = (process.env.CHZ_NETWORK ?? 'mainnet').trim().toLowerCase();
/** Servidor oficial da liga: o escolhido com /dono (guardado no banco) ou, enquanto ninguém escolheu, DISCORD_GUILD_ID. */
function servidorOficial() {
    try {
        return require("./services/liga").oficialSalvo() ?? process.env.DISCORD_GUILD_ID;
    }
    catch {
        return process.env.DISCORD_GUILD_ID;
    }
}
const chzPreset = CHZ_NETWORKS[chzNetworkKey] ?? CHZ_NETWORKS.mainnet;
exports.env = {
    discordToken: requireEnv('DISCORD_TOKEN'),
    discordClientId: requireEnv('DISCORD_CLIENT_ID'),
    apiFutebolKey: requireEnv('API_FUTEBOL_KEY'),
    campeonatoId: Number(process.env.CAMPEONATO_ID ?? '10'),
    databasePath: process.env.DATABASE_PATH ?? './data/palpites.db',
    /** Cron de verificação de resultados (padrão: a cada 30 min — economiza cota da API) */
    verificarResultadosCron: process.env.VERIFICAR_RESULTADOS_CRON ?? '*/30 * * * *',
    /** Cron para abrir rodada automaticamente (padrão: 8h, 14h e 20h em Brasília) */
    abrirRodadaCron: process.env.ABRIR_RODADA_CRON ?? '0 8,14,20 * * *',
    /** Limite diário de requisições (plano gratuito API Futebol = 100) */
    apiDailyLimit: Number(process.env.API_DAILY_LIMIT ?? '100'),
    /** Cargo marcado ao abrir rodada (pode ser sobrescrito por /config cargo-palpites) */
    palpiteCargoId: process.env.DISCORD_CARGO_PALPITES_ID ?? null,
    /** Porta HTTP. Hosts PaaS (Square Cloud) injetam PORT=80 — tem prioridade sobre BOT_API_PORT. */
    botApiPort: Number(process.env.PORT ?? process.env.BOT_API_PORT ?? '3001'),
    /** Origem permitida no CORS do HTTP server */
    botApiCorsOrigin: process.env.BOT_API_CORS_ORIGIN ?? null,
    /** Canal do ranking semanal de pontos */
    coRankingChannelId: process.env.CO_RANKING_CHANNEL_ID ?? null,
    /** Canal de logs administrativos (eventos, pontos) */
    coLogChannelId: process.env.CO_LOG_CHANNEL_ID ?? null,
    /** Nível mínimo de log (debug | info | warn | error) */
    logLevel: process.env.LOG_LEVEL ?? 'info',
    /** Webhook Discord para logs importantes (fallback quando o terminal da Square Cloud falha) */
    logWebhookUrl: process.env.LOG_WEBHOOK_URL ?? null,
    /** Nível mínimo enviado ao webhook quando LOG_WEBHOOK_MIRROR_CONSOLE=false */
    logWebhookMinLevel: process.env.LOG_WEBHOOK_MIN_LEVEL ?? 'warn',
    /** Espelha no Discord tudo que aparece no terminal (padrão: true) */
    logWebhookMirrorConsole: process.env.LOG_WEBHOOK_MIRROR_CONSOLE !== 'false',
    /** Recompensas automáticas (pontos da comunidade) */
    pointsEnabled: process.env.POINTS_REWARDS_ENABLED !== 'false',
    pointsEventParticipation: Number(process.env.POINTS_EVENT_PARTICIPATION ?? '5'),
    pointsQuizPerCorrect: Number(process.env.POINTS_QUIZ_PER_CORRECT ?? '1'),
    pointsPalpiteExato: Number(process.env.POINTS_PALPITE_EXATO ?? '3'),
    pointsPalpiteVencedor: Number(process.env.POINTS_PALPITE_VENCEDOR ?? '1'),
    /** Multiplicadores de aposta no palpite (placar exato / vencedor) */
    apostaMultExato: Number(process.env.APOSTA_MULT_EXATO ?? '3'),
    apostaMultVencedor: Number(process.env.APOSTA_MULT_VENCEDOR ?? '2'),
    apostaMin: Number(process.env.APOSTA_MIN ?? '1'),
    apostaMax: Number(process.env.APOSTA_MAX ?? '10000'),
    /** Base pública do HTTP server para gerar link do transcript (ex.: https://tickets.seudominio.com) */
    ticketTranscriptBaseUrl: process.env.TICKET_TRANSCRIPT_BASE_URL ?? null,
    /** URL pública do site do bot (ex.: https://palpito-api.squareweb.app) — usada nos links de palpite e verificação de carteira */
    publicSiteUrl: (process.env.PUBLIC_SITE_URL ?? '').trim().replace(/\/+$/, '') || null,
    /** Convite do servidor oficial do Palpito (suporte, novidades e liga). */
    servidorOficialUrl: (process.env.SERVIDOR_OFICIAL_URL ?? '').trim() || 'https://discord.gg/J58UZEQcx2',
    /** Servidor que vira o oficial na primeira vez que o bot liga nele (se ninguém escolheu outro com /dono). */
    servidorOficialId: (process.env.SERVIDOR_OFICIAL_ID ?? '').trim() || '1577105655196819456',
    /** Chave opcional para sistemas externos chamarem a API do quiz (header x-bot-api-key) */
    botApiKey: (process.env.BOT_API_KEY ?? '').trim() || null,
    /** Cargos (IDs separados por vírgula) com acesso ao /chz admin, além de Administrador */
    chzAdminRoleIds: (process.env.CHZ_ADMIN_ROLE_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    /** Cron que atualiza data/status dos jogos abertos (pega remarcação, adiamento e cancelamento) */
    atualizarJogosCron: process.env.ATUALIZAR_JOGOS_CRON ?? '10 * * * *',
    /** ===== CHZ na Chiliz Chain (depósito, aposta e saque em CHZ nativo) ===== */
    /** Rede: mainnet (88888) ou spicy (88882). Sobrescreva CHZ_RPC_URL etc. se precisar. */
    chzNetwork: chzPreset.key,
    chzNetworkName: chzPreset.name,
    chzRpcUrl: process.env.CHZ_RPC_URL ?? chzPreset.rpcUrl,
    chzChainId: Number(process.env.CHZ_CHAIN_ID ?? String(chzPreset.chainId)),
    /** Carteira única que recebe os depósitos (também configurável por /chz admin endereco) */
    chzDepositAddress: (process.env.CHZ_DEPOSIT_ADDRESS ?? '').trim().toLowerCase() || null,
    /** Confirmações exigidas antes de creditar um depósito */
    chzMinConfirmations: Number(process.env.CHZ_MIN_CONFIRMATIONS ?? String(chzPreset.minConfirmations)),
    /** Máximo de blocos lidos por ciclo do watcher (evita estourar RPC público) */
    chzScanBlocksPerCycle: Number(process.env.CHZ_SCAN_BLOCKS_PER_CYCLE ?? '400'),
    chzWatcherCron: process.env.CHZ_WATCHER_CRON ?? '*/2 * * * *',
    chzExplorerBaseUrl: process.env.CHZ_EXPLORER_BASE_URL ?? chzPreset.explorerBaseUrl,
};
Object.defineProperty(exports.env, 'discordGuildId', { get: servidorOficial, enumerable: true });
exports.API_BASE_URL = 'https://api.api-futebol.com.br/v1';
exports.DEFAULT_GUILD_CONFIG = {
    campeonato_id: exports.env.campeonatoId,
    pontos_exato: 3,
    pontos_vencedor: 1,
    cor_embed: '#5B4B8A',
    notificar_resultados: 1,
    auto_verificar: 1,
    auto_abrir_rodada: 0,
    cargo_palpites_id: null,
    canal_season_id: null,
    aposta_mult_exato: exports.env.apostaMultExato,
    aposta_mult_vencedor: exports.env.apostaMultVencedor,
};
