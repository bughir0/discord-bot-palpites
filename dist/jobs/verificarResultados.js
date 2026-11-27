"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startResultadosJob = startResultadosJob;
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../config");
const apiFutebol_1 = require("../services/apiFutebol");
const configService_1 = require("../services/configService");
const maintenanceMode_1 = require("../services/maintenanceMode");
const pontuacao_1 = require("../services/pontuacao");
const publicarResultados_1 = require("../services/publicarResultados");
const rodadaService_1 = require("../services/rodadaService");
const logger_1 = require("../utils/logger");
async function publicarSeFinalizada(client, rodada, config) {
    if (rodada.status !== 'finalizada' ||
        rodada.resultados_publicados ||
        !config.notificar_resultados) {
        return false;
    }
    try {
        const { canalId, partidasPublicadas } = await (0, publicarResultados_1.publicarResultadosRodada)(client, rodada, config);
        logger_1.log.info(`Rodada ${rodada.numero_rodada}: ${partidasPublicadas} resultado(s) publicado(s) em <#${canalId}>.`);
        return true;
    }
    catch (error) {
        logger_1.log.error(`Erro ao publicar rodada ${rodada.id}:`, error);
        return false;
    }
}
async function verificarResultados(client) {
    if ((0, maintenanceMode_1.isMaintenanceActive)())
        return;
    if ((0, apiFutebol_1.isApiQuotaExhausted)()) {
        logger_1.log.once('api-quota-resultados', 60 * 60_000, 'warn', 'Cota diária da API esgotada — verificação de resultados pausada.');
        return;
    }
    const rodadas = rodadaService_1.rodadaService.getRodadasAtivas();
    if (rodadas.length === 0)
        return;
    let acaoRealizada = false;
    const resumos = [];
    for (const rodada of rodadas) {
        const config = configService_1.configService.getOrCreate(rodada.guild_id);
        if (!config.auto_verificar)
            continue;
        const snapshot = rodadaService_1.rodadaService.getRodadaById(rodada.id);
        if (snapshot && (await publicarSeFinalizada(client, snapshot, config))) {
            acaoRealizada = true;
            resumos.push(`rodada ${rodada.numero_rodada} publicada`);
            continue;
        }
        const pendentes = rodadaService_1.rodadaService.getPartidasRodada(rodada.id).filter((p) => !p.processada);
        const elegiveis = pendentes.filter((p) => (0, pontuacao_1.partidaProntaParaVerificar)(p.data_realizacao_iso));
        if (elegiveis.length === 0)
            continue;
        try {
            const { partidasFinalizadas } = await rodadaService_1.rodadaService.verificarResultadosRodada(rodada.id);
            const rodadaAtualizada = rodadaService_1.rodadaService.getRodadaById(rodada.id);
            if (partidasFinalizadas === 0)
                continue;
            acaoRealizada = true;
            const progresso = rodadaService_1.rodadaService.contarProgressoRodada(rodada.id);
            if (!rodadaAtualizada) {
                resumos.push(`rodada ${rodada.numero_rodada}: ${partidasFinalizadas} jogo(s)`);
                continue;
            }
            if (rodadaAtualizada.status !== 'finalizada') {
                resumos.push(`rodada ${rodada.numero_rodada}: ${partidasFinalizadas} jogo(s) · ${progresso.processados}/${progresso.total}`);
                continue;
            }
            if (await publicarSeFinalizada(client, rodadaAtualizada, config)) {
                resumos.push(`rodada ${rodada.numero_rodada} finalizada e publicada`);
            }
        }
        catch (error) {
            if (error instanceof apiFutebol_1.ApiFutebolError && error.status === 429)
                return;
            logger_1.log.error(`Erro ao verificar rodada ${rodada.id}:`, error);
            acaoRealizada = true;
        }
    }
    logger_1.log.jobResult('Verificação resultados', acaoRealizada, resumos.join(' · ') || 'nenhuma alteração');
}
function startResultadosJob(client) {
    client.once('clientReady', () => {
        void verificarResultados(client);
    });
    node_cron_1.default.schedule(config_1.env.verificarResultadosCron, () => {
        void verificarResultados(client);
    });
    logger_1.log.info(`Job de resultados agendado (cron: ${config_1.env.verificarResultadosCron})`);
}
