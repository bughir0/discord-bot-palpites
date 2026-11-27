"use strict";
const cron = require("node-cron");
const { log } = require("../../utils/logger");
const { isMaintenanceActive } = require("../../services/maintenanceMode");
const store = require("./store");
const service = require("./service");
const { handleTicketInteraction } = require("./interactions");
const { ticketCommand } = require("./commands");
async function runSweep(client) {
    if (isMaintenanceActive())
        return;
    try {
        await service.autoCloseSweep(client);
    }
    catch (error) {
        log.error('[tickets] Falha na varredura de inatividade:', error);
    }
}
const ticketsModule = {
    id: 'tickets',
    label: 'Atendimento (tickets)',
    commands: [ticketCommand],
    onReady: (client) => {
        cron.schedule('*/20 * * * *', () => void runSweep(client), { timezone: 'America/Sao_Paulo' });
        client.on('channelDelete', (channel) => {
            try {
                const ticket = store.getTicketByChannel(channel.id);
                if (ticket && ticket.status !== 'deleted')
                    store.markDeleted(ticket.id);
            }
            catch (error) {
                log.error('[tickets] Falha ao marcar canal apagado:', error);
            }
        });
        log.info('[tickets] Módulo de atendimento ativo (painel, transcript HTML e auto-fechamento)');
    },
    handleInteraction: async (interaction) => handleTicketInteraction(interaction),
    onMessage: async (message) => {
        if (!message.guildId || message.author.bot)
            return;
        const ticket = store.getTicketByChannel(message.channelId);
        if (!ticket || ticket.status !== 'open')
            return;
        store.touchTicket(message.channelId);
    },
};
module.exports = { ticketsModule };
