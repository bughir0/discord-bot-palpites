"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.walletsModule = void 0;
const discord_js_1 = require("discord.js");
const store_1 = require("./store");
const verify_1 = require("./verify");
const config_1 = require("../../config");
/** Link da área "Minha carteira" no site (ou null se PUBLIC_SITE_URL não foi configurado). */
function linkCarteira() {
    return config_1.env.publicSiteUrl ? `${config_1.env.publicSiteUrl}/palpites?aba=carteira` : null;
}
function instrucoesVerificacao() {
    const link = linkCarteira();
    return ('Para receber depósitos e sacar CHZ, a carteira precisa ser **verificada**: você prova que ela é sua assinando uma mensagem (não move fundos).\n\n' +
        '1. Abra ' + (link ? `**[o site do Palpito](${link})**` : 'o site do Palpito (peça o link à equipe)') + ' e entre com o Discord.\n' +
        '2. Em **Minha carteira**, conecte a MetaMask (ou outra carteira compatível) com a conta que vai usar.\n' +
        '3. Clique em **Verificar** e assine a mensagem.\n\n' +
        '⚠️ Não use endereço de corretora nem de depósito do app Socios: você não consegue assinar com eles, e o CHZ enviado de lá não é identificado.');
}
const setupWallets = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('setup-wallets')
        .setDescription('Publica embed de registro de wallets no canal')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        const embed = new discord_js_1.EmbedBuilder()
            .setTitle('🔗 Verificar carteira (Chiliz Chain)')
            .setDescription(instrucoesVerificacao())
            .setColor(0x5b4b8a);
        const link = linkCarteira();
        const row = new discord_js_1.ActionRowBuilder().addComponents(link
            ? new discord_js_1.ButtonBuilder().setLabel('Verificar no site').setStyle(discord_js_1.ButtonStyle.Link).setURL(link).setEmoji('🔐')
            : new discord_js_1.ButtonBuilder().setCustomId('co:wallet:register').setLabel('Como verificar').setStyle(discord_js_1.ButtonStyle.Primary).setEmoji('🔐'));
        await interaction.reply({ content: '✅ Setup publicado!', ephemeral: true });
        if (interaction.channel && 'send' in interaction.channel) {
            await interaction.channel.send({ embeds: [embed], components: [row] });
        }
    },
};
const minhasWallets = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('minhas-wallets')
        .setDescription('Lista suas carteiras e se estão verificadas'),
    execute: async (interaction) => {
        const wallets = (0, verify_1.listarCarteiras)(interaction.user.id);
        const embed = new discord_js_1.EmbedBuilder()
            .setTitle('🔗 Suas carteiras')
            .setColor(0x5865f2);
        if (wallets.length === 0) {
            embed.setDescription('Nenhuma carteira no seu perfil.\n\n' + instrucoesVerificacao());
        }
        else {
            const linhas = wallets.map((w, i) => `${i + 1}. \`${w.address}\` · ${w.verifiedAt ? '✅ verificada' : '⏳ não verificada (não recebe depósito nem saque)'}`);
            const pendente = wallets.some((w) => !w.verifiedAt);
            embed.setDescription(linhas.join('\n') + (pendente ? '\n\n' + instrucoesVerificacao() : ''));
        }
        await interaction.reply({ embeds: [embed], ephemeral: true });
    },
};
const adminWallets = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('admin-wallets')
        .setDescription('Lista todas as wallets (Admin)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator),
    execute: async (interaction) => {
        const all = (0, store_1.listAllWallets)();
        const embed = new discord_js_1.EmbedBuilder()
            .setTitle('📋 Wallets registradas')
            .setColor(0x5865f2);
        if (all.length === 0) {
            embed.setDescription('Nenhum registro.');
        }
        else {
            const chunk = all
                .slice(0, 20)
                .map((u) => `**${u.username ?? u.user_id}**: ${u.wallets.length} carteira(s) · ${u.verificadas} verificada(s)`)
                .join('\n');
            embed.setDescription(chunk);
        }
        await interaction.reply({ embeds: [embed], ephemeral: true });
    },
};
async function handleWalletButton(interaction) {
    if (interaction.customId !== 'co:wallet:register')
        return false;
    const link = linkCarteira();
    await interaction.reply({
        content: instrucoesVerificacao(),
        components: link
            ? [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setLabel('Abrir o site').setStyle(discord_js_1.ButtonStyle.Link).setURL(link))]
            : [],
        ephemeral: true,
    });
    return true;
}
/** Modais antigos (antes da verificação por assinatura) ainda abertos em algum cliente. */
async function handleWalletModal(interaction) {
    if (interaction.customId !== 'co:wallet:modal')
        return false;
    await interaction.reply({ content: instrucoesVerificacao(), ephemeral: true });
    return true;
}
exports.walletsModule = {
    id: 'wallets',
    label: 'Registro de Wallets',
    commands: [setupWallets, minhasWallets, adminWallets],
    handleInteraction: async (interaction) => {
        if (interaction.isButton())
            return handleWalletButton(interaction);
        if (interaction.isModalSubmit())
            return handleWalletModal(interaction);
        return false;
    },
};
