"use strict";
const cron = require("node-cron");
const { env } = require("../../config");
const { log } = require("../../utils/logger");
const { isMaintenanceActive } = require("../../services/maintenanceMode");
const store = require("./store");
const chain = require("./chain");
const service = require("./service");
const { handleChzInteraction } = require("./interactions");
const { chzCommand } = require("./commands");
let watcherRodando = false;
async function runWatcherCycle(client) {
    if (isMaintenanceActive() || watcherRodando)
        return;
    watcherRodando = true;
    let result;
    try {
        result = await service.runWatcher(client);
    }
    catch (error) {
        log.error('[chz] Erro no watcher:', error);
    }
    finally {
        watcherRodando = false;
    }
    if (result?.encontrados) {
        log.info(`[chz] Watcher: ${result.encontrados} transferência(s) detectada(s) até o bloco ${result.scannedTo}`);
    }
}
async function reportBoot() {
    const config = store.getConfig();
    const address = store.depositAddress(config);
    if (!config.enabled) {
        log.info('[chz] Módulo CHZ carregado, mas desativado (use /chz admin ativar)');
        return;
    }
    if (!address) {
        log.warn('[chz] CHZ ativo sem carteira de depósito. Configure em /chz admin endereco.');
        return;
    }
    try {
        const network = await chain.checkNetwork();
        if (!network.ok) {
            log.warn(`[chz] RPC respondeu chainId ${network.chainId}, esperado ${network.expected}. Confira CHZ_RPC_URL.`);
            return;
        }
        log.info(`[chz] Conectado à ${env.chzNetworkName} (id ${network.chainId}) · carteira ${address}`);
    }
    catch (error) {
        log.warn(`[chz] Não consegui falar com o RPC (${env.chzRpcUrl}): ${error?.message ?? error}`);
    }
}
const chzModule = {
    id: 'chz',
    label: 'Carteira CHZ',
    commands: [chzCommand],
    onReady: (client) => {
        cron.schedule(env.chzWatcherCron, () => void runWatcherCycle(client), {
            timezone: 'America/Sao_Paulo',
        });
        void reportBoot();
        // Atualiza o painel já publicado (ex.: botões novos) sem precisar de /chz painel.
        void service.refreshPanel(client).catch(() => null);
        log.info(`[chz] Watcher de depósitos agendado (cron: ${env.chzWatcherCron})`);
    },
    handleInteraction: async (interaction) => handleChzInteraction(interaction),
};
module.exports = { chzModule };
