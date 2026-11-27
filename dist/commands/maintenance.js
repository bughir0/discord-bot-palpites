"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.maintenanceCommand = void 0;
const discord_js_1 = require("discord.js");
const builders_1 = require("../embeds/builders");
const maintenanceMode_1 = require("../services/maintenanceMode");
exports.maintenanceCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('modo-manutencao')
        .setDescription('Liga ou desliga o modo manutenção do bot (apenas owner)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
        .addSubcommand((sub) => sub.setName('ligar').setDescription('Pausa comandos, botões, mensagens automáticas e API'))
        .addSubcommand((sub) => sub.setName('desligar').setDescription('Volta o bot ao funcionamento normal')),
    async execute(interaction) {
        if (!(0, maintenanceMode_1.isMaintenanceOwner)(interaction.user.id)) {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('Apenas o dono do bot pode usar este comando.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        const ligar = interaction.options.getSubcommand() === 'ligar';
        const jaAtivo = (0, maintenanceMode_1.isMaintenanceActive)();
        if (ligar && jaAtivo) {
            await interaction.reply({
                embeds: [
                    (0, builders_1.buildErrorEmbed)('O modo manutenção **já está ligado**.\n\nPara desligar: `/modo-manutencao desligar`'),
                ],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        if (!ligar && !jaAtivo) {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('O modo manutenção **já está desligado**.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        (0, maintenanceMode_1.setMaintenanceActive)(ligar);
        (0, maintenanceMode_1.applyMaintenancePresence)(interaction.client);
        await interaction.reply({
            embeds: [
                ligar
                    ? (0, builders_1.buildSuccessEmbed)('🔧 Manutenção LIGADA', 'Todos os comandos, botões, mensagens automáticas e API do bot estão **pausados**.\n\n' +
                        'O bot continua online. Para voltar: `/modo-manutencao desligar`', '#FAA61A')
                    : (0, builders_1.buildSuccessEmbed)('✅ Manutenção DESLIGADA', 'O Palpito voltou ao funcionamento normal.'),
            ],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
    },
};
