"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildEventAnnouncementEmbed = buildEventAnnouncementEmbed;
exports.buildParticipateRow = buildParticipateRow;
exports.buildViewParticipantsRow = buildViewParticipantsRow;
exports.buildFinishAddPointsRow = buildFinishAddPointsRow;
exports.scheduleClearMessageComponents = scheduleClearMessageComponents;
exports.buildEventClosingReminderEmbed = buildEventClosingReminderEmbed;
exports.buildThankYouEmbeds = buildThankYouEmbeds;
exports.buildFullParticipantBucketEmbeds = buildFullParticipantBucketEmbeds;
const discord_js_1 = require("discord.js");
const constants_1 = require("./constants");
const embedResponse_1 = require("./embedResponse");
const text_1 = require("./text");
const BRAND = 0x5865f2;
const PARTICIPANT_FIELD_MAX = 1024;
function formatParticipantFieldValue(participants) {
    if (participants.length === 0)
        return "_Ninguém registrado ainda._";
    const sorted = [...participants].sort((a, b) => a.user_id.localeCompare(b.user_id));
    const mentions = sorted.map((p) => `<@${p.user_id}>`);
    let out = "";
    let shown = 0;
    for (const m of mentions) {
        const next = out ? `${out}, ${m}` : m;
        if (next.length > PARTICIPANT_FIELD_MAX - 24) {
            const rest = mentions.length - shown;
            return `${out}…\n_+${rest} participante(s)._`;
        }
        out = next;
        shown++;
    }
    return out;
}
function buildEventAnnouncementEmbed(event, organizerTag, participants = []) {
    const dur = event.planned_duration_seconds != null
        ? `${Math.floor(event.planned_duration_seconds / 60)} min (planejada)`
        : "Até encerramento manual";
    return new discord_js_1.EmbedBuilder()
        .setTitle(`Evento: ${event.name}`.slice(0, 256))
        .setDescription(event.description ?? "_Sem descrição_")
        .setColor(BRAND)
        .addFields({ name: "Organizador", value: organizerTag, inline: true }, { name: "ID do evento", value: `\`${event.id}\``, inline: true }, { name: "Duração planejada", value: dur, inline: true }, {
        name: "Início",
        value: `<t:${Math.floor(event.started_at.getTime() / 1000)}:F>`,
        inline: false,
    }, {
        name: `Participantes (${participants.length})`,
        value: formatParticipantFieldValue(participants),
        inline: false,
    })
        .setFooter({
        text: "Use Participar para entrar ou Sair para remover seu nome da lista (enquanto o evento estiver ativo).",
    });
}
function buildParticipateRow(eventId) {
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId((0, constants_1.buildParticipatePromptId)(eventId))
        .setLabel("Participar da dinâmica")
        .setStyle(discord_js_1.ButtonStyle.Primary), new discord_js_1.ButtonBuilder()
        .setCustomId((0, constants_1.buildLeavePromptId)(eventId))
        .setLabel("Sair da dinâmica")
        .setStyle(discord_js_1.ButtonStyle.Danger));
}
/** Botões das estatísticas em /evento detalhes (sem expiração). */
function buildViewParticipantsRow(eventId) {
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId((0, constants_1.buildViewParticipantsId)(eventId))
        .setLabel("Ver todos os participantes")
        .setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder()
        .setCustomId((0, constants_1.buildAddPointsId)(eventId))
        .setLabel("Adicionar pontos")
        .setStyle(discord_js_1.ButtonStyle.Success));
}
/**
 * Só o botão de pontos após finalizar — válido por `ADD_POINTS_BUTTON_TTL_MS` (1h).
 * @returns {{ row: ActionRowBuilder, expiresAtSec: number }}
 */
function buildFinishAddPointsRow(eventId) {
    const expiresAtSec = Math.floor((Date.now() + constants_1.ADD_POINTS_BUTTON_TTL_MS) / 1000);
    const row = new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId((0, constants_1.buildAddPointsId)(eventId, expiresAtSec))
        .setLabel("Adicionar pontos")
        .setStyle(discord_js_1.ButtonStyle.Success));
    return { row, expiresAtSec };
}
/** Remove os componentes da mensagem após o TTL (se o bot continuar ligado). */
function scheduleClearMessageComponents(message, delayMs = constants_1.ADD_POINTS_BUTTON_TTL_MS) {
    const timer = setTimeout(() => {
        void message.edit({ components: [] }).catch(() => {
            // mensagem apagada ou sem permissão
        });
    }, delayMs);
    if (typeof timer.unref === "function")
        timer.unref();
}
/**
 * Embeds com **todos** os participantes como `<@ID>` em cada categoria de estatística.
 * Quebra em vários embeds se a lista passar do limite de descrição.
 */
