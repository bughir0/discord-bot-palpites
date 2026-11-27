"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pointsModule = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../../config");
const logger_1 = require("../../utils/logger");
const client_log_1 = require("./client-log");
const loja_command_1 = require("./loja-command");
const setup_loja_1 = require("./setup-loja");
const extra_commands_1 = require("./extra-commands");
const point_credit_log_1 = require("./point-credit-log");
const shop_1 = require("./shop");
const store_1 = require("./store");
const discord_js_1 = require("discord.js");
function isAdmin(interaction) {
    const member = interaction.member;
    if (!member || !('permissions' in member))
        return false;
    const perms = member.permissions;
    if (typeof perms === 'string')
        return false;
    return perms.has(discord_js_1.PermissionFlagsBits.Administrator);
}
const meusPontos = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('meus-pontos')
        .setDescription('Veja seu saldo de pontos da comunidade'),
    execute: async (interaction) => {
        const saldo = (0, store_1.getSaldo)(interaction.user.id);
        await interaction.reply({
            embeds: [
                new discord_js_1.EmbedBuilder()
                    .setTitle('💰 Seus Pontos')
                    .setDescription(`Você tem **${saldo}** ponto${saldo !== 1 ? 's' : ''}.`)
                    .setColor(0xffd700),
            ],
            ephemeral: true,
        });
    },
};
const rankPontos = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('rank-pontos')
        .setDescription('Ranking de pontos da comunidade')
        .addIntegerOption((o) => o.setName('limite').setDescription('Quantidade (máx. 25)').setMinValue(1).setMaxValue(25)),
    execute: async (interaction) => {
        const limit = interaction.options.getInteger('limite') ?? 10;
        const rows = (0, store_1.getRanking)(limit);
        const embed = new discord_js_1.EmbedBuilder().setTitle('🏆 Ranking de Pontos').setColor(0xffd700);
        embed.setDescription(rows.length
            ? rows
                .map((r, i) => {
                const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
                return `${medal} <@${r.user_id}> — **${r.saldo}** pts`;
            })
                .join('\n')
            : 'Nenhum ponto registrado.');
        await interaction.reply({ embeds: [embed] });
    },
};
const adicionarPontos = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('adicionar-pontos')
        .setDescription('Adiciona pontos a um membro (Admin)')
        .addUserOption((o) => o.setName('membro').setDescription('Membro que vai receber os pontos').setRequired(true))
        .addIntegerOption((o) => o.setName('quantidade').setDescription('Quantidade de pontos a adicionar').setRequired(true).setMinValue(1))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        if (!isAdmin(interaction)) {
            await interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
            return;
        }
        const user = interaction.options.getUser('membro', true);
        const qty = interaction.options.getInteger('quantidade', true);
        const before = (0, store_1.getSaldo)(user.id);
        const after = (0, store_1.addSaldo)(user.id, qty, 'admin');
        const credit = { userId: user.id, tag: user.tag, before, after, added: qty };
        await (0, point_credit_log_1.logPointCreditsToChannel)(interaction.client, 'Pontos adicionados', interaction.user.tag, [credit]);
        await (0, point_credit_log_1.replyPointCredits)(interaction, '✅ Pontos adicionados', `${user} recebeu pontos.`, [credit], interaction.user.tag);
    },
};
const removerPontos = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('remover-pontos')
        .setDescription('Remove pontos de um membro (Admin)')
        .addUserOption((o) => o.setName('membro').setDescription('Membro que vai perder os pontos').setRequired(true))
        .addIntegerOption((o) => o.setName('quantidade').setDescription('Quantidade de pontos a remover').setRequired(true).setMinValue(1))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        if (!isAdmin(interaction)) {
            await interaction.reply({ content: '❌ Sem permissão.', ephemeral: true });
            return;
        }
        const user = interaction.options.getUser('membro', true);
        const qty = interaction.options.getInteger('quantidade', true);
        const atual = (0, store_1.getSaldo)(user.id);
        const removido = Math.min(qty, Math.max(0, atual));
        if (removido > 0)
            (0, store_1.debitSaldo)(user.id, removido, 'admin_remover', interaction.user.id);
        const aviso = removido < qty ? ` (o membro só tinha ${atual} pts)` : '';
        await interaction.reply({ content: `✅ -${removido} pts de ${user.tag}${aviso}. Saldo: **${(0, store_1.getSaldo)(user.id)}**`, ephemeral: true });
    },
};
async function sendWeeklyRanking(client) {
    const channelId = config_1.env.coRankingChannelId;
    if (!channelId)
        return;
    try {
        const ch = await client.channels.fetch(channelId);
        if (!ch?.isTextBased())
            return;
        const rows = (0, store_1.getRanking)(10);
        const embed = new discord_js_1.EmbedBuilder().setTitle('🏆 Ranking Semanal de Pontos').setColor(0xffd700).setTimestamp();
        embed.setDescription(rows.length
            ? rows.map((r, i) => `${i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}.`} <@${r.user_id}> — **${r.saldo}** pts`).join('\n')
            : 'Sem pontos.');
        await ch.send({ embeds: [embed] });
        logger_1.log.info('[points] Ranking semanal enviado');
    }
    catch (e) {
        logger_1.log.error('[points] Falha no ranking semanal:', e);
    }
}
exports.pointsModule = {
    id: 'points',
    label: 'Pontos & Loja',
    commands: [
        meusPontos,
        rankPontos,
        adicionarPontos,
        removerPontos,
        loja_command_1.lojaCommand,
        setup_loja_1.setupLojaCommand,
        extra_commands_1.verSaldoCommand,
        extra_commands_1.enviarPontosCommand,
        extra_commands_1.adicionarMultiplosCommand,
        extra_commands_1.adicionarPontosCargoCommand,
    ],
    onReady: (client) => {
        (0, client_log_1.attachClientLogAction)(client);
        node_cron_1.default.schedule('0 12 * * 0', () => void sendWeeklyRanking(client), { timezone: 'America/Sao_Paulo' });
        logger_1.log.info('[points] Módulo pontos/loja ativo');
    },
    handleInteraction: async (interaction) => {
        if ('customId' in interaction && String(interaction.customId).startsWith('shop:')) {
            return (0, shop_1.handleShopInteraction)(interaction);
        }
        return false;
    },
    onMessage: async (_message) => { },
};
