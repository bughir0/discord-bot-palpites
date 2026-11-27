"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleViewParticipantsButton = handleViewParticipantsButton;
const constants_1 = require("../utils/constants");
const embeds_1 = require("../utils/embeds");
const embedResponse_1 = require("../utils/embedResponse");
const participation_service_1 = require("../services/participation.service");
const EMBEDS_PER_MESSAGE = 10;
/**
 * Responde com a lista completa de participantes (`<@ID>`) em todas as estatísticas.
 * Funciona no servidor e na DM do staff (após finalização).
 */
async function handleViewParticipantsButton(interaction, ctx) {
    const parsed = (0, constants_1.parseViewParticipantsCustomId)(interaction.customId);
    if (!parsed) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Este botão não é válido.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    await interaction.deferReply({ ephemeral: true });
    let event = null;
    if (interaction.guildId) {
        event = await ctx.eventService.getEvent(interaction.guildId, parsed.eventId);
    }
    else {
        event = await ctx.eventService.getEventById(parsed.eventId);
    }
    if (!event) {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Não encontrado", "Evento não encontrado.", embedResponse_1.EMBED.error),
            ],
        });
        return;
    }
    if (interaction.guildId && event.guild_id !== interaction.guildId) {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Não encontrado", "Evento não encontrado neste servidor.", embedResponse_1.EMBED.error),
            ],
        });
        return;
    }
    const participants = await ctx.eventService.listParticipants(parsed.eventId);
    const buckets = (0, participation_service_1.buildParticipationBuckets)(participants);
    const embeds = (0, embeds_1.buildFullParticipantBucketEmbeds)(buckets, event.name);
    if (embeds.length === 0) {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Participantes", "_Nenhum participante registrado._", embedResponse_1.EMBED.neutral),
            ],
        });
        return;
    }
    const first = embeds.slice(0, EMBEDS_PER_MESSAGE);
    await interaction.editReply({ embeds: first });
    for (let i = EMBEDS_PER_MESSAGE; i < embeds.length; i += EMBEDS_PER_MESSAGE) {
        await interaction.followUp({
            embeds: embeds.slice(i, i + EMBEDS_PER_MESSAGE),
            ephemeral: true,
        });
    }
}
