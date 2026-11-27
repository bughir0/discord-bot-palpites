"use strict";
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder, } = require("discord.js");
const { parseEmbedColor } = require("../../utils/helpers");
const DEFAULT_COLOR = '#5B4B8A';
const CLOSED_COLOR = 0xed4245;
const PRIORITIES = {
    baixa: { label: 'Baixa', emoji: '🟢' },
    media: { label: 'Média', emoji: '🟡' },
    alta: { label: 'Alta', emoji: '🟠' },
    urgente: { label: 'Urgente', emoji: '🔴' },
};
const DEFAULT_PANEL_DESCRIPTION = 'Precisa de ajuda? Abra um atendimento privado com a equipe.\n\n' +
    '> Só você e a staff enxergam o canal criado.\n' +
    '> Evite abrir vários tickets para o mesmo assunto.';
function priorityInfo(priority) {
    return PRIORITIES[priority] ?? PRIORITIES.media;
}
function priorityLabel(priority) {
    const info = priorityInfo(priority);
    return `${info.emoji} ${info.label}`;
}
function color(hex) {
    return parseEmbedColor(hex ?? DEFAULT_COLOR);
}
function ticketTag(ticket) {
    return `#${String(ticket.number).padStart(4, '0')}`;
}
/** Emoji Unicode ou personalizado (<:nome:id>). Texto comum é ignorado para não quebrar o painel. */
const EMOJI_RE = /^(<a?:\w{2,32}:\d{17,20}>|(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[‍️⃣#*0-9])+)$/u;
function isEmojiValido(raw) {
    const value = (raw ?? '').trim();
    return value.length > 0 && value.length <= 64 && EMOJI_RE.test(value) && !/^[0-9#*]+$/.test(value);
}
function parseEmoji(raw) {
    const value = (raw ?? '').trim();
    return isEmojiValido(value) ? value : null;
}
function buildPanelEmbed(settings, types) {
    const embed = new EmbedBuilder()
        .setColor(color(settings?.panel_color))
        .setTitle(settings?.panel_title ?? '🎫 Central de Atendimento')
        .setDescription(settings?.panel_description ?? DEFAULT_PANEL_DESCRIPTION);
    if (types.length > 0) {
        embed.addFields({
            name: '📂 Assuntos disponíveis',
            value: types
                .map((type) => `${parseEmoji(type.emoji) ?? '•'} **${type.label}**` +
                (type.description ? ` — ${type.description}` : ''))
                .join('\n')
                .slice(0, 1024),
        });
    }
    if (settings?.panel_image)
        embed.setImage(settings.panel_image);
    embed.setFooter({ text: settings?.panel_footer ?? 'Clique abaixo para abrir seu atendimento' });
    return embed;
}
function buildPanelComponents(types) {
    if (types.length === 0) {
        return [
            new ActionRowBuilder().addComponents(new ButtonBuilder()
                .setCustomId('tkt:open-btn:0')
                .setLabel('Abrir atendimento')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🎫')),
        ];
    }
    if (types.length === 1) {
        const type = types[0];
        const button = new ButtonBuilder()
            .setCustomId(`tkt:open-btn:${type.id}`)
            .setLabel(type.label.slice(0, 80))
            .setStyle(ButtonStyle.Success);
        const emoji = parseEmoji(type.emoji);
        if (emoji)
            button.setEmoji(emoji);
        return [new ActionRowBuilder().addComponents(button)];
    }
    const select = new StringSelectMenuBuilder()
        .setCustomId('tkt:open')
        .setPlaceholder('Escolha o assunto do atendimento')
        .setMinValues(1)
        .setMaxValues(1);
    for (const type of types.slice(0, 25)) {
        const option = {
            label: type.label.slice(0, 100),
            value: String(type.id),
        };
        if (type.description)
            option.description = type.description.slice(0, 100);
        const emoji = parseEmoji(type.emoji);
        if (emoji)
            option.emoji = emoji;
        select.addOptions(option);
    }
    return [new ActionRowBuilder().addComponents(select)];
}
function buildTicketEmbed(ticket, { type, opener, settings, participants = [] }) {
    const embed = new EmbedBuilder()
        .setColor(color(type?.color ?? settings?.panel_color))
        .setTitle(`🎫 Atendimento ${ticketTag(ticket)}`)
        .setDescription((settings?.welcome_message ?? 'Descreva sua solicitação com o máximo de detalhes. A equipe responde por aqui.')
        .replace(/\{usuario\}/g, `<@${ticket.user_id}>`)
        .replace(/\{numero\}/g, ticketTag(ticket))
        .replace(/\{tipo\}/g, ticket.type_label ?? 'Atendimento'))
        .addFields({ name: '👤 Aberto por', value: opener ? `<@${opener.id}>` : `<@${ticket.user_id}>`, inline: true }, { name: '📂 Assunto', value: ticket.type_label ?? 'Geral', inline: true }, { name: '🚦 Prioridade', value: priorityLabel(ticket.priority), inline: true }, {
        name: '🙋 Atendente',
        value: ticket.claimed_by ? `<@${ticket.claimed_by}>` : '_Aguardando a equipe_',
        inline: true,
    }, { name: '🔒 Status', value: ticket.locked ? 'Trancado' : 'Aberto', inline: true })
        .setFooter({ text: `Ticket ${ticketTag(ticket)} · use os botões abaixo` })
        .setTimestamp();
    if (Array.isArray(ticket.answers) && ticket.answers.length > 0) {
        embed.addFields({
            name: '📝 Respostas do formulário',
            value: ticket.answers
                .map((answer) => `**${answer.label}**\n${answer.value || '—'}`)
                .join('\n\n')
                .slice(0, 1024),
        });
    }
    if (participants.length > 0) {
        embed.addFields({
            name: '👥 Convidados',
            value: participants.map((p) => `<@${p.user_id}>`).join(', ').slice(0, 1024),
        });
    }
    return embed;
}
function buildTicketComponents(ticket, settings) {
    const row = new ActionRowBuilder();
    row.addComponents(new ButtonBuilder()
        .setCustomId(`tkt:close:${ticket.id}`)
        .setLabel('Fechar atendimento')
        .setStyle(ButtonStyle.Danger)
        .setEmoji('🔒'));
    if (settings?.claim_enabled) {
        row.addComponents(ticket.claimed_by
            ? new ButtonBuilder()
                .setCustomId(`tkt:unclaim:${ticket.id}`)
                .setLabel('Liberar')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('🙌')
            : new ButtonBuilder()
                .setCustomId(`tkt:claim:${ticket.id}`)
                .setLabel('Assumir')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🙋'));
    }
    row.addComponents(new ButtonBuilder()
        .setCustomId(`tkt:transcript:${ticket.id}`)
        .setLabel('Transcript')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('📄'));
    return [row];
}
function buildClosedEmbed(ticket, { closerId, reason, url }) {
    const embed = new EmbedBuilder()
        .setColor(CLOSED_COLOR)
        .setTitle(`🔒 Atendimento ${ticketTag(ticket)} encerrado`)
        .setDescription(`Fechado por ${closerId ? `<@${closerId}>` : 'sistema'}` +
        (reason ? `\n**Motivo:** ${reason}` : '') +
        '\n\nA equipe pode **reabrir** ou **excluir** este canal nos botões abaixo.')
        .addFields({ name: '👤 Aberto por', value: `<@${ticket.user_id}>`, inline: true }, { name: '📂 Assunto', value: ticket.type_label ?? 'Geral', inline: true }, { name: '📄 Transcript', value: url ? `[abrir no navegador](${url})` : 'Enviado como arquivo HTML', inline: true })
        .setTimestamp();
    return embed;
}
function buildClosedComponents(ticket, url) {
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder()
        .setCustomId(`tkt:reopen:${ticket.id}`)
        .setLabel('Reabrir')
        .setStyle(ButtonStyle.Success)
        .setEmoji('♻️'), new ButtonBuilder()
        .setCustomId(`tkt:delete:${ticket.id}`)
        .setLabel('Excluir canal')
        .setStyle(ButtonStyle.Danger)
        .setEmoji('🗑️'));
    if (url) {
        row.addComponents(new ButtonBuilder().setLabel('Ver transcript').setStyle(ButtonStyle.Link).setURL(url));
    }
    return [row];
}
function buildDeleteConfirmComponents(ticket) {
    return [
        new ActionRowBuilder().addComponents(new ButtonBuilder()
            .setCustomId(`tkt:delete-yes:${ticket.id}`)
            .setLabel('Sim, excluir o canal')
            .setStyle(ButtonStyle.Danger), new ButtonBuilder()
            .setCustomId(`tkt:delete-no:${ticket.id}`)
            .setLabel('Cancelar')
            .setStyle(ButtonStyle.Secondary)),
    ];
}
function buildLogEmbed(title, description, hex) {
    return new EmbedBuilder()
        .setColor(color(hex))
        .setTitle(title)
        .setDescription(description)
        .setTimestamp();
}
module.exports = {
    isEmojiValido,
    PRIORITIES,
    priorityInfo,
    priorityLabel,
    ticketTag,
    buildPanelEmbed,
    buildPanelComponents,
    buildTicketEmbed,
    buildTicketComponents,
    buildClosedEmbed,
    buildClosedComponents,
    buildDeleteConfirmComponents,
    buildLogEmbed,
};