function buildFullParticipantBucketEmbeds(buckets, eventName) {
    const sections = [
        { name: "Apenas botão", ids: buckets.buttonOnly, color: 0x5865f2 },
        { name: "Apenas mensagens", ids: buckets.messageOnly, color: 0xfee75c },
        { name: "Botão e mensagens", ids: buckets.both, color: 0x57f287 },
    ];
    const embeds = [];
    const titlePrefix = eventName ? `${eventName} — ` : "";
    for (const section of sections) {
        const lines = (0, text_1.formatAllUserMentions)(section.ids);
        const chunks = (0, text_1.chunkLines)(lines, 3900);
        for (let i = 0; i < chunks.length; i++) {
            const suffix = chunks.length > 1 ? ` (${i + 1}/${chunks.length})` : "";
            embeds.push(new discord_js_1.EmbedBuilder()
                .setTitle(`${titlePrefix}${section.name} (${section.ids.length})${suffix}`.slice(0, 256))
                .setDescription(chunks[i])
                .setColor(section.color));
        }
    }
    return embeds;
}
/** Aviso antes de encerrar: quem já confirmou pelo botão e lembrete para quem só mandou mensagem. */
function buildEventClosingReminderEmbed(params) {
    const { eventName, moderatorMention, registeredUserIds, messageOnlyUserIds } = params;
    const pending = messageOnlyUserIds.length;
    return new discord_js_1.EmbedBuilder()
        .setTitle("Evento a finalizar")
        .setColor(embedResponse_1.EMBED.warn)
        .setDescription([
        `**${eventName}** vai ser encerrado por ${moderatorMention}.`,
        "",
        "Se você **mandou mensagens no canal** do evento mas **ainda não clicou em Participar da dinâmica**, confirme **agora** (no anúncio original ou nos botões desta mensagem) para **registar a participação** e não ficar de fora do registo oficial.",
        pending > 0
            ? `\n_Há **${pending}** membro(s) com mensagens contabilizadas que ainda não confirmaram pelo botão — receberam menção no canal._`
            : "",
    ]
        .filter(Boolean)
        .join("\n"))
        .addFields({
        name: `Já registraram participação — botão (${registeredUserIds.length})`,
        value: (0, text_1.formatUserList)(registeredUserIds, 25),
        inline: false,
    }, {
        name: `Só mensagens, sem botão ainda (${messageOnlyUserIds.length})`,
        value: (0, text_1.formatUserList)(messageOnlyUserIds, 25),
        inline: false,
    })
        .setFooter({
        text: "Após o encerramento, o botão deixará de funcionar. Quem confirmar a tempo entra no registo como nos eventos anteriores.",
    });
}
function buildThankYouEmbeds(stats, eventName, expiresAtSec) {
    const { snapshot, buckets } = stats;
    const ttlNote = expiresAtSec
        ? `\n\nBotão **Adicionar pontos** disponível até <t:${expiresAtSec}:R> (<t:${expiresAtSec}:t>).`
        : "";
    const main = new discord_js_1.EmbedBuilder()
        .setTitle("Evento finalizado — obrigado!")
        .setDescription(`**${eventName}** foi finalizado com sucesso.${ttlNote}`)
        .setColor(0x57f287)
        .addFields({
        name: "Apenas botão",
        value: (0, text_1.formatUserList)(buckets.buttonOnly),
        inline: false,
    }, {
        name: "Apenas mensagens",
        value: (0, text_1.formatUserList)(buckets.messageOnly),
        inline: false,
    }, {
        name: "Botão e mensagens",
        value: (0, text_1.formatUserList)(buckets.both),
        inline: false,
    }, {
        name: "Resumo",
        value: [
            `Participantes únicos: **${snapshot.unique_participants}**`,
            `Total de mensagens: **${snapshot.total_messages}**`,
            `Só botão: ${snapshot.count_button_only} | Só msg: ${snapshot.count_message_only} | Ambos: ${snapshot.count_both}`,
        ].join("\n"),
        inline: false,
    })
        .setFooter({
        text: expiresAtSec
            ? "O botão de pontos some automaticamente após 1 hora."
            : "Evento finalizado.",
    });
    const ranking = stats.perUserMessages.slice(0, 15);
    const rankEmbed = ranking.length > 0
        ? new discord_js_1.EmbedBuilder()
            .setTitle("Mensagens por participante (top 15)")
            .setColor(BRAND)
            .setDescription(ranking.map((r, i) => `${i + 1}. <@${r.userId}> — **${r.count}**`).join("\n"))
        : null;
    return rankEmbed ? [main, rankEmbed] : [main];
}
