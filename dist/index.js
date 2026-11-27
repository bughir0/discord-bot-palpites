"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("./bot/client");
const bootstrap_1 = require("./core/bootstrap");
const config_1 = require("./config");
const database_1 = require("./db/database");
const ready_1 = require("./events/ready");
const messageCreate_1 = require("./events/messageCreate");
const interactionCreate_1 = require("./events/interactionCreate");
const abrirRodada_1 = require("./jobs/abrirRodada");
const verificarResultados_1 = require("./jobs/verificarResultados");
const atualizarJogos_1 = require("./jobs/atualizarJogos");
const server_1 = require("./http/server");
const discord_client_1 = require("./http/discord-client");
const logger_1 = require("./utils/logger");
async function main() {
    (0, logger_1.initLogger)();
    (0, database_1.getDb)();
    const client = (0, client_1.createClient)();
    // Disponibiliza o client para as rotas HTTP (login/membro no site de palpites).
    (0, discord_client_1.setHttpDiscordClient)(client);
    (0, ready_1.registerReadyEvent)(client);
    (0, interactionCreate_1.registerInteractionEvent)(client);
    (0, messageCreate_1.registerMessageEvent)(client);
    (0, verificarResultados_1.startResultadosJob)(client);
    (0, atualizarJogos_1.startAtualizarJogosJob)(client);
    (0, abrirRodada_1.startAbrirRodadaJob)(client);
    (0, bootstrap_1.registerModuleJobs)(client);
    await (0, server_1.startHttpServer)();
    // Módulos iniciam quando o bot já está conectado (antes rodavam antes do login e perdiam anúncios).
    client.once('clientReady', () => {
        void (0, bootstrap_1.bootstrapModules)(client);
    });
    const shutdown = async () => {
        logger_1.log.info('Encerrando bot…');
        await (0, server_1.stopHttpServer)();
        (0, database_1.closeDb)();
        client.destroy();
        process.exit(0);
    };
    process.on('SIGINT', () => { void shutdown(); });
    process.on('SIGTERM', () => { void shutdown(); });
    await client.login(config_1.env.discordToken);
}
// Rede de segurança: um erro esquecido em job/handler não derruba o bot inteiro.
process.on('unhandledRejection', (reason) => {
    logger_1.log.error('Promise rejeitada sem tratamento:', reason);
});
main().catch((error) => {
    logger_1.log.error('Falha ao iniciar bot:', error);
    process.exit(1);
});
