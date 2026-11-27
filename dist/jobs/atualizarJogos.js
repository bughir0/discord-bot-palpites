"use strict";
/**
 * Atualiza data/horário/status dos jogos que ainda vão acontecer.
 *
 * Sem isso, um jogo antecipado pela CBF continuava "aberto" no bot até o horário
 * antigo, e dava para palpitar com a partida em andamento. Também anula jogos
 * adiados/cancelados (devolvendo Pimentinhas e CHZ) para a rodada poder fechar.
 *
 * Custo: 1 chamada por rodada ativa com jogo futuro, a cada execução (padrão: de hora em hora).
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAtualizarJogosJob = startAtualizarJogosJob;
exports.atualizarJogos = atualizarJogos;
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../config");
const apiFutebol_1 = require("../services/apiFutebol");
const maintenanceMode_1 = require("../services/maintenanceMode");
const rodadaService_1 = require("../services/rodadaService");
const logger_1 = require("../utils/logger");
let rodando = false;
async function atualizarJogos() {
    if (rodando || (0, maintenanceMode_1.isMaintenanceActive)() || (0, apiFutebol_1.isApiQuotaExhausted)())
        return;
    rodando = true;
    try {
        const agora = Date.now();
        for (const rodada of rodadaService_1.rodadaService.getRodadasAtivas()) {
            const temJogoFuturo = rodadaService_1.rodadaService.getPartidasRodada(rodada.id).some((p) => {
                if (p.processada)
                    return false;
                const t = p.data_realizacao_iso ? new Date(p.data_realizacao_iso).getTime() : NaN;
                return Number.isNaN(t) || t > agora;
            });
            if (!temJogoFuturo)
                continue;
            try {
                const { atualizadas, anuladas } = await rodadaService_1.rodadaService.atualizarPartidasRodada(rodada.id);
                if (atualizadas || anuladas) {
                    logger_1.log.info(`[jogos] Rodada ${rodada.numero_rodada}: ${atualizadas} jogo(s) com data/status atualizados, ${anuladas} anulado(s).`);
                }
            }
            catch (error) {
                if (error instanceof apiFutebol_1.ApiFutebolError && error.status === 429)
                    return;
                logger_1.log.error(`[jogos] Erro ao atualizar rodada ${rodada.id}:`, error);
            }
        }
    }
    finally {
        rodando = false;
    }
}
function startAtualizarJogosJob(client) {
    client.once('clientReady', () => {
        void atualizarJogos();
    });
    node_cron_1.default.schedule(config_1.env.atualizarJogosCron, () => {
        void atualizarJogos();
    }, { timezone: 'America/Sao_Paulo' });
    logger_1.log.info(`Job de atualização de jogos agendado (cron: ${config_1.env.atualizarJogosCron})`);
}
