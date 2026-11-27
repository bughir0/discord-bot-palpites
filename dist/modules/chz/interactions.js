"use strict";
const { ActionRowBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits, TextInputBuilder, TextInputStyle, } = require("discord.js");
const { buildErrorEmbed, buildSuccessEmbed } = require("../../embeds/builders");
const { isSiteAdmin } = require("../../utils/discord-admin");
const { log } = require("../../utils/logger");
const store = require("./store");
const service = require("./service");
const { env } = require("../../config");
const bets = require("./bets");
const ui = require("./ui");
const { formatChzLabel } = require("./amount");
const { rodadaService } = require("../../services/rodadaService");
function isAdmin(member) {
    // Mesma regra do /chz admin: Administrador ou cargo em CHZ_ADMIN_ROLE_IDS.
    const perms = member?.permissions;
    if (!perms || typeof perms === 'string')
        return false;
    if (perms.has(PermissionFlagsBits.Administrator))
        return true;
    const roles = member.roles?.cache;
    return Boolean(roles && env.chzAdminRoleIds.some((id) => roles.has(id)));
}
async function replyError(interaction, message) {
    const payload = { embeds: [buildErrorEmbed(message)], flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload).catch(() => null);
        return;
    }
    await interaction.reply(payload).catch(() => null);
}
function errorMessage(error) {
    return error instanceof Error ? error.message : 'Não foi possível concluir a ação.';
}
function suffix(customId, prefix) {
    return customId.startsWith(prefix) ? customId.slice(prefix.length) : null;
}
function numericSuffix(customId, prefix) {
    const raw = suffix(customId, prefix);
    if (raw === null)
        return null;
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
}
async function handleDepositButton(interaction) {
    const config = store.getConfig();
    const address = store.depositAddress(config);
    if (!address) {
        await replyError(interaction, 'A carteira de depósito ainda não foi configurada. Avise a administração.');
        return;
    }
    if (!config.enabled) {
        await replyError(interaction, 'O sistema de CHZ está desativado no momento.');
        return;
    }
    const addresses = store.listUserAddresses(interaction.user.id);
    const embeds = [ui.buildDepositEmbed(config, address, addresses)];
    if (addresses.length === 0) {
        embeds.push(buildErrorEmbed('Você ainda **não tem carteira verificada**. Verifique a sua no site do Palpito (passo a passo em `/minhas-wallets`) ' +
            'antes de enviar CHZ, senão o bot não consegue identificar o depósito.'));
    }
    await interaction.reply({ embeds, flags: MessageFlags.Ephemeral });
}
async function handleBalanceButton(interaction) {
    await interaction.reply({
        embeds: [
            ui.buildWalletEmbed({
                user: interaction.user,
                balanceRow: store.getBalanceRow(interaction.user.id),
                addresses: store.listUserAddresses(interaction.user.id),
                deposits: store.listUserDeposits(interaction.user.id, 3),
                withdrawals: store.listUserWithdrawals(interaction.user.id, 3),
                bets: bets.listUserBets(interaction.user.id, 20),
                config: store.getConfig(),
            }),
        ],
        flags: MessageFlags.Ephemeral,
    });
}
async function showConfirmModal(interaction) {
    const modal = new ModalBuilder().setCustomId('chz:confirm-modal').setTitle('Confirmar depósito CHZ');
    modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('hash')
        .setLabel('Hash da transação (0x...)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMinLength(66)
        .setMaxLength(80)));
    await interaction.showModal(modal);
}
async function handleConfirmModal(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        const result = await service.confirmByHash(interaction.client, {
            hash: interaction.fields.getTextInputValue('hash').trim(),
            userId: interaction.user.id,
        });
        if (result.pending) {
            await interaction.editReply({
                embeds: [
                    ui.buildLogEmbed('⏳ Depósito ainda confirmando', `Encontrei **${formatChzLabel(result.amount)}** enviados de \`${result.from}\`.\n` +
                        `Confirmações: **${result.confirmations}/${result.needed}**.\n` +
                        'O crédito entra sozinho assim que a rede confirmar.', ui.COLOR_WARN),
                ],
            });
            return;
        }
        await interaction.editReply({ embeds: [ui.buildDepositCreditedEmbed(result.deposit, result.balance)] });
    }
    catch (error) {
        if (!(error instanceof service.ChzError))
            log.error('[chz] Falha ao confirmar depósito:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
async function showWithdrawalModal(interaction, id, action) {
    const withdrawal = store.getWithdrawal(id);
    if (!withdrawal) {
        await replyError(interaction, 'Saque não encontrado.');
        return;
    }
    if (withdrawal.status !== 'pending') {
        await replyError(interaction, `O saque #${id} já está marcado como **${ui.statusLabel(withdrawal.status)}**.`);
        return;
    }
    const pagar = action === 'pay';
    const modal = new ModalBuilder()
        .setCustomId(`chz:wd-${pagar ? 'pay' : 'reject'}-modal:${id}`)
        .setTitle(pagar ? `Pagar saque #${id}` : `Recusar saque #${id}`);
    modal.addComponents(new ActionRowBuilder().addComponents(pagar
        ? new TextInputBuilder()
            .setCustomId('hash')
            .setLabel('Hash do pagamento (0x...)')
            .setStyle(TextInputStyle.Short)
            .setRequired(false)
            .setMaxLength(80)
        : new TextInputBuilder()
            .setCustomId('motivo')
            .setLabel('Motivo da recusa')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(false)
            .setMaxLength(300)));
    await interaction.showModal(modal);
}
async function handleWithdrawalModal(interaction, id, action) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        if (action === 'pay') {
            const hash = interaction.fields.getTextInputValue('hash')?.trim() || null;
            const paid = await service.payWithdrawal(interaction.client, {
                id,
                txHash: hash,
                adminId: interaction.user.id,
            });
            await interaction.editReply({
                embeds: [
                    buildSuccessEmbed('✅ Saque marcado como pago', `Saque #${id} de **${formatChzLabel(paid.amount_wei)}** concluído. O membro foi avisado na DM.`),
                ],
            });
            return;
        }
        const motivo = interaction.fields.getTextInputValue('motivo')?.trim() || null;
        const rejected = await service.rejectWithdrawal(interaction.client, {
            id,
            note: motivo,
            adminId: interaction.user.id,
        });
        await interaction.editReply({
            embeds: [
                buildSuccessEmbed('↩️ Saque recusado', `**${formatChzLabel(rejected.amount_wei)}** devolvidos ao saldo de <@${rejected.user_id}>.`),
            ],
        });
    }
    catch (error) {
        if (!(error instanceof service.ChzError))
            log.error('[chz] Falha ao resolver saque:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
/** Roteia as interações com customId `chz:`. */
/** Saque pelo painel: formulário com valor e carteira de destino. */
async function showWithdrawModal(interaction) {
    const carteiras = store.listUserAddresses(interaction.user.id);
    if (carteiras.length === 0) {
        await replyError(interaction, 'Você ainda não tem carteira verificada. Use `/minhas-wallets` para ver o passo a passo.');
        return;
    }
    const modal = new ModalBuilder().setCustomId('chz:withdraw-modal').setTitle('Sacar CHZ');
    const valor = new TextInputBuilder().setCustomId('valor').setLabel(`Valor em CHZ (saldo ${formatChzLabel(store.getBalance(interaction.user.id))})`.slice(0, 45))
        .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(30).setPlaceholder('Ex.: 25');
    const destino = new TextInputBuilder().setCustomId('endereco').setLabel('Carteira de destino (verificada)')
        .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(60).setValue(carteiras[0]);
    modal.addComponents(new ActionRowBuilder().addComponents(valor), new ActionRowBuilder().addComponents(destino));
    await interaction.showModal(modal);
}
async function handleWithdrawModal(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        const { parseChz } = require("./amount");
        const withdrawal = await service.requestWithdrawal(interaction.client, {
            userId: interaction.user.id,
            username: interaction.user.username,
            amountWei: parseChz(interaction.fields.getTextInputValue('valor')),
            address: interaction.fields.getTextInputValue('endereco'),
        });
        await interaction.editReply({
            embeds: [buildSuccessEmbed('📤 Saque na fila', `Pedido **#${withdrawal.id}** de **${formatChzLabel(withdrawal.amount_wei)}**.\n` +
                    `Destino: \`${withdrawal.to_address}\`\n\nA equipe paga e você recebe a confirmação por DM.`)],
        });
    }
    catch (error) {
        await interaction.editReply({ embeds: [buildErrorEmbed(error instanceof Error ? error.message : 'Não consegui pedir o saque.')] });
    }
}
async function handleChzInteraction(interaction) {
    if (!interaction.guildId)
        return false;
    if (interaction.isAutocomplete()) {
        if (interaction.commandName !== 'chz')
            return false;
        const focused = interaction.options.getFocused(true);
        const { opcoesJogosAbertos } = require("../../commands");
        await interaction.respond(focused.name === 'jogo' ? opcoesJogosAbertos(interaction.guildId, focused.value) : []);
        return true;
    }
    const customId = 'customId' in interaction ? String(interaction.customId ?? '') : '';
    if (!customId.startsWith('chz:'))
        return false;
    if (interaction.isModalSubmit()) {
        if (customId === 'chz:confirm-modal') {
            await handleConfirmModal(interaction);
            return true;
        }
        if (customId === 'chz:withdraw-modal') {
            await handleWithdrawModal(interaction);
            return true;
        }
        const payId = numericSuffix(customId, 'chz:wd-pay-modal:');
        if (payId !== null) {
            if (!isAdmin(interaction.member)) {
                await replyError(interaction, 'Apenas administradores podem resolver saques.');
                return true;
            }
            await handleWithdrawalModal(interaction, payId, 'pay');
            return true;
        }
        const rejectId = numericSuffix(customId, 'chz:wd-reject-modal:');
        if (rejectId !== null) {
            if (!isAdmin(interaction.member)) {
                await replyError(interaction, 'Apenas administradores podem resolver saques.');
                return true;
            }
            await handleWithdrawalModal(interaction, rejectId, 'reject');
            return true;
        }
        return false;
    }
    if (!interaction.isButton())
        return false;
    if (customId === 'chz:deposit') {
        await handleDepositButton(interaction);
        return true;
    }
    if (customId === 'chz:confirm') {
        await showConfirmModal(interaction);
        return true;
    }
    if (customId === 'chz:balance') {
        await handleBalanceButton(interaction);
        return true;
    }
    if (customId === 'chz:bet') {
        const rodada = rodadaService.getRodadaAberta(interaction.guildId);
        if (!rodada) {
            await replyError(interaction, 'Nenhuma rodada aberta no momento.');
            return true;
        }
        await require("../../commands").replyApostaChzSelect(interaction, rodada.id);
        return true;
    }
    if (customId === 'chz:withdraw') {
        await showWithdrawModal(interaction);
        return true;
    }
    if (customId === 'chz:history') {
        await require("./commands").handleHistorico(interaction);
        return true;
    }
    const payId = numericSuffix(customId, 'chz:wd-pay:');
    if (payId !== null) {
        if (!isAdmin(interaction.member)) {
            await replyError(interaction, 'Apenas administradores podem resolver saques.');
            return true;
        }
        await showWithdrawalModal(interaction, payId, 'pay');
        return true;
    }
    const rejectId = numericSuffix(customId, 'chz:wd-reject:');
    if (rejectId !== null) {
        if (!isAdmin(interaction.member)) {
            await replyError(interaction, 'Apenas administradores podem resolver saques.');
            return true;
        }
        await showWithdrawalModal(interaction, rejectId, 'reject');
        return true;
    }
    return false;
}
module.exports = { handleChzInteraction };
