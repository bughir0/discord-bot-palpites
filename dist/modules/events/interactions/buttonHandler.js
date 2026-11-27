"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleParticipateButton = handleParticipateButton;
const discord_js_1 = require("discord.js");
const constants_1 = require("../utils/constants");
const eventAnnouncementRefresh_1 = require("../utils/eventAnnouncementRefresh");
const embedResponse_1 = require("../utils/embedResponse");
function buildParticipateConfirmRow(eventId) {
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId((0, constants_1.buildParticipateConfirmId)(eventId))
        .setLabel("Sim, participar")
        .setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder()
        .setCustomId(constants_1.PARTICIPATE_CANCEL_ID)
        .setLabel("Cancelar")
        .setStyle(discord_js_1.ButtonStyle.Secondary));
}
function buildLeaveConfirmRow(eventId) {
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId((0, constants_1.buildLeaveConfirmId)(eventId))
        .setLabel("Sim, sair")
        .setStyle(discord_js_1.ButtonStyle.Danger), new discord_js_1.ButtonBuilder()
        .setCustomId(constants_1.PARTICIPATE_LEAVE_CANCEL_ID)
        .setLabel("Cancelar")
        .setStyle(discord_js_1.ButtonStyle.Secondary));
}
/**
 * Botões do anúncio e confirmações ephemeral (participar / sair).
 */
