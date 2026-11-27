"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupLojaCommand = void 0;
const discord_js_1 = require("discord.js");
const store_1 = require("./store");
exports.setupLojaCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('setup-loja')
        .setDescription('Publica mensagem da loja com botão Abrir Loja')
        .addStringOption((o) => o.setName('titulo').setDescription('Título do embed'))
        .addStringOption((o) => o.setName('descricao').setDescription('Descrição'))
        .addStringOption((o) => o.setName('imagem').setDescription('URL da imagem'))
        .addStringOption((o) => o.setName('cor').setDescription('Cor HEX (#FF9900)'))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        if (!interaction.inGuild() || !interaction.channel?.isTextBased()) {
            await interaction.reply({ content: '❌ Use em canal de texto.', ephemeral: true });
            return;
        }
        const title = interaction.options.getString('titulo') ?? '🛒 Loja Palpito';
        const description = interaction.options.getString('descricao') ?? 'Clique para abrir a loja e gastar seus pontos.';
        const imageUrl = interaction.options.getString('imagem');
        const colorHex = interaction.options.getString('cor') ?? '#FF9900';
        const color = Number.parseInt(colorHex.replace('#', ''), 16) || 0xff9900;
        const embed = new discord_js_1.EmbedBuilder().setTitle(title).setDescription(description).setColor(color).setTimestamp();
        if (imageUrl)
            embed.setImage(imageUrl);
        const row = new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId('shop:open').setLabel('Abrir Loja').setStyle(discord_js_1.ButtonStyle.Primary));
        const msg = await interaction.channel.send({ embeds: [embed], components: [row] });
        (0, store_1.setShopSettings)(interaction.guildId, interaction.channelId, msg.id, {
            title,
            description,
            imageUrl,
            color: colorHex,
        });
        await interaction.reply({ content: `✅ Loja publicada em ${interaction.channel}.`, ephemeral: true });
        if (interaction.client.logAction) {
            await interaction.client.logAction('Setup Loja', `Canal ${interaction.channelId}`, interaction);
        }
    },
};
