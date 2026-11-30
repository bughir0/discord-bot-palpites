"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerInteractionEvent = registerInteractionEvent;
const discord_js_1 = require("discord.js");
const registry_1 = require("../core/registry");
const builders_1 = require("../embeds/builders");
const maintenanceMode_1 = require("../services/maintenanceMode");
const logger_1 = require("../utils/logger");
const estatisticas_1 = require("../services/estatisticas");
const liga_1 = require("../services/liga");
const DISCORD_UNKNOWN_INTERACTION = 10062;
const MAINTENANCE_COMMAND = 'modo-manutencao';
function registerInteractionEvent(client) {
    client.on(discord_js_1.Events.InteractionCreate, (interaction) => liga_1.comContexto(interaction.guildId, () => tratar(client, interaction)));
}
/** Uma interação, já dentro do contexto do servidor (liga pública). */
async function tratar(client, interaction) {
    {
        (0, estatisticas_1.registrarUso)(interaction);
        try {
            const travado = interaction.isAutocomplete() ? null : liga_1.bloqueio(interaction);
            if (travado) {
                if (interaction.isRepliable() && !interaction.replied && !interaction.deferred)
                    await interaction.reply({ embeds: [(0, builders_1.buildErrorEmbed)(travado)], flags: discord_js_1.MessageFlags.Ephemeral });
                return;
            }
            if (interaction.isChatInputCommand()) {
                const command = client.commands.get(interaction.commandName);
                if (!command)
                    return;
                if (interaction.commandName === MAINTENANCE_COMMAND) {
                    await command.execute(interaction);
                    return;
                }
                if ((0, maintenanceMode_1.isMaintenanceActive)()) {
                    await (0, maintenanceMode_1.replyMaintenanceBlocked)(interaction);
                    return;
                }
                await command.execute(interaction);
                return;
            }
            if ((0, maintenanceMode_1.isMaintenanceActive)()) {
                if (interaction.isAutocomplete()) {
                    await interaction.respond([]);
                    return;
                }
                await (0, maintenanceMode_1.replyMaintenanceBlocked)(interaction);
                return;
            }
            if (interaction.isAutocomplete()) {
                for (const mod of registry_1.modules) {
                    if (mod.handleInteraction && (await mod.handleInteraction(interaction)))
                        return;
                }
                return;
            }
            let handled = false;
            for (const mod of registry_1.modules) {
                if (mod.handleInteraction && (await mod.handleInteraction(interaction))) {
                    handled = true;
                    break;
                }
            }
            if (!handled &&
                (interaction.isButton() ||
                    interaction.isStringSelectMenu() ||
                    interaction.isModalSubmit())) {
                const customId = 'customId' in interaction ? interaction.customId : '?';
                logger_1.log.warn(`Interação sem handler: ${customId}`);
                if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
                    await interaction.reply({
                        embeds: [
                            (0, builders_1.buildErrorEmbed)('Esta interação não pôde ser processada. Tente novamente ou avise um admin.'),
                        ],
                        flags: discord_js_1.MessageFlags.Ephemeral,
                    });
                }
            }
        }
        catch (error) {
            logger_1.log.error('Erro na interação:', error);
            if (error instanceof discord_js_1.DiscordAPIError && error.code === DISCORD_UNKNOWN_INTERACTION)
                return;
            if (!interaction.isRepliable())
                return;
            const embed = (0, builders_1.buildErrorEmbed)(error instanceof Error ? error.message : 'Ocorreu um erro inesperado.');
            try {
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp({ embeds: [embed], flags: discord_js_1.MessageFlags.Ephemeral });
                }
                else {
                    await interaction.reply({ embeds: [embed], flags: discord_js_1.MessageFlags.Ephemeral });
                }
            }
            catch (replyError) {
                if (replyError instanceof discord_js_1.DiscordAPIError &&
                    replyError.code === DISCORD_UNKNOWN_INTERACTION) {
                    return;
                }
                logger_1.log.error('Falha ao responder interação:', replyError);
            }
        }
    }
}
