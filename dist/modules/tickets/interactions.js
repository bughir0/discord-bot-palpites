"use strict";
const { ActionRowBuilder, AttachmentBuilder, EmbedBuilder, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle, } = require("discord.js");
const { buildErrorEmbed } = require("../../embeds/builders");
const { log } = require("../../utils/logger");
const store = require("./store");
const ui = require("./ui");
const service = require("./service");
function suffixId(customId, prefix) {
    if (!customId.startsWith(prefix))
        return null;
    return customId.slice(prefix.length);
}
function numericId(customId, prefix) {
    const raw = suffixId(customId, prefix);
    if (raw === null)
        return null;
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
}
async function replyError(interaction, message) {
    const payload = { embeds: [buildErrorEmbed(message)], flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload).catch(() => null);
        return;
    }
    await interaction.reply(payload).catch(() => null);
}
function errorMessage(error) {
    return error instanceof Error ? error.message : 'Não foi possível concluir a ação.';
}
function loadTicket(interaction, ticketId) {
    const ticket = store.getTicketById(ticketId);
    if (!ticket || ticket.guild_id !== interaction.guildId)
        return null;
    const settings = store.ensureSettings(ticket.guild_id);
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    return { ticket, settings, type };
}
function buildQuestionsModal(type) {
    const modal = new ModalBuilder()
        .setCustomId(`tkt:modal:${type.id}`)
        .setTitle(`Abrir: ${type.label}`.slice(0, 45));
    type.questions.slice(0, 5).forEach((question, index) => {
        const input = new TextInputBuilder()
            .setCustomId(`q${index}`)
            .setLabel(String(question.label ?? `Pergunta ${index + 1}`).slice(0, 45))
            .setStyle(question.longo ? TextInputStyle.Paragraph : TextInputStyle.Short)
            .setRequired(question.required !== false)
            .setMaxLength(question.longo ? 1000 : 200);
        if (question.placeholder)
            input.setPlaceholder(String(question.placeholder).slice(0, 100));
        modal.addComponents(new ActionRowBuilder().addComponents(input));
    });
    return modal;
}
async function finishOpen(interaction, type, answers) {
    try {
        const { ticket, channel } = await service.openTicket({ interaction, type, answers });
        const embed = new EmbedBuilder()
            .setColor(0x57f287)
            .setTitle('🎫 Atendimento aberto')
            .setDescription(`Seu ticket ${ui.ticketTag(ticket)} está em <#${channel.id}>.\nDescreva sua solicitação por lá.`);
        await interaction.editReply({ embeds: [embed] });
    }
    catch (error) {
        if (!(error instanceof service.TicketError))
            log.error('[tickets] Falha ao abrir ticket:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
async function handleOpenRequest(interaction, typeId) {
    const settings = store.ensureSettings(interaction.guildId);
    const type = typeId ? store.getType(interaction.guildId, typeId) : null;
    if (typeId && (!type || !type.enabled)) {
        await replyError(interaction, 'Este assunto não está mais disponível. Avise a equipe.');
        return;
    }
    if (store.getBlacklistEntry(interaction.guildId, interaction.user.id)) {
        await replyError(interaction, 'Você está impedido de abrir atendimentos neste servidor.');
        return;
    }
    const abertos = store.listOpenTicketsByUser(interaction.guildId, interaction.user.id);
    const limite = settings.ticket_limit ?? 1;
    if (limite > 0 && abertos.length >= limite) {
        const lista = abertos.map((t) => (t.channel_id ? `<#${t.channel_id}>` : ui.ticketTag(t))).join(', ');
        await replyError(interaction, `Você já tem **${abertos.length}** atendimento(s) aberto(s): ${lista}`);
        return;
    }
    if (type?.questions?.length > 0) {
        await interaction.showModal(buildQuestionsModal(type));
        return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await finishOpen(interaction, type, []);
}
async function handleQuestionsModal(interaction, typeId) {
    const type = store.getType(interaction.guildId, typeId);
    if (!type) {
        await replyError(interaction, 'Assunto não encontrado.');
        return;
    }
    const answers = type.questions.slice(0, 5).map((question, index) => ({
        label: String(question.label ?? `Pergunta ${index + 1}`),
        value: interaction.fields.getTextInputValue(`q${index}`) ?? '',
    }));
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await finishOpen(interaction, type, answers);
}
function canClose(interaction, ticket, settings, type) {
    if (interaction.user.id === ticket.user_id)
        return true;
    return service.isTicketStaff(interaction.member, settings, type);
}
async function handleCloseButton(interaction, ticketId) {
    const context = loadTicket(interaction, ticketId);
    if (!context) {
        await replyError(interaction, 'Ticket não encontrado.');
        return;
    }
    const { ticket, settings, type } = context;
    if (ticket.status !== 'open') {
        await replyError(interaction, 'Este atendimento já está fechado.');
        return;
    }
    if (!canClose(interaction, ticket, settings, type)) {
        await replyError(interaction, 'Só o autor do ticket ou a equipe podem fechar.');
        return;
    }
    if (settings.close_confirm) {
        const modal = new ModalBuilder()
            .setCustomId(`tkt:close-modal:${ticket.id}`)
            .setTitle(`Fechar ticket ${ui.ticketTag(ticket)}`.slice(0, 45));
        modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder()
            .setCustomId('motivo')
            .setLabel('Motivo do encerramento (opcional)')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(false)
            .setMaxLength(500)));
        await interaction.showModal(modal);
        return;
    }
    await runClose(interaction, ticket, null);
}
async function runClose(interaction, ticket, reason) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        const { ticket: closed, transcript } = await service.closeTicket({
            client: interaction.client,
            ticket,
            closerId: interaction.user.id,
            reason,
        });
        await interaction.editReply({
            embeds: [
                ui.buildLogEmbed('🔒 Atendimento fechado', `Ticket ${ui.ticketTag(closed)} encerrado.` +
                    (transcript ? `\nTranscript com **${transcript.messageCount}** mensagem(ns) salvo.` : '') +
                    (transcript?.url ? `\n[Abrir transcript](${transcript.url})` : '')),
            ],
        });
    }
    catch (error) {
        if (!(error instanceof service.TicketError))
            log.error('[tickets] Falha ao fechar ticket:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
async function handleCloseModal(interaction, ticketId) {
    const context = loadTicket(interaction, ticketId);
    if (!context) {
        await replyError(interaction, 'Ticket não encontrado.');
        return;
    }
    const reason = interaction.fields.getTextInputValue('motivo')?.trim() || null;
    await runClose(interaction, context.ticket, reason);
}
async function handleClaim(interaction, ticketId, claim) {
    const context = loadTicket(interaction, ticketId);
    if (!context) {
        await replyError(interaction, 'Ticket não encontrado.');
        return;
    }
    const { ticket, settings, type } = context;
    if (!service.isTicketStaff(interaction.member, settings, type)) {
        await replyError(interaction, 'Apenas a equipe de suporte pode assumir atendimentos.');
        return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        const updated = claim
            ? await service.claimTicket({ client: interaction.client, ticket, staffId: interaction.user.id })
            : await service.unclaimTicket({ client: interaction.client, ticket, staffId: interaction.user.id });
        await interaction.editReply({
            embeds: [
                ui.buildLogEmbed(claim ? '🙋 Ticket assumido' : '🙌 Ticket liberado', claim
                    ? `Você está atendendo o ticket ${ui.ticketTag(updated)}.`
                    : `O ticket ${ui.ticketTag(updated)} voltou para a fila.`, settings.panel_color),
            ],
        });
    }
    catch (error) {
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
async function handleTranscriptButton(interaction, ticketId) {
    const context = loadTicket(interaction, ticketId);
    if (!context) {
        await replyError(interaction, 'Ticket não encontrado.');
        return;
    }
    const { ticket, settings, type } = context;
    if (!service.isTicketStaff(interaction.member, settings, type)) {
        await replyError(interaction, 'Apenas a equipe pode gerar transcript.');
        return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const channel = await service.resolveChannel(interaction.client, ticket.channel_id);
    if (!channel) {
        await interaction.editReply({ embeds: [buildErrorEmbed('Canal do atendimento não encontrado.')] });
        return;
    }
    try {
        const transcript = await service.buildTranscriptFor(interaction.client, ticket, channel);
        store.setTranscript(ticket.id, transcript.filename, transcript.url);
        await interaction.editReply({
            embeds: [
                ui.buildLogEmbed('📄 Transcript gerado', `${transcript.messageCount} mensagem(ns) exportada(s).` +
                    (transcript.url ? `\n[Abrir no navegador](${transcript.url})` : ''), settings.panel_color),
            ],
            files: [new AttachmentBuilder(transcript.filePath, { name: transcript.filename })],
        });
    }
    catch (error) {
        log.error('[tickets] Falha ao gerar transcript:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed('Não consegui gerar o transcript.')] });
    }
}
async function handleReopen(interaction, ticketId) {
    const context = loadTicket(interaction, ticketId);
    if (!context) {
        await replyError(interaction, 'Ticket não encontrado.');
        return;
    }
    const { ticket, settings, type } = context;
    if (!service.isTicketStaff(interaction.member, settings, type)) {
        await replyError(interaction, 'Apenas a equipe pode reabrir atendimentos.');
        return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        const { ticket: reopened } = await service.reopenTicket({
            client: interaction.client,
            ticket,
            staffId: interaction.user.id,
        });
        await interaction.editReply({
            embeds: [
                ui.buildLogEmbed('♻️ Ticket reaberto', `O ticket ${ui.ticketTag(reopened)} voltou a aceitar mensagens.`, settings.panel_color),
            ],
        });
    }
    catch (error) {
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
async function handleDeletePrompt(interaction, ticketId) {
    const context = loadTicket(interaction, ticketId);
    if (!context) {
        await replyError(interaction, 'Ticket não encontrado.');
        return;
    }
    const { ticket, settings, type } = context;
    if (!service.isTicketStaff(interaction.member, settings, type)) {
        await replyError(interaction, 'Apenas a equipe pode excluir o canal.');
        return;
    }
    await interaction.reply({
        embeds: [
            ui.buildLogEmbed('🗑️ Excluir canal do ticket?', `O canal de ${ui.ticketTag(ticket)} será apagado.\n` +
                'O transcript já salvo continua disponível no canal de logs.', '#ED4245'),
        ],
        components: ui.buildDeleteConfirmComponents(ticket),
        flags: MessageFlags.Ephemeral,
    });
}
async function handleDeleteConfirm(interaction, ticketId) {
    const context = loadTicket(interaction, ticketId);
    if (!context) {
        await replyError(interaction, 'Ticket não encontrado.');
        return;
    }
    const { ticket, settings, type } = context;
    if (!service.isTicketStaff(interaction.member, settings, type)) {
        await replyError(interaction, 'Apenas a equipe pode excluir o canal.');
        return;
    }
    await interaction.update({
        embeds: [ui.buildLogEmbed('🗑️ Excluindo canal…', 'O canal será apagado em instantes.', '#ED4245')],
        components: [],
    });
    try {
        await service.deleteTicketChannel({
            client: interaction.client,
            ticket,
            staffId: interaction.user.id,
        });
    }
    catch (error) {
        log.error('[tickets] Falha ao excluir canal do ticket:', error);
    }
}
/** Roteia todas as interações com customId `tkt:`. */
async function handleTicketInteraction(interaction) {
    if (!interaction.guildId)
        return false;
    const customId = 'customId' in interaction ? String(interaction.customId ?? '') : '';
    if (!customId.startsWith('tkt:'))
        return false;
    if (interaction.isStringSelectMenu() && customId === 'tkt:open') {
        await handleOpenRequest(interaction, Number(interaction.values[0]) || 0);
        return true;
    }
    if (interaction.isModalSubmit()) {
        const openType = numericId(customId, 'tkt:modal:');
        if (openType !== null) {
            await handleQuestionsModal(interaction, openType);
            return true;
        }
        const closeId = numericId(customId, 'tkt:close-modal:');
        if (closeId !== null) {
            await handleCloseModal(interaction, closeId);
            return true;
        }
        return false;
    }
    if (!interaction.isButton())
        return false;
    const openBtn = suffixId(customId, 'tkt:open-btn:');
    if (openBtn !== null) {
        await handleOpenRequest(interaction, Number(openBtn) || 0);
        return true;
    }
    const closeId = numericId(customId, 'tkt:close:');
    if (closeId !== null) {
        await handleCloseButton(interaction, closeId);
        return true;
    }
    const claimId = numericId(customId, 'tkt:claim:');
    if (claimId !== null) {
        await handleClaim(interaction, claimId, true);
        return true;
    }
    const unclaimId = numericId(customId, 'tkt:unclaim:');
    if (unclaimId !== null) {
        await handleClaim(interaction, unclaimId, false);
        return true;
    }
    const transcriptId = numericId(customId, 'tkt:transcript:');
    if (transcriptId !== null) {
        await handleTranscriptButton(interaction, transcriptId);
        return true;
    }
    const reopenId = numericId(customId, 'tkt:reopen:');
    if (reopenId !== null) {
        await handleReopen(interaction, reopenId);
        return true;
    }
    const deleteYes = numericId(customId, 'tkt:delete-yes:');
    if (deleteYes !== null) {
        await handleDeleteConfirm(interaction, deleteYes);
        return true;
    }
    if (customId.startsWith('tkt:delete-no:')) {
        await interaction.update({
            embeds: [ui.buildLogEmbed('Exclusão cancelada', 'O canal do ticket foi mantido.', '#5B4B8A')],
            components: [],
        });
        return true;
    }
    const deleteId = numericId(customId, 'tkt:delete:');
    if (deleteId !== null) {
        await handleDeletePrompt(interaction, deleteId);
        return true;
    }
    return false;
}
module.exports = { handleTicketInteraction };
