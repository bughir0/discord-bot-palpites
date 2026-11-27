"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.eventsModule = void 0;
const logger_1 = require("../../utils/logger");
const context_1 = require("./context");
const pool_1 = require("./database/pool");
const registerCommands_1 = require("./commands/registerCommands");
const eventoCommand_1 = require("./commands/eventoCommand");
const eventoAutocomplete_1 = require("./commands/eventoAutocomplete");
const interactionCreate_1 = require("./listeners/interactionCreate");
const messageCreate_1 = require("./listeners/messageCreate");
let eventsCtx = null;
const eventoCommand = {
    data: (0, registerCommands_1.buildEventoSlashCommand)(),
    execute: async (interaction) => {
        if (!eventsCtx)
            throw new Error('Módulo de eventos não inicializado');
        await (0, eventoCommand_1.handleEventoCommand)(interaction, eventsCtx);
    },
};
exports.eventsModule = {
    id: 'events',
    label: 'Eventos',
    commands: [eventoCommand],
    onReady: async (client) => {
        await (0, pool_1.runMigrations)();
        eventsCtx = new context_1.BotContext(client, pool_1.pool);
        try {
            const n = await eventsCtx.eventService.warmActiveEventCache();
            logger_1.log.info(`[events] ${n} evento(s) ativo(s) em cache`);
        }
        catch (e) {
            logger_1.log.error('[events] Falha ao carregar cache:', e);
        }
    },
    handleInteraction: async (interaction) => {
        if (!eventsCtx)
            return false;
        if (interaction.isAutocomplete() && interaction.commandName === 'evento') {
            await (0, eventoAutocomplete_1.handleEventoAutocomplete)(interaction, eventsCtx);
            return true;
        }
        if (interaction.isButton() &&
            (interaction.customId.startsWith('evt:participate:') ||
                interaction.customId.startsWith('evt:view-participants:') ||
                interaction.customId.startsWith('evt:add-points:') ||
                interaction.customId.startsWith('evt:analise:') ||
                interaction.customId === 'evt:purge:confirm' ||
                interaction.customId === 'evt:purge:cancel')) {
            await (0, interactionCreate_1.createInteractionCreateListener)(eventsCtx)(interaction);
            return true;
        }
        if (interaction.isModalSubmit() &&
            interaction.customId.startsWith('evt:add-points-modal:')) {
            await (0, interactionCreate_1.createInteractionCreateListener)(eventsCtx)(interaction);
            return true;
        }
        return false;
    },
    onMessage: async (message) => {
        if (!eventsCtx)
            return;
        await (0, messageCreate_1.createMessageCreateListener)(eventsCtx)(message);
    },
};
