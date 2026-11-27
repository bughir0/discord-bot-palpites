"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createInteractionCreateListener = createInteractionCreateListener;
const discord_js_1 = require("discord.js");
const purgeDataButtonHandler_1 = require("../interactions/purgeDataButtonHandler");
const buttonHandler_1 = require("../interactions/buttonHandler");
const viewParticipantsButtonHandler_1 = require("../interactions/viewParticipantsButtonHandler");
const addEventPointsButtonHandler_1 = require("../interactions/addEventPointsButtonHandler");
const analiseButtonHandler_1 = require("../interactions/analiseButtonHandler");
const eventoCommand_1 = require("../commands/eventoCommand");
const eventoAutocomplete_1 = require("../commands/eventoAutocomplete");
const embedResponse_1 = require("../utils/embedResponse");
const constants_1 = require("../utils/constants");
const analiseEmbeds_1 = require("../utils/analiseEmbeds");
function createInteractionCreateListener(ctx) {
    return async (interaction) => {
        try {
            if (interaction.isAutocomplete()) {
                if (interaction.commandName === "evento") {
                    await (0, eventoAutocomplete_1.handleEventoAutocomplete)(interaction, ctx);
                }
                return;
            }
            if (interaction.isButton()) {
                if (interaction.customId.startsWith("evt:participate:")) {
                    await (0, buttonHandler_1.handleParticipateButton)(interaction, ctx);
                }
                else if (interaction.customId.startsWith(constants_1.BUTTON_VIEW_PARTICIPANTS_PREFIX)) {
                    await (0, viewParticipantsButtonHandler_1.handleViewParticipantsButton)(interaction, ctx);
                }
                else if (interaction.customId.startsWith(constants_1.BUTTON_ADD_POINTS_PREFIX)) {
                    await (0, addEventPointsButtonHandler_1.handleAddEventPointsButton)(interaction, ctx);
                }
                else if (interaction.customId.startsWith(analiseEmbeds_1.BUTTON_ANALISE_PREFIX)) {
                    await (0, analiseButtonHandler_1.handleAnaliseButton)(interaction, ctx);
                }
                else if (interaction.customId === purgeDataButtonHandler_1.PURGE_BUTTON_CONFIRM ||
                    interaction.customId === purgeDataButtonHandler_1.PURGE_BUTTON_CANCEL) {
                    await (0, purgeDataButtonHandler_1.handlePurgeDataButton)(interaction, ctx);
                }
                return;
            }
            if (interaction.isModalSubmit()) {
                if (interaction.customId.startsWith(constants_1.MODAL_ADD_POINTS_PREFIX)) {
                    await (0, addEventPointsButtonHandler_1.handleAddEventPointsModal)(interaction, ctx);
                }
                return;
            }
            if (interaction.type !== discord_js_1.InteractionType.ApplicationCommand)
                return;
            if (!interaction.isChatInputCommand())
                return;
            if (interaction.commandName === "evento") {
                await (0, eventoCommand_1.handleEventoCommand)(interaction, ctx);
            }
        }
        catch (err) {
            console.error("[interaction]", err);
            try {
                if (interaction.isAutocomplete()) {
                    if (!interaction.responded) {
                        await interaction.respond([]);
                    }
                    return;
                }
                if (!interaction.isRepliable())
                    return;
                const payload = {
                    embeds: [
                        (0, embedResponse_1.embedResponse)("Erro", "Ocorreu um erro ao processar esta interação. Tente novamente.", embedResponse_1.EMBED.error),
                    ],
                    ephemeral: true,
                };
                if (interaction.deferred) {
                    await interaction.editReply({ embeds: payload.embeds });
                }
                else if (!interaction.replied) {
                    await interaction.reply(payload);
                }
            }
            catch {
                // ignorar falha secundária
            }
        }
    };
}
