"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PURGE_BUTTON_CANCEL = exports.PURGE_BUTTON_CONFIRM = void 0;
exports.buildPurgeConfirmationRow = buildPurgeConfirmationRow;
exports.buildPurgeConfirmationEmbed = buildPurgeConfirmationEmbed;
exports.handlePurgeDataButton = handlePurgeDataButton;
const discord_js_1 = require("discord.js");
const permissions_1 = require("../utils/permissions");
const embedResponse_1 = require("../utils/embedResponse");
exports.PURGE_BUTTON_CONFIRM = "evt:purge:confirm";
exports.PURGE_BUTTON_CANCEL = "evt:purge:cancel";
function buildPurgeConfirmationRow() {
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId(exports.PURGE_BUTTON_CONFIRM)
        .setLabel("Apagar todos os dados")
        .setStyle(discord_js_1.ButtonStyle.Danger), new discord_js_1.ButtonBuilder()
        .setCustomId(exports.PURGE_BUTTON_CANCEL)
        .setLabel("Cancelar")
        .setStyle(discord_js_1.ButtonStyle.Secondary));
}
function buildPurgeConfirmationEmbed() {
    return new discord_js_1.EmbedBuilder()
        .setTitle("Apagar dados do servidor")
        .setColor(embedResponse_1.EMBED.warn)
        .setDescription([
        "Esta ação remove **todos** os registros deste servidor no bot:",
        "· eventos, participantes e snapshots",
        "· agregados mensais e logs administrativos",
        "",
        "**É irreversível.** Clique em **Apagar todos os dados** apenas se tiver certeza.",
    ].join("\n"));
}
/** Mensagens ephemeral não suportam `message.edit()` pelo canal — usa webhook da interação. */
async function editPurgeResult(interaction, options) {
    try {
        await interaction.editReply(options);
    }
    catch (e) {
        const code = e && typeof e === "object" && "code" in e ? e.code : undefined;
        if (code === 10008) {
            await interaction.followUp({
                embeds: options.embeds,
                components: options.components,
                files: options.files,
                ephemeral: true,
            });
            return;
        }
        throw e;
    }
}
async function handlePurgeDataButton(interaction, ctx) {
    if (!interaction.inGuild() || !interaction.guildId) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Erro", "Este botão só funciona dentro de um servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const m = interaction.member;
    if (!m || typeof m === "string" || !("roles" in m)) {
        await interaction.reply({
            embeds: [(0, embedResponse_1.embedResponse)("Erro", "Não foi possível verificar suas permissões.", embedResponse_1.EMBED.error)],
            ephemeral: true,
        });
        return;
    }
    if (!(0, permissions_1.isAdmin)(m)) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Sem permissão", "Apenas administradores podem confirmar esta ação.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const id = interaction.customId;
    if (id === exports.PURGE_BUTTON_CANCEL) {
        await interaction.update({
            embeds: [
                (0, embedResponse_1.embedResponse)("Cancelado", "Nenhum dado foi apagado.", embedResponse_1.EMBED.neutral),
            ],
            components: [],
        });
        return;
    }
    if (id !== exports.PURGE_BUTTON_CONFIRM)
        return;
    await interaction.deferUpdate();
    try {
        const stats = await ctx.eventService.deleteAllGuildData(interaction.guildId);
        await editPurgeResult(interaction, {
            embeds: [
                (0, embedResponse_1.embedResponse)("Dados apagados", [
                    "Todos os registros deste servidor foram removidos do banco de dados do bot.",
                    "",
                    `· Eventos removidos: **${stats.eventsRemoved}**`,
                    `· Agregados mensais: **${stats.monthlyRowsRemoved}**`,
                    `· Logs administrativos: **${stats.adminLogsRemoved}**`,
                ].join("\n"), embedResponse_1.EMBED.ok),
            ],
            components: [],
        });
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : "Erro ao apagar dados.";
        console.error("[purge]", e);
        try {
            await editPurgeResult(interaction, {
                embeds: [(0, embedResponse_1.embedResponse)("Erro ao apagar", msg, embedResponse_1.EMBED.error)],
                components: [],
            });
        }
        catch (e2) {
            console.error("[purge] Falha ao mostrar erro:", e2);
        }
    }
}
