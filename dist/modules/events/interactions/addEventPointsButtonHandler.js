"use strict";
const database_1 = require("../../../db/database");
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleAddEventPointsButton = handleAddEventPointsButton;
exports.handleAddEventPointsModal = handleAddEventPointsModal;
const discord_js_1 = require("discord.js");
const constants_1 = require("../utils/constants");
const embedResponse_1 = require("../utils/embedResponse");
const permissions_1 = require("../utils/permissions");
const store_1 = require("../../points/store");
const point_credit_log_1 = require("../../points/point-credit-log");
function buildAddPointsModal(eventId, eventName, expiresAtSec) {
    const title = `Pontos — ${eventName}`.slice(0, 45);
    return new discord_js_1.ModalBuilder()
        .setCustomId((0, constants_1.buildAddPointsModalId)(eventId, expiresAtSec ?? undefined))
        .setTitle(title)
        .addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder()
        .setCustomId(constants_1.ADD_POINTS_QTY_INPUT)
        .setLabel("Pontos para cada participante")
        .setStyle(discord_js_1.TextInputStyle.Short)
        .setPlaceholder("Ex.: 50")
        .setRequired(true)
        .setMinLength(1)
        .setMaxLength(7)));
}
function parseQty(raw) {
    const n = Number.parseInt(String(raw).trim(), 10);
    if (!Number.isFinite(n) || n < 1 || n > 1_000_000)
        return null;
    return n;
}
async function resolveGuild(interaction, guildId) {
    if (interaction.guild && interaction.guild.id === guildId)
        return interaction.guild;
    try {
        return await interaction.client.guilds.fetch(guildId);
    }
    catch {
        return null;
    }
}
async function creditParticipants(guild, userIds, qty, eventId, adminId) {
    const ok = [];
    const fail = [];
    const reference = `${eventId}:${adminId}`;
    for (const userId of userIds) {
        try {
            const member = await guild.members.fetch(userId);
            const before = (0, store_1.getSaldo)(userId);
            const after = (0, store_1.addSaldo)(userId, qty, "admin_evento", reference);
            ok.push({
                userId,
                tag: member.user.tag,
                before,
                after,
                added: qty,
            });
        }
        catch {
            fail.push(`<@${userId}> — membro não encontrado no servidor`);
        }
    }
    return { ok, fail };
}
/**
 * Abre o modal para informar quantos pontos cada participante recebe.
 */
async function handleAddEventPointsButton(interaction, ctx) {
    const parsed = (0, constants_1.parseAddPointsCustomId)(interaction.customId);
    if (!parsed) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Este botão não é válido.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    if ((0, constants_1.isAddPointsExpired)(parsed.expiresAtSec)) {
        try {
            await interaction.message?.edit({ components: [] });
        }
        catch {
            // ignore
        }
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Expirado", "O botão **Adicionar pontos** expirou (válido por **1 hora** após a finalização). Use **/evento detalhes** se ainda precisar creditar.", embedResponse_1.EMBED.warn),
            ],
            ephemeral: true,
        });
        return;
    }
    const member = interaction.member;
    if (!member || typeof member === "string" || !("roles" in member)) {
        // DM: validação admin no submit
    }
    else if (!(0, permissions_1.isAdmin)(member)) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Sem permissão", "Apenas **administradores** podem adicionar pontos aos participantes.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    let event = null;
    if (interaction.guildId) {
        event = await ctx.eventService.getEvent(interaction.guildId, parsed.eventId);
    }
    else {
        event = await ctx.eventService.getEventById(parsed.eventId);
    }
    if (!event) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Não encontrado", "Evento não encontrado.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    await interaction.showModal(buildAddPointsModal(parsed.eventId, event.name, parsed.expiresAtSec));
}
/**
 * Credita pontos a todos os participantes do evento (mesmo fluxo do botão em /evento detalhes).
 */
