"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleAnaliseButton = handleAnaliseButton;
const analiseEmbeds_1 = require("../utils/analiseEmbeds");
const embedResponse_1 = require("../utils/embedResponse");
const permissions_1 = require("../utils/permissions");
async function handleAnaliseButton(interaction, ctx) {
    const parsed = (0, analiseEmbeds_1.parseAnaliseCustomId)(interaction.customId);
    if (!parsed) {
        if (interaction.customId.includes(":lbl:") || interaction.customId.endsWith(":lbl")) {
            await interaction.deferUpdate();
            return;
        }
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Interação inválida", "Este botão não é válido.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    if (!interaction.guildId || !interaction.guild) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Servidor necessário", "Use este botão dentro de um servidor.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    const member = interaction.member;
    if (!member || typeof member === "string" || !("roles" in member) || !(0, permissions_1.isStaff)(member)) {
        await interaction.reply({
            embeds: [
                (0, embedResponse_1.embedResponse)("Sem permissão", "Apenas staff pode navegar na análise de eventos.", embedResponse_1.EMBED.error),
            ],
            ephemeral: true,
        });
        return;
    }
    await interaction.deferUpdate();
    const { year, month, page, view } = parsed;
    if (view === "rank") {
        const ranking = await ctx.reportService.getRanking(interaction.guildId, year, month, 50);
        const payload = (0, analiseEmbeds_1.buildAnaliseRankPayload)({ year, month, page, ranking });
        await interaction.editReply(payload);
        return;
    }
    const events = await ctx.eventService.listEventsForPeriod(interaction.guildId, year, month);
    const report = await ctx.reportService.getPeriodReport(interaction.guildId, year, month);
    const payload = (0, analiseEmbeds_1.buildAnaliseListPayload)({
        year,
        month,
        page,
        events,
        aggregate: report.aggregate,
    });
    await interaction.editReply(payload);
}
