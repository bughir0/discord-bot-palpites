"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicarResultadosRodada = publicarResultadosRodada;
const builders_1 = require("../embeds/builders");
const configService_1 = require("./configService");
const rodadaService_1 = require("./rodadaService");
const database_1 = require("../db/database");
/** Publica um único embed com todos os resultados da rodada (só quando a rodada está completa). */
async function publicarResultadosRodada(client, rodada, config) {
    const canalId = (0, configService_1.getCanalResultados)(config) ?? rodada.channel_id;
    const rodadaAtualizada = rodadaService_1.rodadaService.getRodadaById(rodada.id);
    if (!rodadaAtualizada || rodadaAtualizada.status !== 'finalizada') {
        throw new Error('A rodada ainda não terminou — aguarde todos os jogos serem concluídos.');
    }
    if (rodadaAtualizada.resultados_publicados) {
        return { canalId, partidasPublicadas: 0 };
    }
    const channel = await client.channels.fetch(canalId).catch(() => null);
    if (!channel?.isSendable()) {
        throw new Error('Canal de resultados do Brasileirão inválido. Configure com `/config canal-resultados`.');
    }
    // Reserva a publicação antes de enviar: cron e /resultado juntos não publicam duas vezes.
    const db = (0, database_1.getDb)();
    const reserva = db.prepare('UPDATE rodadas SET resultados_publicados = 1 WHERE id = ? AND resultados_publicados = 0').run(rodada.id);
    if (reserva.changes === 0) {
        return { canalId, partidasPublicadas: 0 };
    }
    // Jogos anulados (adiados/cancelados) não entram no quadro de resultados.
    const partidas = rodadaService_1.rodadaService.getPartidasRodada(rodada.id).filter((p) => p.processada && p.status === 'finalizado');
    const ranking = rodadaService_1.rodadaService.getRankingRodada(rodada.id);
    const { embed, components } = (0, builders_1.buildResultadoRodadaPublicacao)(rodadaAtualizada, partidas, ranking, config);
    try {
        await channel.send({
            embeds: [embed],
            components,
        });
    }
    catch (error) {
        db.prepare('UPDATE rodadas SET resultados_publicados = 0 WHERE id = ?').run(rodada.id);
        throw error;
    }
    rodadaService_1.rodadaService.marcarResultadosPublicados(rodada.id);
    return { canalId, partidasPublicadas: partidas.length };
}