async function handleParticipateButton(interaction, ctx) {
    const parsed = (0, constants_1.parseParticipateCustomId)(interaction.customId);
    if (!parsed) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Este botão não é válido ou foi usado fora de um servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    if (parsed.kind === "cancel") {
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Participação não confirmada", [
                    "Você **cancelou** — não registramos sua participação neste evento.",
                    "",
                    "Se mudar de ideia, use de novo o botão **Participar da dinâmica** no anúncio do evento.",
                ].join("\n"), embedResponse_1.EMBED.neutral),
            ],
            components: [],
        });
        return;
    }
    if (parsed.kind === "leaveCancel") {
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Saída cancelada", "Você continua na lista de participantes deste evento.", embedResponse_1.EMBED.neutral),
            ],
            components: [],
        });
        return;
    }
    if (parsed.kind === "leavePrompt") {
        await handleLeavePrompt(interaction, ctx, parsed.eventId);
        return;
    }
    if (parsed.kind === "leaveConfirm") {
        await handleLeaveConfirm(interaction, ctx, parsed.eventId);
        return;
    }
    if (parsed.kind === "prompt" || parsed.kind === "legacy") {
        await handleParticipatePrompt(interaction, ctx, parsed.eventId);
        return;
    }
    if (parsed.kind === "confirm") {
        await handleParticipateConfirm(interaction, ctx, parsed.eventId);
    }
}
async function handleLeavePrompt(interaction, ctx, eventId) {
    if (!interaction.guildId) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Use este botão dentro de um servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const ev = await ctx.eventService.getEvent(interaction.guildId, eventId);
    if (!ev || ev.status !== "active") {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Evento indisponível", "Este evento não está mais ativo. Não é possível sair pela lista.", embedResponse_1.EMBED.warn),
            ],
            ephemeral: true,
        });
        return;
    }
    const inList = await ctx.eventService.hasAnyParticipationInEvent(eventId, interaction.user.id);
    if (!inList) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Você não está na lista", "Não há registro seu neste evento (nem por mensagens nem pelo botão **Participar**). Use **Participar da dinâmica** para entrar.", embedResponse_1.EMBED.neutral),
            ],
            ephemeral: true,
        });
        return;
    }
    await interaction.reply({
        embeds: [
            (0, embedResponse_1.embedResponse)("Confirmar saída", [
                "Deseja **sair da dinâmica**? Seu nome será **removido** da lista do evento.",
                "",
                "Depois de sair, suas mensagens neste canal deixam de contar para este evento até você participar de novo.",
            ].join("\n"), embedResponse_1.EMBED.warn),
        ],
        components: [buildLeaveConfirmRow(eventId)],
        ephemeral: true,
    });
}
async function handleLeaveConfirm(interaction, ctx, eventId) {
    if (!interaction.guildId) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Este botão não é válido ou foi usado fora de um servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const result = await ctx.eventService.leaveEvent(eventId, interaction.guildId, interaction.user.id);
    if (!result.ok) {
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Não foi possível sair", result.reason === "inactive"
                    ? "Este evento já foi finalizado ou não está mais ativo."
                    : "Evento não encontrado.", embedResponse_1.EMBED.error),
            ],
            components: [],
        });
        return;
    }
    if (!result.removed) {
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Nada a alterar", "Não havia registro seu para remover (pode ter sido removido já).", embedResponse_1.EMBED.neutral),
            ],
            components: [],
        });
        return;
    }
    await interaction.update({
        embeds: [
            (0, embedResponse_1.embedResponse)("Você saiu da dinâmica", "Seu nome foi removido da lista do evento no anúncio.", embedResponse_1.EMBED.ok),
        ],
        components: [],
    });
    await (0, eventAnnouncementRefresh_1.refreshEventAnnouncementEmbed)(ctx, interaction.guildId, eventId);
    await ctx.logger.log({
        guildId: interaction.guildId,
        actorId: interaction.user.id,
        action: "EVENT_PARTICIPATE_LEAVE",
        targetType: "event",
        targetId: eventId,
    });
}
async function handleParticipatePrompt(interaction, ctx, eventId) {
    if (!interaction.guildId) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Use este botão dentro de um servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const ev = await ctx.eventService.getEvent(interaction.guildId, eventId);
    if (!ev || ev.status !== "active") {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Evento indisponível", "Este evento não está mais ativo ou não existe.", embedResponse_1.EMBED.warn),
            ],
            ephemeral: true,
        });
        return;
    }
    if (ev.organizer_id === interaction.user.id) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Organizador", "Quem organiza o evento **não entra** na lista de participantes da dinâmica.", embedResponse_1.EMBED.neutral),
            ],
            ephemeral: true,
        });
        return;
    }
    const alreadyConfirmed = await ctx.eventService.hasParticipantButtonConfirmed(eventId, interaction.user.id);
    if (alreadyConfirmed) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Participação já confirmada", [
                    "Você **já confirmou** participação neste evento pelo botão.",
                    "Para **remover seu nome** da lista, use **Sair da dinâmica** no anúncio.",
                ].join("\n"), embedResponse_1.EMBED.neutral),
            ],
            ephemeral: true,
        });
        return;
    }
    await interaction.reply({
        embeds: [
            (0, embedResponse_1.embedResponse)("Confirmar participação", [
                "Deseja realmente **confirmar participação** neste evento?",
                "",
                "Se mudar de ideia, clique em **Cancelar**.",
            ].join("\n"), embedResponse_1.EMBED.brand),
        ],
        components: [buildParticipateConfirmRow(eventId)],
        ephemeral: true,
    });
}
async function handleParticipateConfirm(interaction, ctx, eventId) {
    if (!interaction.guildId) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Este botão não é válido ou foi usado fora de um servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const result = await ctx.eventService.registerParticipantClick(eventId, interaction.user.id, interaction.guildId);
    if (result.skippedAsOrganizer) {
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Organizador", "Quem organiza o evento não participa da lista. Os demais membros usam **Participar da dinâmica**.", embedResponse_1.EMBED.neutral),
            ],
            components: [],
        });
        return;
    }
    if (!result.active) {
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Evento indisponível", "Este evento não está mais ativo ou não existe.", embedResponse_1.EMBED.warn),
            ],
            components: [],
        });
        return;
    }
    if (!result.firstRegistration) {
        const c = await ctx.eventService.getParticipationCountsForMember(interaction.guildId, interaction.user.id);
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Nada a alterar", [
                    "Você **já tinha** confirmado participação neste evento (por exemplo, clicando em **Sim, participar** antes).",
                    "Para sair da lista, use **Sair da dinâmica** no anúncio do evento.",
                    "",
                    `**Neste servidor:** **${c.ended}** evento(s) finalizado(s) em que você participou · **${c.active}** evento(s) ativo(s) com o seu registro.`,
                ].join("\n"), embedResponse_1.EMBED.neutral),
            ],
            components: [],
        });
        return;
    }
    const counts = await ctx.eventService.getParticipationCountsForMember(interaction.guildId, interaction.user.id);
    await interaction.update({
        embeds: [
            (0, embedResponse_1.embedResponse)("Participação registrada", [
                "Sua participação foi registrada com sucesso.",
                "",
                `**Neste servidor:** **${counts.ended}** evento(s) finalizado(s) em que você já participou · **${counts.active}** evento(s) ativo(s) com o seu registro (inclui este, se for o caso).`,
            ].join("\n"), embedResponse_1.EMBED.ok),
        ],
        components: [],
    });
    await (0, eventAnnouncementRefresh_1.refreshEventAnnouncementEmbed)(ctx, interaction.guildId, eventId);
    await ctx.logger.log({
        guildId: interaction.guildId,
        actorId: interaction.user.id,
        action: "EVENT_PARTICIPATE_BUTTON",
        targetType: "event",
        targetId: eventId,
    });
}
