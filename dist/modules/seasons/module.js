"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.seasonsModule = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const discord_js_1 = require("discord.js");
const logger_1 = require("../../utils/logger");
const store_1 = require("./store");
const announce_1 = require("./announce");
const configService_1 = require("../../services/configService");
const builders_1 = require("../../embeds/builders");
function isAdmin(interaction) {
    const member = interaction.member;
    if (!member || !('permissions' in member))
        return false;
    const perms = member.permissions;
    if (typeof perms === 'string')
        return false;
    return perms.has(discord_js_1.PermissionFlagsBits.Administrator);
}
function guildColor(guildId) {
    if (!guildId)
        return '#5B4B8A';
    try {
        return configService_1.configService.getOrCreate(guildId).cor_embed;
    }
    catch {
        return '#5B4B8A';
    }
}
const seasonPontos = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('season-pontos')
        .setDescription('Veja suas seasons de pontos (1, 2, 3…) e o saldo anterior de cada uma')
        .addIntegerOption((o) => o.setName('season').setDescription('Número da season (vazio = atual)').setMinValue(1)),
    execute: async (interaction) => {
        const seasons = (0, store_1.listSeasons)();
        if (seasons.length === 0) {
            await interaction.reply({
                embeds: [
                    (0, builders_1.buildErrorEmbed)('Nenhuma season iniciada ainda. Um admin precisa ativar com `/config season`.'),
                ],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        const wanted = interaction.options.getInteger('season');
        const selected = wanted
            ? (0, store_1.getSeasonByNumber)(wanted)
            : ((0, store_1.getActiveSeason)() ?? seasons[0]);
        if (!selected) {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)(`Season **${wanted}** não encontrada.`)],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        const color = guildColor(interaction.guildId);
        const select = (0, announce_1.buildSeasonSelect)(seasons, selected.id);
        await interaction.reply({
            embeds: [(0, announce_1.buildSeasonPontosEmbed)(selected, interaction.user.id, color)],
            components: select ? [select] : [],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
    },
};
const sessonPontos = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('sesson-pontos')
        .setDescription('Veja suas seasons de pontos (1, 2, 3…) e o saldo anterior de cada uma')
        .addIntegerOption((o) => o.setName('season').setDescription('Número da season (vazio = atual)').setMinValue(1)),
    execute: seasonPontos.execute,
};
const seasonResetar = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('season-resetar')
        .setDescription('Encerra a season atual, zera os pontos e abre a próxima (Admin)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        if (!isAdmin(interaction)) {
            await interaction.reply({ content: '❌ Sem permissão.', flags: discord_js_1.MessageFlags.Ephemeral });
            return;
        }
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        if (!(0, store_1.isSeasonSystemActive)()) {
            (0, store_1.setActive)(true);
        }
        const result = (0, store_1.resetSeason)({ resetBy: interaction.user.id });
        const color = guildColor(interaction.guildId);
        const embed = (0, announce_1.buildSeasonResetEmbed)(result, color);
        const sent = await (0, announce_1.announceToSeasonChannels)(interaction.client, [embed]);
        await interaction.editReply({
            embeds: [
                embed,
                (0, builders_1.buildSuccessEmbed)('✅ Season resetada', `Aviso enviado em **${sent}** canal(is) de season.\n` +
                    `Use \`/season-pontos\` para ver os pontos anteriores.`),
            ],
        });
        logger_1.log.info(`[season] Reset manual por ${interaction.user.tag} → season ${result.newSeason.number}`);
    },
};
async function runAutoResetIfDue(client) {
    try {
        const result = (0, store_1.maybeAutoReset)();
        if (!result)
            return;
        const embed = (0, announce_1.buildSeasonResetEmbed)(result);
        const sent = await (0, announce_1.announceToSeasonChannels)(client, [embed]);
        logger_1.log.info(`[season] Reset automático → season ${result.newSeason.number} (avisos: ${sent})`);
    }
    catch (e) {
        logger_1.log.error('[season] Falha no reset automático:', e);
    }
}
exports.seasonsModule = {
    id: 'seasons',
    label: 'Season de pontos',
    commands: [seasonPontos, seasonResetar], // /sesson-pontos (erro de digitação duplicado) removido
    onReady: (client) => {
        if ((0, store_1.isSeasonSystemActive)() && !(0, store_1.getActiveSeason)()) {
            (0, store_1.ensureActiveSeason)();
        }
        node_cron_1.default.schedule('5 0 * * *', () => void runAutoResetIfDue(client), { timezone: 'America/Sao_Paulo' });
        void runAutoResetIfDue(client);
        logger_1.log.info('[season] Módulo de season ativo (reset a cada 6 meses)');
    },
    handleInteraction: async (interaction) => {
        if (!interaction.isStringSelectMenu())
            return false;
        if (interaction.customId !== 'season:ver')
            return false;
        const seasonId = Number(interaction.values[0]);
        const season = (0, store_1.getSeasonById)(seasonId);
        if (!season) {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('Season não encontrada.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return true;
        }
        const color = guildColor(interaction.guildId);
        const select = (0, announce_1.buildSeasonSelect)((0, store_1.listSeasons)(), season.id);
        await interaction.update({
            embeds: [(0, announce_1.buildSeasonPontosEmbed)(season, interaction.user.id, color)],
            components: select ? [select] : [],
        });
        return true;
    },
    onMessage: async (_message) => { },
};
