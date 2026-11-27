"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildStaffFinishDmEmbeds = buildStaffFinishDmEmbeds;
exports.sendStaffFinishDm = sendStaffFinishDm;
const discord_js_1 = require("discord.js");
const eventDate_1 = require("./eventDate");
const memberLabel_1 = require("./memberLabel");
const sheetReportRow_1 = require("./sheetReportRow");
const text_1 = require("./text");
const embeds_1 = require("./embeds");
function buildStaffFinishDmEmbeds(event, stats, sheetRow, reportUrl, finalizedByUserId, sheetsAutoSynced) {
    const { snapshot, buckets } = stats;
    const endedAt = event.ended_at;
    const summary = new discord_js_1.EmbedBuilder()
        .setTitle("Evento finalizado — dados do relatório")
        .setColor(0x5865f2)
        .setDescription(`Você finalizou **${(0, eventDate_1.eventBaseNameForSheet)(event.name)}** (\`${event.id}\`). Guarde estes dados para o **Report das dinâmicas**.`)
        .addFields({
        name: "Início",
        value: `<t:${Math.floor(event.started_at.getTime() / 1000)}:F>`,
        inline: true,
    }, {
        name: "Fim",
        value: endedAt ? `<t:${Math.floor(endedAt.getTime() / 1000)}:F>` : "—",
        inline: true,
    }, { name: "Canal", value: `<#${event.channel_id}>`, inline: true }, { name: "Host (organizador)", value: `<@${event.organizer_id}>`, inline: true }, { name: "Finalizado por", value: `<@${finalizedByUserId}>`, inline: true }, {
        name: "Resumo",
        value: [
            `Participantes únicos: **${snapshot.unique_participants}**`,
            `Total de mensagens: **${snapshot.total_messages}**`,
            `Só botão: ${snapshot.count_button_only} | Só msg: ${snapshot.count_message_only} | Ambos: ${snapshot.count_both}`,
        ].join("\n"),
        inline: false,
    });
    const sheetEmbed = new discord_js_1.EmbedBuilder()
        .setTitle("Linha para a planilha")
        .setColor(0x57f287)
        .addFields({ name: "Dia", value: sheetRow.dia, inline: true }, { name: "Dinâmica", value: sheetRow.dinamica, inline: true }, { name: "Participantes únicos", value: sheetRow.participantesUnicos, inline: true }, { name: "Total de mensagens", value: sheetRow.totalMensagens, inline: true }, { name: "Host", value: sheetRow.host, inline: true }, {
        name: "Copiar (tab)",
        value: `\`\`\`\n${(0, sheetReportRow_1.formatSheetReportRowCopyPaste)(sheetRow)}\n\`\`\``,
        inline: false,
    });
    const instructions = new discord_js_1.EmbedBuilder()
        .setTitle("Próximo passo: Report das dinâmicas")
        .setColor(0xfee75c)
        .setDescription([
        "Envie o relatório desta dinâmica na planilha **Report das dinâmicas**:",
        reportUrl,
        "",
        "Use os valores acima nas colunas **Dia · Dinâmica · Participantes único · Total de Mensagens · Host**.",
        sheetsAutoSynced
            ? "_O bot já tentou acrescentar esta linha automaticamente na planilha (se configurado)._"
            : "_Preencha a planilha manualmente com os dados acima._",
    ].join("\n"));
    const participants = new discord_js_1.EmbedBuilder()
        .setTitle("Participantes")
        .setColor(0x2f3136)
        .addFields({ name: "Apenas botão", value: (0, text_1.formatUserList)(buckets.buttonOnly), inline: false }, { name: "Apenas mensagens", value: (0, text_1.formatUserList)(buckets.messageOnly), inline: false }, { name: "Botão e mensagens", value: (0, text_1.formatUserList)(buckets.both), inline: false });
    return [summary, sheetEmbed, instructions, participants];
}
async function sendStaffFinishDm(staff, guild, event, stats, reportUrl, sheetsAutoSynced) {
    const hostLabel = await (0, memberLabel_1.resolveMemberLabel)(guild, event.organizer_id);
    const sheetRow = (0, sheetReportRow_1.buildSheetReportRow)(event, stats, hostLabel);
    const embeds = buildStaffFinishDmEmbeds(event, stats, sheetRow, reportUrl, staff.id, sheetsAutoSynced);
    try {
        const dm = await staff.createDM();
        const { row: addPointsRow, expiresAtSec } = (0, embeds_1.buildFinishAddPointsRow)(event.id);
        const withNote = embeds.map((e, i) => {
            if (i !== 0)
                return e;
            return e.setFooter({
                text: `Botão Adicionar pontos válido até ${new Date(expiresAtSec * 1000).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })} (1h).`,
            });
        });
        const dmMsg = await dm.send({
            embeds: withNote,
            components: [addPointsRow],
        });
        (0, embeds_1.scheduleClearMessageComponents)(dmMsg);
        return true;
    }
    catch {
        return false;
    }
}