async function handleAddEventPointsModal(interaction, ctx) {
    const parsed = (0, constants_1.parseAddPointsModalCustomId)(interaction.customId);
    if (!parsed) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Este formulário não é válido.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    if ((0, constants_1.isAddPointsExpired)(parsed.expiresAtSec)) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Expirado", "A janela de **1 hora** para adicionar pontos após a finalização acabou. Use **/evento detalhes** se ainda precisar creditar.", embedResponse_1.EMBED.warn),
            ],
            ephemeral: true,
        });
        return;
    }
    const qty = parseQty(interaction.fields.getTextInputValue(constants_1.ADD_POINTS_QTY_INPUT));
    if (qty == null) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Valor inválido", "Informe um número inteiro entre **1** e **1000000**.", embedResponse_1.EMBED.error),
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
    const guild = await resolveGuild(interaction, event.guild_id);
    if (!guild) {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Servidor indisponível", "Não foi possível aceder ao servidor do evento para creditar os pontos.", embedResponse_1.EMBED.error),
            ],
        });
        return;
    }
    let guildMember = interaction.member;
    if (!guildMember || typeof guildMember === "string" || !("roles" in guildMember)) {
        try {
            guildMember = await guild.members.fetch(interaction.user.id);
        }
        catch {
            guildMember = null;
        }
    }
    if (!guildMember || typeof guildMember === "string" || !("roles" in guildMember) || !(0, permissions_1.isAdmin)(guildMember)) {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Sem permissão", "Apenas **administradores** podem adicionar pontos aos participantes.", embedResponse_1.EMBED.error),
            ],
        });
        return;
    }
    const participants = await ctx.eventService.listParticipants(parsed.eventId);
    const userIds = participants.map((p) => p.user_id);
    if (userIds.length === 0) {
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Sem participantes", `O evento **#${parsed.eventId}** (${event.name}) não tem participantes registrados.`, embedResponse_1.EMBED.warn),
            ],
        });
        return;
    }
    // Um pagamento por evento: dois admins (ou o mesmo admin duas vezes) não pagam em dobro.
    const db = (0, database_1.getDb)();
    const reserva = db
        .prepare(`INSERT OR IGNORE INTO payout_claims (kind, ref, claimed_by) VALUES ('evento_pontos', ?, ?)`)
        .run(String(parsed.eventId), interaction.user.id);
    if (reserva.changes === 0) {
        const anterior = db
            .prepare(`SELECT claimed_by, created_at FROM payout_claims WHERE kind = 'evento_pontos' AND ref = ?`)
            .get(String(parsed.eventId));
        await interaction.editReply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Já pago", `Os pontos do evento **#${parsed.eventId}** já foram distribuídos por <@${anterior?.claimed_by}> em ${anterior?.created_at} (UTC). ` +
                    "Para dar pontos extras a alguém, use **/adicionar-pontos**.", embedResponse_1.EMBED.warn),
            ],
        });
        return;
    }
    const { ok, fail } = await creditParticipants(guild, userIds, qty, parsed.eventId, interaction.user.id);
    if (ok.length > 0) {
        await (0, point_credit_log_1.logPointCreditsToChannel)(interaction.client, `Pontos adicionados — evento #${parsed.eventId} (${event.name})`, interaction.user.tag, ok);
    }
    const statusLabel = event.status === "active" ? "ativo" : event.status === "ended" ? "finalizado" : "cancelado";
    const embeds = (0, point_credit_log_1.buildPointCreditsEmbeds)("✅ Pontos adicionados por evento", `Evento **#${parsed.eventId}** — ${event.name} (${statusLabel}) · **+${qty}** pts cada`, ok, interaction.user.tag);
    if (fail.length > 0) {
        const failText = fail.slice(0, 15).join("\n") + (fail.length > 15 ? `\n… e mais ${fail.length - 15}` : "");
        embeds[0]?.addFields({ name: `Falhas (${fail.length})`, value: failText.slice(0, 1024) });
    }
    const first = embeds.slice(0, 10);
    await interaction.editReply({ embeds: first.length ? first : [(0, embedResponse_1.embedResponse)("Pontos", "Nenhum crédito aplicado.", embedResponse_1.EMBED.warn)] });
    for (let i = 10; i < embeds.length; i += 10) {
        await interaction.followUp({
            embeds: embeds.slice(i, i + 10),
            ephemeral: true,
        });
    }
}
