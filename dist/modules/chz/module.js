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
/** CHZ só no site: avisa uma única vez no servidor do CHZ, com o link da conta no site. */
async function avisarChzNoSite(client) {
    const S = require("../../services/chzSite");
    if (!S.soNoSite())
        return;
    const L = require("../../services/liga");
    if (L.defs().chz_site_avisado)
        return;
    const canais = new Set();
    const config = store.getConfig();
    if (config.panel_channel_id)
        canais.add(config.panel_channel_id);
    // Canal de anúncios do servidor do CHZ; sem ele, o canal da rodada (onde os membros apostavam).
    let anuncio = null;
    for (const c of L.canaisAnuncio())
        if (c.guildId === L.chzId())
            anuncio = c.canal;
    if (!anuncio) {
        try {
            const d = require("../../db/database").getDb();
            anuncio = d.prepare(`SELECT canal_resumo_id AS c FROM comunidade_config WHERE guild_id = ?`).get(L.chzId())?.c
                ?? d.prepare(`SELECT canal_palpites_id AS c FROM guild_config WHERE guild_id = ?`).get(L.chzId())?.c
                ?? null;
        }
        catch { /* tabela ainda não existe */ }
    }
    if (anuncio)
        canais.add(anuncio);
    if (canais.size === 0) {
        log.warn('[chz] CHZ no site: nenhum canal do servidor do CHZ configurado para o aviso (painel do CHZ, anúncios ou rodada).');
        return;
    }
    const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
    const url = S.urlSite();
    const embed = new EmbedBuilder()
        .setColor(0xE8384A)
        .setTitle('💰 Palpito CHZ/Fan Token agora é só no site')
        .setDescription('A partir de hoje, **tudo do CHZ/Fan Token fica no site de palpites**: apostar nos jogos, depositar, ver saldo e histórico e sacar. Você entra com a mesma conta do Discord.\n\n' +
        '• **Seu saldo e suas apostas continuam os mesmos.** Nada foi perdido nem mexido.\n' +
        '• **Saques** são pedidos no site; a equipe paga na sua carteira verificada e avisa por DM.\n' +
        '• **Aqui no Discord** seguem o Palpito Grátis e o Palpito Pimentinhas, com ranking, copa e prêmios da liga.' +
        (url ? '\n\n' + url : ''));
    const payload = { embeds: [embed] };
    if (url)
        payload.components = [new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Abrir minha conta CHZ').setStyle(ButtonStyle.Link).setURL(url).setEmoji('💰'))];
    const enviados = await L.enviarEmTodos(client, [...canais], payload);
    if (enviados > 0)
        L.definir('chz_site_avisado', new Date().toISOString());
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
        void avisarChzNoSite(client).then(() => service.refreshPanel(client)).catch(() => null);
        // Atualiza o painel já publicado (ex.: botões novos) sem precisar de /chz painel.
        void service.refreshPanel(client).catch(() => null);
        log.info(`[chz] Watcher de depósitos agendado (cron: ${env.chzWatcherCron})`);
    },
    handleInteraction: async (interaction) => handleChzInteraction(interaction),
};
module.exports = { chzModule, avisarChzNoSite };
