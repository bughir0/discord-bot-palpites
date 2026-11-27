"use strict";
const { AttachmentBuilder, ChannelType, PermissionFlagsBits } = require("discord.js");
const { env } = require("../../config");
const { log } = require("../../utils/logger");
const { isSiteAdmin } = require("../../utils/discord-admin");
const store = require("./store");
const ui = require("./ui");
const { generateTranscript } = require("./transcript");
const OPENER_ALLOW = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks,
    PermissionFlagsBits.AddReactions,
];
const STAFF_ALLOW = [...OPENER_ALLOW, PermissionFlagsBits.ManageMessages];
const BOT_ALLOW = [...STAFF_ALLOW, PermissionFlagsBits.ManageChannels];
class TicketError extends Error {
}
function fail(message) {
    throw new TicketError(message);
}
/** SQLite grava datetime('now') em UTC sem timezone. */
function parseSqlDate(value) {
    if (!value)
        return null;
    const iso = String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
}
function staffRoleIdsFor(settings, type) {
    const fromType = type?.staff_role_ids_list ?? [];
    const fromSettings = settings?.staff_role_ids_list ?? [];
    return [...new Set([...fromType, ...fromSettings])];
}
/** Staff = admin do servidor, admin do painel ou cargo de suporte configurado. */
function isTicketStaff(member, settings, type) {
    if (!member)
        return false;
    if (typeof member.permissions !== 'string' && member.permissions?.has?.(PermissionFlagsBits.ManageGuild))
        return true;
    if (isSiteAdmin(member))
        return true;
    const roleIds = staffRoleIdsFor(settings, type);
    if (roleIds.length === 0)
        return false;
    return roleIds.some((id) => member.roles?.cache?.has(id));
}
function slugify(value, fallback = 'ticket') {
    const slug = String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^-|-$/g, '');
    return slug || fallback;
}
function buildChannelName(settings, { number, username, typeLabel }) {
    const format = settings?.name_format || 'ticket-{numero}';
    const raw = format
        .replace(/\{numero\}/g, String(number).padStart(4, '0'))
        .replace(/\{usuario\}/g, username ?? 'membro')
        .replace(/\{tipo\}/g, typeLabel ?? 'geral');
    return slugify(raw).slice(0, 95);
}
async function resolveChannel(client, channelId) {
    if (!channelId)
        return null;
    try {
        const channel = await client.channels.fetch(channelId);
        return channel ?? null;
    }
    catch {
        return null;
    }
}
async function displayName(guild, userId, fallback = null) {
    if (!userId)
        return fallback;
    try {
        const member = await guild.members.fetch(userId);
        return member.displayName;
    }
    catch {
        try {
            const user = await guild.client.users.fetch(userId);
            return user.username;
        }
        catch {
            return fallback ?? userId;
        }
    }
}
async function sendLog(client, settings, payload) {
    const channelId = settings?.log_channel_id ?? env.coLogChannelId;
    const channel = await resolveChannel(client, channelId);
    if (!channel?.isSendable?.())
        return false;
    try {
        await channel.send(payload);
        return true;
    }
    catch (error) {
        log.error('[tickets] Falha ao enviar log:', error);
        return false;
    }
}
/** Membros com abertura em andamento (clique duplo não cria dois canais). */
const abrindo = new Set();
/** Tickets "abertos" cujo canal foi apagado à mão saem da conta (senão o membro fica travado). */
async function limparTicketsSemCanal(guild, tickets) {
    const vivos = [];
    for (const t of tickets) {
        if (!t.channel_id) {
            store.markDeleted(t.id);
            continue;
        }
        const existe = guild.channels.cache.has(t.channel_id) ||
            Boolean(await guild.channels.fetch(t.channel_id).catch(() => null));
        if (existe)
            vivos.push(t);
        else
            store.markDeleted(t.id);
    }
    return vivos;
}
async function openTicket(args) {
    const chave = `${args.interaction.guild.id}:${args.interaction.user.id}`;
    if (abrindo.has(chave))
        fail('Seu atendimento já está sendo criado. Aguarde alguns segundos.');
    abrindo.add(chave);
    try {
        return await openTicketInterno(args);
    }
    finally {
        abrindo.delete(chave);
    }
}
async function openTicketInterno({ interaction, type, answers = [] }) {
    const guild = interaction.guild;
    const settings = store.ensureSettings(guild.id);
    if (store.getBlacklistEntry(guild.id, interaction.user.id)) {
        fail('Você está impedido de abrir atendimentos neste servidor.');
    }
    const abertos = await limparTicketsSemCanal(guild, store.listOpenTicketsByUser(guild.id, interaction.user.id));
    const limite = settings.ticket_limit ?? 1;
    if (limite > 0 && abertos.length >= limite) {
        const lista = abertos.map((t) => (t.channel_id ? `<#${t.channel_id}>` : ui.ticketTag(t))).join(', ');
        fail(`Você já tem **${abertos.length}** atendimento(s) aberto(s): ${lista}\nUse o canal existente ou feche antes de abrir outro.`);
    }
    const parentId = type?.category_id ?? settings.open_category_id ?? null;
    const number = store.takeNextNumber(guild.id);
    const roleIds = staffRoleIdsFor(settings, type).filter((id) => guild.roles.cache.has(id));
    const permissionOverwrites = [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: interaction.user.id, allow: OPENER_ALLOW },
        { id: guild.client.user.id, allow: BOT_ALLOW },
        ...roleIds.map((id) => ({ id, allow: STAFF_ALLOW })),
    ];
    let channel;
    try {
        channel = await guild.channels.create({
            name: buildChannelName(settings, {
                number,
                username: interaction.user.username,
                typeLabel: type?.label,
            }),
            type: ChannelType.GuildText,
            parent: parentId,
            topic: `Ticket #${String(number).padStart(4, '0')} · aberto por ${interaction.user.tag} · ${type?.label ?? 'Geral'}`,
            permissionOverwrites,
            reason: `Ticket #${number} aberto por ${interaction.user.tag}`,
        });
    }
    catch (error) {
        log.error('[tickets] Falha ao criar canal:', error);
        fail('Não consegui criar o canal do atendimento. Confira se tenho permissão de **Gerenciar Canais** e se a categoria configurada existe.');
    }
    const ticket = store.createTicket({
        guildId: guild.id,
        number,
        channelId: channel.id,
        typeId: type?.id ?? null,
        typeLabel: type?.label ?? 'Geral',
        userId: interaction.user.id,
        username: interaction.user.username,
        priority: type?.priority ?? 'media',
        answers,
    });
    const mentions = [`<@${interaction.user.id}>`, ...roleIds.map((id) => `<@&${id}>`)].join(' ');
    const message = await channel.send({
        content: mentions,
        embeds: [ui.buildTicketEmbed(ticket, { type, opener: interaction.user, settings })],
        components: ui.buildTicketComponents(ticket, settings),
    });
    store.setTicketMessage(ticket.id, message.id);
    try {
        await message.pin();
    }
    catch {
        // sem permissão para fixar — segue normalmente
    }
    await sendLog(interaction.client, settings, {
        embeds: [
            ui.buildLogEmbed('🎫 Ticket aberto', `${ui.ticketTag(ticket)} · ${ticket.type_label}\n` +
                `Aberto por <@${interaction.user.id}> em <#${channel.id}>`, settings.panel_color),
        ],
    });
    return { ticket: store.getTicketById(ticket.id), channel };
}
async function refreshTicketMessage(channel, ticket, settings, type) {
    if (!ticket.message_id)
        return;
    try {
        const message = await channel.messages.fetch(ticket.message_id);
        const opener = await channel.client.users.fetch(ticket.user_id).catch(() => null);
        await message.edit({
            embeds: [
                ui.buildTicketEmbed(ticket, {
                    type,
                    opener,
                    settings,
                    participants: store.listParticipants(ticket.id),
                }),
            ],
            components: ticket.status === 'open' ? ui.buildTicketComponents(ticket, settings) : [],
        });
    }
    catch {
        // mensagem apagada — ignora
    }
}
async function buildTranscriptFor(client, ticket, channel) {
    const guild = channel.guild;
    const participants = store.listParticipants(ticket.id);
    const participantsLabel = (await Promise.all(participants.map((p) => displayName(guild, p.user_id)))).join(', ');
    return generateTranscript({
        ticket,
        channel,
        guild,
        openedByLabel: (await displayName(guild, ticket.user_id, ticket.username)) ?? 'Desconhecido',
        claimedByLabel: ticket.claimed_by ? await displayName(guild, ticket.claimed_by) : null,
        closedByLabel: ticket.closed_by ? await displayName(guild, ticket.closed_by) : null,
        reason: ticket.close_reason,
        participantsLabel,
    });
}
const fechando = new Set();
async function closeTicket(args) {
    const id = args.ticket.id;
    if (fechando.has(id))
        fail('Este atendimento já está sendo fechado.');
    fechando.add(id);
    try {
        // Relê do banco: o objeto recebido pode estar desatualizado (clique duplo, auto-fechar).
        const atual = store.getTicketById(id) ?? args.ticket;
        return await closeTicketInterno({ ...args, ticket: atual });
    }
    finally {
        fechando.delete(id);
    }
}
async function closeTicketInterno({ client, ticket, closerId, reason }) {
    if (ticket.status !== 'open')
        fail('Este atendimento já está fechado.');
    const settings = store.ensureSettings(ticket.guild_id);
    const channel = await resolveChannel(client, ticket.channel_id);
    if (!channel) {
        const closed = store.markClosed(ticket.id, { closedBy: closerId, reason });
        return { ticket: closed, transcript: null };
    }
    const pending = { ...ticket, closed_by: closerId, close_reason: reason, closed_at: new Date().toISOString() };
    let transcript = null;
    try {
        transcript = await buildTranscriptFor(client, pending, channel);
    }
    catch (error) {
        log.error('[tickets] Falha ao gerar transcript:', error);
    }
    const closed = store.markClosed(ticket.id, {
        closedBy: closerId,
        reason,
        transcriptFile: transcript?.filename ?? null,
        transcriptUrl: transcript?.url ?? null,
        messageCount: transcript?.messageCount ?? null,
    });
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    await refreshTicketMessage(channel, closed, settings, type);
    // Quem abriu e quem foi adicionado deixam de escrever no ticket fechado.
    const calar = [closed.user_id, ...store.listParticipants(closed.id).map((p) => p.user_id ?? p)];
    for (const userId of new Set(calar.filter(Boolean))) {
        try {
            await channel.permissionOverwrites.edit(userId, { SendMessages: false });
        }
        catch {
            // membro pode ter saído do servidor
        }
    }
    if (settings.closed_category_id && channel.parentId !== settings.closed_category_id) {
        await channel.setParent(settings.closed_category_id, { lockPermissions: false }).catch(() => null);
    }
    if (!channel.name.startsWith('fechado-')) {
        await channel.setName(`fechado-${channel.name}`.slice(0, 100)).catch(() => null);
    }
    await channel
        .send({
        embeds: [ui.buildClosedEmbed(closed, { closerId, reason, url: transcript?.url })],
        components: ui.buildClosedComponents(closed, transcript?.url),
    })
        .catch(() => null);
    const files = transcript ? [new AttachmentBuilder(transcript.filePath, { name: transcript.filename })] : [];
    const logChannelId = settings.transcript_channel_id ?? settings.log_channel_id ?? env.coLogChannelId;
    const logChannel = await resolveChannel(client, logChannelId);
    if (logChannel?.isSendable?.()) {
        await logChannel
            .send({
            embeds: [
                ui.buildLogEmbed('🔒 Ticket fechado', `${ui.ticketTag(closed)} · ${closed.type_label}\n` +
                    `Aberto por <@${closed.user_id}>\n` +
                    `Fechado por ${closerId ? `<@${closerId}>` : 'sistema'}` +
                    (reason ? `\n**Motivo:** ${reason}` : '') +
                    (transcript?.url ? `\n[Ver transcript](${transcript.url})` : ''), settings.panel_color),
            ],
            files,
        })
            .catch((error) => log.error('[tickets] Falha ao enviar transcript no log:', error));
    }
    if (settings.dm_transcript && transcript) {
        try {
            const user = await client.users.fetch(closed.user_id);
            await user.send({
                embeds: [
                    ui.buildLogEmbed('🔒 Seu atendimento foi encerrado', `Ticket ${ui.ticketTag(closed)} · ${closed.type_label}` +
                        (reason ? `\n**Motivo:** ${reason}` : '') +
                        '\n\nO histórico completo está no arquivo abaixo.', settings.panel_color),
                ],
                files: [new AttachmentBuilder(transcript.filePath, { name: transcript.filename })],
            });
        }
        catch {
            // DM fechada — ignora
        }
    }
    return { ticket: closed, transcript };
}
async function reopenTicket({ client, ticket, staffId }) {
    if (ticket.status === 'open')
        fail('Este atendimento já está aberto.');
    if (ticket.status === 'deleted')
        fail('O canal deste atendimento foi excluído. Abra um novo ticket.');
    const settings = store.ensureSettings(ticket.guild_id);
    const channel = await resolveChannel(client, ticket.channel_id);
    if (!channel)
        fail('Canal do atendimento não encontrado.');
    const reopened = store.markReopened(ticket.id);
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    await channel.permissionOverwrites
        .edit(reopened.user_id, { ViewChannel: true, SendMessages: true })
        .catch(() => null);
    const parentId = type?.category_id ?? settings.open_category_id ?? null;
    if (parentId && channel.parentId !== parentId) {
        await channel.setParent(parentId, { lockPermissions: false }).catch(() => null);
    }
    if (channel.name.startsWith('fechado-')) {
        await channel.setName(channel.name.replace(/^fechado-/, '')).catch(() => null);
    }
    await refreshTicketMessage(channel, reopened, settings, type);
    await channel
        .send({
        embeds: [
            ui.buildLogEmbed('♻️ Atendimento reaberto', `Reaberto por <@${staffId}>. <@${reopened.user_id}>, pode continuar por aqui.`, settings.panel_color),
        ],
    })
        .catch(() => null);
    await sendLog(client, settings, {
        embeds: [
            ui.buildLogEmbed('♻️ Ticket reaberto', `${ui.ticketTag(reopened)} · reaberto por <@${staffId}> em <#${channel.id}>`, settings.panel_color),
        ],
    });
    return { ticket: reopened, channel };
}
async function claimTicket({ client, ticket, staffId }) {
    if (ticket.status !== 'open')
        fail('Este atendimento está fechado.');
    if (ticket.claimed_by === staffId)
        fail('Você já assumiu este atendimento.');
    if (ticket.claimed_by)
        fail(`Este atendimento já foi assumido por <@${ticket.claimed_by}>.`);
    const settings = store.ensureSettings(ticket.guild_id);
    const claimed = store.setClaim(ticket.id, staffId);
    const channel = await resolveChannel(client, ticket.channel_id);
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    if (channel) {
        await refreshTicketMessage(channel, claimed, settings, type);
        await channel
            .send({
            embeds: [
                ui.buildLogEmbed('🙋 Atendimento assumido', `<@${staffId}> assumiu este ticket e vai cuidar do seu caso.`, settings.panel_color),
            ],
        })
            .catch(() => null);
    }
    return claimed;
}
async function unclaimTicket({ client, ticket, staffId }) {
    if (ticket.status !== 'open')
        fail('Este atendimento está fechado.');
    if (!ticket.claimed_by)
        fail('Este atendimento não está assumido por ninguém.');
    const settings = store.ensureSettings(ticket.guild_id);
    const released = store.setClaim(ticket.id, null);
    const channel = await resolveChannel(client, ticket.channel_id);
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    if (channel) {
        await refreshTicketMessage(channel, released, settings, type);
        await channel
            .send({
            embeds: [
                ui.buildLogEmbed('🙌 Atendimento liberado', `<@${staffId}> liberou este ticket. Outro membro da equipe pode assumir.`, settings.panel_color),
            ],
        })
            .catch(() => null);
    }
    return released;
}
async function deleteTicketChannel({ client, ticket, staffId }) {
    const settings = store.ensureSettings(ticket.guild_id);
    const channel = await resolveChannel(client, ticket.channel_id);
    if (ticket.status === 'open' && channel) {
        await closeTicket({ client, ticket, closerId: staffId, reason: 'Canal excluído pela equipe' });
    }
    store.markDeleted(ticket.id);
    await sendLog(client, settings, {
        embeds: [
            ui.buildLogEmbed('🗑️ Canal de ticket excluído', `${ui.ticketTag(ticket)} · excluído por <@${staffId}>`, settings.panel_color),
        ],
    });
    if (channel) {
        await channel.delete(`Ticket #${ticket.number} excluído por ${staffId}`).catch(() => null);
    }
}
async function setPriority({ client, ticket, priority, staffId }) {
    if (!ui.PRIORITIES[priority])
        fail('Prioridade inválida.');
    const settings = store.ensureSettings(ticket.guild_id);
    const updated = store.setPriority(ticket.id, priority);
    const channel = await resolveChannel(client, ticket.channel_id);
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    if (channel) {
        await refreshTicketMessage(channel, updated, settings, type);
        await channel
            .send({
            embeds: [
                ui.buildLogEmbed('🚦 Prioridade atualizada', `<@${staffId}> definiu a prioridade como **${ui.priorityLabel(priority)}**.`, settings.panel_color),
            ],
        })
            .catch(() => null);
    }
    return updated;
}
async function setLock({ client, ticket, locked, staffId }) {
    if (ticket.status !== 'open')
        fail('Este atendimento está fechado. Reabra antes de trancar ou destrancar.');
    const settings = store.ensureSettings(ticket.guild_id);
    const channel = await resolveChannel(client, ticket.channel_id);
    if (!channel)
        fail('Canal do atendimento não encontrado.');
    await channel.permissionOverwrites.edit(ticket.user_id, { SendMessages: !locked }).catch(() => null);
    const updated = store.setLocked(ticket.id, locked);
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    await refreshTicketMessage(channel, updated, settings, type);
    await channel
        .send({
        embeds: [
            ui.buildLogEmbed(locked ? '🔒 Atendimento trancado' : '🔓 Atendimento destrancado', locked
                ? `<@${staffId}> trancou o canal. O autor não pode enviar mensagens.`
                : `<@${staffId}> destrancou o canal. O autor voltou a escrever.`, settings.panel_color),
        ],
    })
        .catch(() => null);
    return updated;
}
async function setTicketMember({ client, ticket, userId, add, staffId }) {
    const channel = await resolveChannel(client, ticket.channel_id);
    if (!channel)
        fail('Canal do atendimento não encontrado.');
    if (userId === ticket.user_id)
        fail('O autor do ticket já tem acesso ao canal.');
    if (ticket.status !== 'open')
        fail('Este atendimento está fechado. Reabra antes de mudar quem participa.');
    if (!add && userId === client.user?.id)
        fail('Não dá para remover o próprio bot do atendimento: ele perderia acesso ao canal.');
    const settings = store.ensureSettings(ticket.guild_id);
    if (add) {
        await channel.permissionOverwrites.edit(userId, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true,
            AttachFiles: true,
        });
        store.addParticipant(ticket.id, userId, staffId);
    }
    else {
        await channel.permissionOverwrites.delete(userId).catch(() => null);
        store.removeParticipant(ticket.id, userId);
    }
    const type = ticket.type_id ? store.getType(ticket.guild_id, ticket.type_id) : null;
    await refreshTicketMessage(channel, store.getTicketById(ticket.id), settings, type);
    await channel
        .send({
        embeds: [
            ui.buildLogEmbed(add ? '👥 Membro adicionado' : '👥 Membro removido', add
                ? `<@${userId}> foi adicionado ao atendimento por <@${staffId}>.`
                : `<@${userId}> foi removido do atendimento por <@${staffId}>.`, settings.panel_color),
        ],
    })
        .catch(() => null);
}
async function publishPanel({ client, guildId, channel }) {
    const settings = store.ensureSettings(guildId);
    const types = store.listTypes(guildId, { onlyEnabled: true });
    const message = await channel.send({
        embeds: [ui.buildPanelEmbed(settings, types)],
        components: ui.buildPanelComponents(types),
    });
    store.updateSettings(guildId, {
        panel_channel_id: channel.id,
        panel_message_id: message.id,
    });
    return message;
}
async function refreshPanel(client, guildId) {
    const settings = store.getSettings(guildId);
    if (!settings?.panel_channel_id || !settings.panel_message_id)
        return false;
    const channel = await resolveChannel(client, settings.panel_channel_id);
    if (!channel?.isTextBased?.())
        return false;
    try {
        const message = await channel.messages.fetch(settings.panel_message_id);
        const types = store.listTypes(guildId, { onlyEnabled: true });
        await message.edit({
            embeds: [ui.buildPanelEmbed(settings, types)],
            components: ui.buildPanelComponents(types),
        });
        return true;
    }
    catch {
        return false;
    }
}
/** Avisa e fecha tickets sem atividade (config: /ticket config auto-fechar). */
async function autoCloseSweep(client) {
    const tickets = store.listAllOpenTickets();
    if (tickets.length === 0)
        return;
    const settingsCache = new Map();
    for (const ticket of tickets) {
        if (!settingsCache.has(ticket.guild_id)) {
            settingsCache.set(ticket.guild_id, store.getSettings(ticket.guild_id));
        }
        const settings = settingsCache.get(ticket.guild_id);
        const hours = settings?.auto_close_hours ?? 0;
        if (!hours || hours <= 0)
            continue;
        const last = parseSqlDate(ticket.last_message_at ?? ticket.created_at);
        if (!last)
            continue;
        const inactiveHours = (Date.now() - last.getTime()) / 3_600_000;
        const warnHours = settings.auto_close_warn_hours ?? 6;
        try {
            if (inactiveHours >= hours + warnHours) {
                await closeTicket({
                    client,
                    ticket,
                    closerId: null,
                    reason: `Fechado automaticamente após ${Math.floor(inactiveHours)}h sem resposta`,
                });
                log.info(`[tickets] ${ui.ticketTag(ticket)} fechado por inatividade`);
                continue;
            }
            if (inactiveHours >= hours && !ticket.warned_at) {
                const channel = await resolveChannel(client, ticket.channel_id);
                if (channel?.isSendable?.()) {
                    await channel.send({
                        content: `<@${ticket.user_id}>`,
                        embeds: [
                            ui.buildLogEmbed('⏰ Atendimento inativo', `Sem mensagens há **${Math.floor(inactiveHours)}h**.\n` +
                                `Se ainda precisar de ajuda, responda aqui. Sem resposta, o ticket fecha em **${warnHours}h**.`, settings.panel_color),
                        ],
                    });
                }
                store.markWarned(ticket.id);
            }
        }
        catch (error) {
            log.error(`[tickets] Falha no auto-fechamento do ticket ${ticket.id}:`, error);
        }
    }
}
module.exports = {
    TicketError,
    fail,
    isTicketStaff,
    staffRoleIdsFor,
    slugify,
    buildChannelName,
    parseSqlDate,
    displayName,
    resolveChannel,
    sendLog,
    openTicket,
    closeTicket,
    reopenTicket,
    claimTicket,
    unclaimTicket,
    deleteTicketChannel,
    setPriority,
    setLock,
    setTicketMember,
    refreshTicketMessage,
    buildTranscriptFor,
    publishPanel,
    refreshPanel,
    autoCloseSweep,
};
