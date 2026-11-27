"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adicionarPontosEventoCommand = exports.adicionarPontosCargoCommand = exports.adicionarMultiplosCommand = exports.enviarPontosCommand = exports.verSaldoCommand = void 0;
const discord_js_1 = require("discord.js");
const event_participant_lookup_1 = require("../events/event-participant-lookup");
const store_1 = require("./store");
const parse_bulk_points_1 = require("./parse-bulk-points");
const point_credit_log_1 = require("./point-credit-log");
function isAdmin(i) {
    const m = i.member;
    if (!m || !('permissions' in m))
        return false;
    const p = m.permissions;
    if (typeof p === 'string')
        return false;
    return p.has(discord_js_1.PermissionFlagsBits.Administrator);
}
exports.verSaldoCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('ver-saldo')
        .setDescription('Consulta saldo de um membro (Admin)')
        .addUserOption((o) => o.setName('membro').setDescription('Membro para consultar o saldo').setRequired(true))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        const user = interaction.options.getUser('membro', true);
        const saldo = (0, store_1.getSaldo)(user.id);
        await interaction.reply({
            embeds: [new discord_js_1.EmbedBuilder().setTitle('💰 Saldo').setDescription(`${user} tem **${saldo}** pts.`).setColor(0xffd700)],
            ephemeral: true,
        });
    },
};
exports.enviarPontosCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('enviar-pontos')
        .setDescription('Transfere pontos para outro membro')
        .addUserOption((o) => o.setName('usuario').setDescription('Membro que vai receber os pontos').setRequired(true))
        .addIntegerOption((o) => o.setName('quantidade').setDescription('Quantidade de pontos a enviar').setRequired(true).setMinValue(1)),
    execute: async (interaction) => {
        const dest = interaction.options.getUser('usuario', true);
        const qty = interaction.options.getInteger('quantidade', true);
        if (dest.id === interaction.user.id) {
            await interaction.reply({ content: '❌ Não pode enviar para si mesmo.', ephemeral: true });
            return;
        }
        if (dest.bot) {
            await interaction.reply({ content: '❌ Bots não recebem pontos.', ephemeral: true });
            return;
        }
        try {
            (0, store_1.transferSaldo)(interaction.user.id, dest.id, qty);
            await interaction.reply({
                embeds: [
                    new discord_js_1.EmbedBuilder()
                        .setTitle('✅ Transferência')
                        .setDescription(`Você enviou **${qty}** pts para ${dest}.`)
                        .addFields({ name: 'Seu saldo', value: `${(0, store_1.getSaldo)(interaction.user.id)} pts`, inline: true }, { name: 'Saldo deles', value: `${(0, store_1.getSaldo)(dest.id)} pts`, inline: true }),
                ],
            });
            if (interaction.client.logAction) {
                await interaction.client.logAction('Transferência', `${interaction.user.id} → ${dest.id}: ${qty} pts`, interaction);
            }
        }
        catch (e) {
            const err = e;
            const msg = err?.code === 'INSUFFICIENT_FUNDS'
                ? `❌ Saldo insuficiente (você tem ${err.saldoAtual ?? 0} pts).`
                : '❌ Não consegui fazer a transferência agora. Tente de novo em instantes.';
            if (err?.code !== 'INSUFFICIENT_FUNDS')
                console.error('[pontos] Falha na transferência:', e);
            await interaction.reply({ content: msg, ephemeral: true }).catch(() => null);
        }
    },
};
async function creditMembersFromEntries(guild, entries, source, reference) {
    const ok = [];
    const fail = [];
    for (const entry of entries) {
        try {
            const member = await guild.members.fetch(entry.userId);
            const before = (0, store_1.getSaldo)(entry.userId);
            const after = (0, store_1.addSaldo)(entry.userId, entry.amount, source, reference);
            ok.push({
                userId: entry.userId,
                tag: member.user.tag,
                before,
                after,
                added: entry.amount,
            });
        }
        catch {
            fail.push(`<@${entry.userId}> — membro não encontrado no servidor`);
        }
    }
    return { ok, fail };
}
exports.adicionarMultiplosCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('adicionar-pontos-multiplos')
        .setDescription('Adiciona pontos a vários membros de uma vez (Admin)')
        .addStringOption((o) => o
        .setName('membros')
        .setDescription('Menções, IDs ou linhas id:pts. Separe por vírgula ou quebra de linha. Ex: @Ana @Bob ou 123:10, 456:5')
        .setRequired(true))
        .addIntegerOption((o) => o
        .setName('quantidade_padrao')
        .setDescription('Pontos para cada membro quando não informar valor individual (padrão: 1)')
        .setMinValue(1))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        if (!isAdmin(interaction)) {
            await interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
            return;
        }
        if (!interaction.guild) {
            await interaction.reply({ content: '❌ Use em um servidor.', ephemeral: true });
            return;
        }
        await interaction.deferReply();
        const raw = interaction.options.getString('membros', true);
        const defaultQty = interaction.options.getInteger('quantidade_padrao') ?? 1;
        const { entries, errors: parseErrors } = (0, parse_bulk_points_1.parseBulkPointsInput)(raw, defaultQty);
        if (entries.length === 0) {
            const msg = parseErrors.length > 0 ? parseErrors.join('\n') : 'Nenhum usuário válido.';
            await interaction.editReply({ content: `❌ ${msg}` });
            return;
        }
        const { ok, fail } = await creditMembersFromEntries(interaction.guild, entries, 'admin_multiplo', interaction.user.id);
        const failAll = [...parseErrors, ...fail];
        if (ok.length > 0) {
            await (0, point_credit_log_1.logPointCreditsToChannel)(interaction.client, 'Pontos adicionados', interaction.user.tag, ok);
        }
        await (0, point_credit_log_1.replyPointCredits)(interaction, '✅ Pontos adicionados em lote', failAll.length > 0 ? 'Alguns créditos não puderam ser aplicados.' : 'Créditos aplicados com sucesso.', ok, interaction.user.tag, failAll.length > 0 ? failAll : undefined);
    },
};
exports.adicionarPontosCargoCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('adicionar-pontos-cargo')
        .setDescription('Adiciona pontos a todos os membros de um cargo (Admin)')
        .addRoleOption((o) => o.setName('cargo').setDescription('Cargo cujos membros receberão os pontos').setRequired(true))
        .addIntegerOption((o) => o.setName('quantidade').setDescription('Pontos para cada membro do cargo').setRequired(true).setMinValue(1))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        if (!isAdmin(interaction)) {
            await interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
            return;
        }
        if (!interaction.guild) {
            await interaction.reply({ content: '❌ Use em um servidor.', ephemeral: true });
            return;
        }
        const role = interaction.options.getRole('cargo', true);
        const qty = interaction.options.getInteger('quantidade', true);
        if (role.id === interaction.guild.id) {
            await interaction.reply({ content: '❌ Não é possível usar @everyone.', ephemeral: true });
            return;
        }
        await interaction.deferReply();
        const guildRole = await interaction.guild.roles.fetch(role.id);
        if (!guildRole) {
            await interaction.editReply({ content: '❌ Cargo não encontrado.' });
            return;
        }
        await interaction.guild.members.fetch();
        const members = guildRole.members.filter((m) => !m.user.bot);
        if (members.size === 0) {
            await interaction.editReply({ content: `❌ Nenhum membro humano no cargo ${role}.` });
            return;
        }
        const entries = [...members.values()].map((m) => ({ userId: m.id, amount: qty }));
        const { ok } = await creditMembersFromEntries(interaction.guild, entries, 'admin_cargo', `${role.id}:${interaction.user.id}`);
        await (0, point_credit_log_1.logPointCreditsToChannel)(interaction.client, `Pontos adicionados — cargo ${role.name}`, interaction.user.tag, ok);
        await (0, point_credit_log_1.replyPointCredits)(interaction, '✅ Pontos adicionados por cargo', `Cargo **${role.name}** · **+${qty}** pts cada`, ok, interaction.user.tag);
    },
};
exports.adicionarPontosEventoCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('adicionar-pontos-evento')
        .setDescription('Adiciona pontos a todos os participantes de um evento (Admin)')
        .addIntegerOption((o) => o.setName('evento_id').setDescription('ID do evento (veja em /evento listar ou detalhes)').setRequired(true).setMinValue(1))
        .addIntegerOption((o) => o.setName('quantidade').setDescription('Pontos para cada participante').setRequired(true).setMinValue(1))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        if (!isAdmin(interaction)) {
            await interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
            return;
        }
        if (!interaction.guild) {
            await interaction.reply({ content: '❌ Use em um servidor.', ephemeral: true });
            return;
        }
        const eventId = String(interaction.options.getInteger('evento_id', true));
        const qty = interaction.options.getInteger('quantidade', true);
        const event = await (0, event_participant_lookup_1.getEventInGuild)(interaction.guild.id, eventId);
        if (!event) {
            await interaction.reply({
                content: `❌ Evento **#${eventId}** não encontrado neste servidor.`,
                ephemeral: true,
            });
            return;
        }
        const participantIds = await (0, event_participant_lookup_1.listEventParticipantUserIds)(eventId);
        if (participantIds.length === 0) {
            await interaction.reply({
                content: `❌ O evento **#${eventId}** (${event.name}) não tem participantes registrados.`,
                ephemeral: true,
            });
            return;
        }
        await interaction.deferReply();
        const entries = participantIds.map((userId) => ({ userId, amount: qty }));
        const { ok, fail } = await creditMembersFromEntries(interaction.guild, entries, 'admin_evento', `${eventId}:${interaction.user.id}`);
        await (0, point_credit_log_1.logPointCreditsToChannel)(interaction.client, `Pontos adicionados — evento #${eventId} (${event.name})`, interaction.user.tag, ok);
        const statusLabel = event.status === 'active' ? 'ativo' : event.status === 'ended' ? 'finalizado' : 'cancelado';
        await (0, point_credit_log_1.replyPointCredits)(interaction, '✅ Pontos adicionados por evento', `Evento **#${eventId}** — ${event.name} (${statusLabel}) · **+${qty}** pts cada`, ok, interaction.user.tag, fail.length > 0 ? fail : undefined);
    },
};
