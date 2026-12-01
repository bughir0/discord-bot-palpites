"use strict";
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require("discord.js");
const { env } = require("../../config");
const chain = require("./chain");
const { formatChzLabel, multiplyWei, toBigInt } = require("./amount");
const COLOR = 0xcd0124;
const COLOR_OK = 0x57f287;
const COLOR_WARN = 0xfee75c;
const COLOR_ERR = 0xed4245;
const STATUS_LABEL = {
    pending: '⏳ Na fila',
    paid: '✅ Pago',
    rejected: '❌ Recusado',
    credited: '✅ Creditado',
    orphan: '⚠️ Sem dono',
    below_min: '⚠️ Abaixo do mínimo',
    won: '🏆 Ganhou',
    lost: '💀 Perdeu',
    refunded: '↩️ Devolvida',
};
function statusLabel(status) {
    return STATUS_LABEL[status] ?? status;
}
function walletLine(addresses) {
    if (addresses.length === 0)
        return '_nenhuma carteira verificada — veja `/minhas-wallets`_';
    return addresses.map((address) => `\`${address}\``).join('\n');
}
function networkFieldValue() {
    return `${env.chzNetworkName} (id ${env.chzChainId})`;
}
function buildDepositEmbed(config, address, addresses) {
    const isTestnet = env.chzNetwork === 'spicy';
    const testnetHint = isTestnet
        ? '\n\n🧪 **Testnet:** CHZ de teste em [spicy-faucet.chiliz.com](https://spicy-faucet.chiliz.com/) (20 CHZ/dia). ' +
            'Adicione a rede Spicy no MetaMask antes de enviar.'
        : '';
    const embed = new EmbedBuilder()
        .setColor(isTestnet ? COLOR_WARN : COLOR)
        .setTitle(isTestnet ? '🧪 Depositar CHZ (testnet)' : '💰 Depositar CHZ')
        .setDescription(`Envie CHZ na **${env.chzNetworkName}** para o endereço abaixo. ` +
        'O crédito é automático depois das confirmações da rede.' + testnetHint)
        .addFields({ name: '📥 Endereço do bot', value: `\`\`\`${address}\`\`\`` }, {
            name: '⚠️ Envie apenas da sua carteira verificada',
            value: 'É pelo endereço remetente que o bot descobre que o depósito é seu.\n' +
                '**Não envie direto de corretora** (Binance, OKX e afins): a transferência sai do endereço ' +
                'da corretora e não dá para identificar você.',
        }, { name: '🔗 Suas carteiras verificadas', value: walletLine(addresses) }, { name: '📉 Mínimo', value: formatChzLabel(config.min_deposit_wei), inline: true }, { name: '⛓️ Rede', value: networkFieldValue(), inline: true }, { name: '🔒 Confirmações', value: String(env.chzMinConfirmations), inline: true })
        .setFooter({ text: 'Já enviou? Use /chz confirmar com o hash para creditar na hora.' });
    return embed;
}
function buildWalletEmbed({ user, balanceRow, addresses, deposits, withdrawals, bets, config }) {
    const embed = new EmbedBuilder()
        .setColor(COLOR)
        .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
        .setTitle('💰 Sua carteira CHZ')
        .addFields({ name: '💵 Saldo disponível', value: `**${formatChzLabel(balanceRow.balance_wei)}**`, inline: true }, { name: '📥 Total depositado', value: formatChzLabel(balanceRow.total_deposited_wei), inline: true }, { name: '📤 Total sacado', value: formatChzLabel(balanceRow.total_withdrawn_wei), inline: true }, { name: '🔗 Wallets registradas', value: walletLine(addresses) });
    const emJogo = bets
        .filter((bet) => bet.status === 'pending')
        .reduce((acc, bet) => acc + toBigInt(bet.amount_wei), 0n);
    if (emJogo > 0n) {
        embed.addFields({ name: '🎯 Em jogo agora', value: formatChzLabel(emJogo), inline: true });
    }
    if (deposits.length > 0) {
        embed.addFields({
            name: '📥 Últimos depósitos',
            value: deposits
                .map((d) => `${statusLabel(d.status)} **${formatChzLabel(d.amount_wei)}** · [tx](${chain.txUrl(d.tx_hash)})`)
                .join('\n')
                .slice(0, 1024),
        });
    }
    if (withdrawals.length > 0) {
        embed.addFields({
            name: '📤 Últimos saques',
            value: withdrawals
                .map((w) => `#${w.id} ${statusLabel(w.status)} **${formatChzLabel(w.amount_wei)}**` +
                (w.tx_hash ? ` · [tx](${chain.txUrl(w.tx_hash)})` : ''))
                .join('\n')
                .slice(0, 1024),
        });
    }
    embed.setFooter({
        text: `Aposta: ${formatChzLabel(config.bet_min_wei)} a ${formatChzLabel(config.bet_max_wei)} · ` +
            `saque mínimo ${formatChzLabel(config.withdraw_min_wei)}`,
    });
    return embed;
}
function buildPanelEmbed(config) {
    if (require("../../services/chzSite").soNoSite())
        return buildSiteEmbed();
    const isTestnet = env.chzNetwork === 'spicy';
    return new EmbedBuilder()
        .setColor(isTestnet ? COLOR_WARN : COLOR)
        .setTitle(isTestnet ? '🧪 Palpito CHZ/Fan Token (Spicy Testnet)' : '💰 Palpito CHZ/Fan Token')
        .setDescription(`Deposite CHZ na **${env.chzNetworkName}**, aposte nos jogos do Brasileirão e saque os prêmios.\n\n` +
        '**Como funciona**\n' +
        '1. Verifique sua carteira no site do Palpito (passo a passo em `/minhas-wallets`). É ela que identifica seus depósitos.\n' +
        '2. Toque em **Depositar** e envie CHZ para o endereço do bot.\n' +
        '3. Toque em **Apostar num jogo** (ou use o botão Palpito CHZ/Fan Token da rodada) e acompanhe em **Meu saldo**.\n' +
        '4. Toque em **Sacar**: a equipe paga na sua carteira verificada e avisa por DM.\n\n' +
        'Passo a passo completo: `/ajuda tema:CHZ/Fan Token`.')
        .addFields({ name: '🎯 Placar exato paga', value: `${config.mult_exato}x`, inline: true }, { name: '✅ Só o vencedor paga', value: `${config.mult_vencedor}x`, inline: true }, { name: '📉 Aposta mínima', value: formatChzLabel(config.bet_min_wei), inline: true })
        .setFooter({ text: 'Aposta com CHZ envolve dinheiro real. Aposte com responsabilidade.' });
}
function buildSiteEmbed() {
    const url = require("../../services/chzSite").urlSite();
    return new EmbedBuilder()
        .setColor(COLOR)
        .setTitle('💰 Palpito CHZ/Fan Token agora é no site')
        .setDescription('Tudo do CHZ/Fan Token fica no **site de palpites**, entrando com a mesma conta do Discord:\n\n' +
        '• **Apostar** nos jogos da rodada com CHZ.\n' +
        '• **Depositar** e confirmar depósito pelo hash da transação.\n' +
        '• **Ver saldo e histórico** de apostas, depósitos e saques.\n' +
        '• **Sacar** para a sua carteira verificada (a equipe paga e avisa por DM).\n\n' +
        'Seu saldo e suas apostas continuam os mesmos. Aqui no Discord seguem o Palpito Grátis e o Palpito Pimentinhas.' +
        (url ? '' : '\n\n_Link do site ainda não configurado (PUBLIC_SITE_URL)._'));
}
function buildPanelComponents() {
    if (require("../../services/chzSite").soNoSite()) {
        const url = require("../../services/chzSite").urlSite();
        return url ? [new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel('Abrir minha conta CHZ no site').setStyle(ButtonStyle.Link).setURL(url).setEmoji('💰'))] : [];
    }
    return [
        new ActionRowBuilder().addComponents(new ButtonBuilder()
            .setCustomId('chz:deposit')
            .setLabel('Depositar')
            .setStyle(ButtonStyle.Success)
            .setEmoji('📥'), new ButtonBuilder()
            .setCustomId('chz:confirm')
            .setLabel('Confirmar depósito')
            .setStyle(ButtonStyle.Primary)
            .setEmoji('🔎'), new ButtonBuilder()
            .setCustomId('chz:balance')
            .setLabel('Meu saldo')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('💰')),
        new ActionRowBuilder().addComponents(new ButtonBuilder()
            .setCustomId('chz:bet')
            .setLabel('Apostar num jogo')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('🎯'), new ButtonBuilder()
            .setCustomId('chz:withdraw')
            .setLabel('Sacar')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('📤'), new ButtonBuilder()
            .setCustomId('chz:history')
            .setLabel('Histórico')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji('📜')),
    ];
}
function buildDepositCreditedEmbed(deposit, balance) {
    return new EmbedBuilder()
        .setColor(COLOR_OK)
        .setTitle('✅ Depósito confirmado')
        .setDescription(`**${formatChzLabel(deposit.amount_wei)}** creditados na sua carteira do bot.`)
        .addFields({ name: '💵 Saldo agora', value: formatChzLabel(balance), inline: true }, { name: '🔗 Transação', value: `[ver no explorer](${chain.txUrl(deposit.tx_hash)})`, inline: true })
        .setTimestamp();
}
function buildBetEmbed({ bet, partida, mandante, visitante, balance, config }) {
    const jogo = partida
        ? `${partida.time_mandante ?? 'Mandante'} **${mandante} x ${visitante}** ${partida.time_visitante ?? 'Visitante'}`
        : `Placar **${mandante} x ${visitante}**`;
    return new EmbedBuilder()
        .setColor(COLOR)
        .setTitle('🎯 Aposta em CHZ registrada')
        .setDescription(jogo)
        .addFields({ name: '💰 Valor', value: formatChzLabel(bet.amount_wei), inline: true }, { name: '🎯 Placar exato paga', value: formatChzLabel(multiplyWei(bet.amount_wei, config.mult_exato)), inline: true }, { name: '✅ Só o vencedor paga', value: formatChzLabel(multiplyWei(bet.amount_wei, config.mult_vencedor)), inline: true }, { name: '💵 Saldo restante', value: formatChzLabel(balance), inline: true })
        .setFooter({ text: 'O prêmio cai automaticamente quando o resultado do jogo for processado.' })
        .setTimestamp();
}
function buildWithdrawalEmbed(withdrawal, { forAdmin = false } = {}) {
    const embed = new EmbedBuilder()
        .setColor(withdrawal.status === 'paid' ? COLOR_OK : withdrawal.status === 'rejected' ? COLOR_ERR : COLOR_WARN)
        .setTitle(`📤 Saque #${withdrawal.id} · ${statusLabel(withdrawal.status)}`)
        .addFields({ name: '👤 Membro', value: `<@${withdrawal.user_id}>`, inline: true }, { name: '💰 Valor', value: formatChzLabel(withdrawal.amount_wei), inline: true }, { name: '📥 Destino', value: `\`${withdrawal.to_address}\``, inline: false })
        .setTimestamp();
    if (withdrawal.tx_hash) {
        embed.addFields({ name: '🔗 Pagamento', value: `[ver transação](${chain.txUrl(withdrawal.tx_hash)})` });
    }
    if (withdrawal.note) {
        embed.addFields({ name: '📝 Observação', value: withdrawal.note });
    }
    if (forAdmin) {
        embed.addFields({
            name: '⚙️ Como pagar',
            value: `Envie **${formatChzLabel(withdrawal.amount_wei)}** para o endereço acima pela carteira do bot e ` +
                'clique em **Marcar como pago** informando o hash.',
        });
    }
    return embed;
}
function buildWithdrawalComponents(withdrawal) {
    if (withdrawal.status !== 'pending')
        return [];
    return [
        new ActionRowBuilder().addComponents(new ButtonBuilder()
            .setCustomId(`chz:wd-pay:${withdrawal.id}`)
            .setLabel('Marcar como pago')
            .setStyle(ButtonStyle.Success)
            .setEmoji('✅'), new ButtonBuilder()
            .setCustomId(`chz:wd-reject:${withdrawal.id}`)
            .setLabel('Recusar e devolver')
            .setStyle(ButtonStyle.Danger)
            .setEmoji('↩️'), new ButtonBuilder()
            .setLabel('Ver destino no explorer')
            .setStyle(ButtonStyle.Link)
            .setURL(chain.addressUrl(withdrawal.to_address))),
    ];
}
function buildLogEmbed(title, description, color = COLOR) {
    return new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).setTimestamp();
}
module.exports = {
    COLOR,
    COLOR_OK,
    COLOR_WARN,
    COLOR_ERR,
    statusLabel,
    buildDepositEmbed,
    buildWalletEmbed,
    buildPanelEmbed,
    buildPanelComponents,
    buildDepositCreditedEmbed,
    buildBetEmbed,
    buildWithdrawalEmbed,
    buildWithdrawalComponents,
    buildLogEmbed,
};
