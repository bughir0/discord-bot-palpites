"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAbrirRodadaJob = startAbrirRodadaJob;
exports.tentarAbrirRodadaGuild = tentarAbrirRodadaGuild;
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../config");
const apiFutebol_1 = require("../services/apiFutebol");
const configService_1 = require("../services/configService");
const maintenanceMode_1 = require("../services/maintenanceMode");
const publicarRodada_1 = require("../services/publicarRodada");
const rodadaService_1 = require("../services/rodadaService");
const logger_1 = require("../utils/logger");
async function tentarAbrirRodadas(client) {
    if ((0, maintenanceMode_1.isMaintenanceActive)())
        return;
    if ((0, apiFutebol_1.isApiQuotaExhausted)()) {
        logger_1.log.once('api-quota-abrir', 60 * 60_000, 'warn', 'Cota diária da API esgotada — abertura automática pausada.');
        return;
    }
    const guilds = configService_1.configService.listAutoAbrirGuilds();
    if (guilds.length === 0)
        return;
    let acaoRealizada = false;
    const resumos = [];
    for (const config of guilds) {
        try {
            const resultado = await tentarAbrirRodadaGuild(client, config.guild_id);
            if (resultado) {
                acaoRealizada = true;
                resumos.push(resultado);
            }
        }
        catch (error) {
            if (error instanceof apiFutebol_1.ApiFutebolError && error.status === 429)
                return;
            logger_1.log.error(`Erro ao abrir rodada (${config.guild_id}):`, error);
            acaoRealizada = true;
        }
    }
    logger_1.log.jobResult('Abrir rodada', acaoRealizada, resumos.join(' · ') || 'nenhuma alteração');
}
async function tentarAbrirRodadaGuild(client, guildId) {
    const config = configService_1.configService.getOrCreate(guildId);
    if (!config.auto_abrir_rodada || !config.canal_palpites_id)
        return null;
    const resultado = await rodadaService_1.rodadaService.detectarProximaRodadaAbertaApi(guildId, config.campeonato_id);
    const rodadaEncerrada = resultado.rodadaEncerrada ?? null;
    if (rodadaEncerrada) {
        await (0, publicarRodada_1.marcarRodadaFechadaNoCanal)(client, rodadaEncerrada, config);
    }
    switch (resultado.tipo) {
        case 'abrir': {
            const canalId = config.canal_palpites_id;
            const { rodada, partidas, encerradaAnterior } = await rodadaService_1.rodadaService.abrirRodada(guildId, canalId, resultado.numero, config.campeonato_id, resultado.rodadaApi);
            if (encerradaAnterior) {
                await (0, publicarRodada_1.marcarRodadaFechadaNoCanal)(client, encerradaAnterior, config);
            }
            await (0, publicarRodada_1.publicarEmbedRodada)(client, rodada, partidas, config, canalId);
            const extra = resultado.encerradaAtrasada
                ? ` (encerrou a ${resultado.encerradaAtrasada}ª atrasada)`
                : '';
            logger_1.log.success(`Servidor ${guildId}: rodada ${resultado.numero} aberta em <#${canalId}> (${partidas.length} jogos)${extra}.`);
            return `guild ${guildId}: rodada ${resultado.numero} aberta`;
        }
        case 'ja_em_andamento':
            logger_1.log.once(`abrir-skip-${guildId}`, 6 * 60 * 60_000, 'info', `Abrir rodada: ${resultado.numero}ª ainda ${resultado.status} com jogos abertos (API ${resultado.apiAtual ?? '?'}ª).`);
            return null;
        case 'aguardar':
            logger_1.log.once(`abrir-wait-${guildId}`, 6 * 60 * 60_000, 'info', `Abrir rodada: API na ${resultado.apiAtual ?? '?'}ª, sem jogos agendados até a ${resultado.tentou}ª.`);
            return null;
        case 'erro':
            logger_1.log.warn(`[abrir-rodada] ${guildId}: ${resultado.motivo}`);
            return null;
    }
}
function startAbrirRodadaJob(client) {
    client.once('clientReady', () => {
        void tentarAbrirRodadas(client);
    });
    node_cron_1.default.schedule(config_1.env.abrirRodadaCron, () => {
        void tentarAbrirRodadas(client);
    }, { timezone: 'America/Sao_Paulo' });
    logger_1.log.info(`Job abrir rodada agendado (cron: ${config_1.env.abrirRodadaCron})`);
}
