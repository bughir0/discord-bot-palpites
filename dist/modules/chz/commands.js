"use strict";
const { ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, } = require("discord.js");
const { env } = require("../../config");
const { buildErrorEmbed, buildSuccessEmbed } = require("../../embeds/builders");
const { isSiteAdmin } = require("../../utils/discord-admin");
const { log } = require("../../utils/logger");
const { rodadaService } = require("../../services/rodadaService");
const store = require("./store");
const chain = require("./chain");
const service = require("./service");
const bets = require("./bets");
const ui = require("./ui");
const { parseChz, formatChzLabel, formatChz, toBigInt, toWeiString, isValidMultiplier, } = require("./amount");
function ephemeral(embeds) {
    return { embeds, flags: MessageFlags.Ephemeral };
}
/**
 * /chz admin mexe em dinheiro real: só Administrador ou cargos em CHZ_ADMIN_ROLE_IDS.
 * ("Gerenciar servidor" sozinho não basta.)
 */
function isAdmin(interaction) {
    return isChzAdminMember(interaction.member);
}
function isChzAdminMember(member) {
    const perms = member?.permissions;
    if (!perms || typeof perms === 'string')
        return false;
    if (perms.has(PermissionFlagsBits.Administrator))
        return true;
    const roles = member.roles?.cache;
    return Boolean(roles && env.chzAdminRoleIds.some((id) => roles.has(id)));
}
async function denyUnlessAdmin(interaction) {
    if (isAdmin(interaction))
        return true;
    const payload = ephemeral([buildErrorEmbed('Apenas administradores podem usar este comando.')]);
    if (interaction.deferred || interaction.replied)
        await interaction.editReply({ embeds: payload.embeds });
    else
        await interaction.reply(payload);
    return false;
}
function errorMessage(error) {
    return error instanceof Error ? error.message : 'Não foi possível concluir a ação.';
}
const data = new SlashCommandBuilder()
    .setName('chz')
    .setDescription('Carteira em CHZ: depósito, aposta e saque na Chiliz Chain')
    .addSubcommand((sub) => sub.setName('carteira').setDescription('Mostra seu saldo em CHZ e suas wallets'))
    .addSubcommand((sub) => sub.setName('depositar').setDescription('Mostra o endereço para enviar CHZ ao bot'))
    .addSubcommand((sub) => sub
    .setName('confirmar')
    .setDescription('Credita seu depósito na hora usando o hash da transação')
    .addStringOption((o) => o.setName('hash').setDescription('Hash da transação (0x...)').setRequired(true).setMaxLength(80)))
    .addSubcommand((sub) => sub
    .setName('apostar')
    .setDescription('Aposta CHZ no placar de um jogo da rodada aberta')
    .addIntegerOption((o) => o.setName('jogo').setDescription('Comece a digitar o nome de um time').setRequired(true).setAutocomplete(true))
    .addIntegerOption((o) => o.setName('mandante').setDescription('Gols do mandante').setRequired(true).setMinValue(0).setMaxValue(20))
    .addIntegerOption((o) => o.setName('visitante').setDescription('Gols do visitante').setRequired(true).setMinValue(0).setMaxValue(20))
    .addStringOption((o) => o.setName('valor').setDescription('Quanto apostar em CHZ (ex.: 50 ou 12.5)').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('sacar')
    .setDescription('Pede o saque do seu saldo em CHZ')
    .addStringOption((o) => o.setName('valor').setDescription('Quanto sacar em CHZ').setRequired(true))
    .addStringOption((o) => o.setName('endereco').setDescription('Carteira verificada de destino (obrigatório se você tiver mais de uma)').setMaxLength(60)))
    .addSubcommand((sub) => sub.setName('historico').setDescription('Seus últimos lançamentos e apostas em CHZ'))
    .addSubcommand((sub) => sub
    .setName('painel')
    .setDescription('Publica o painel da carteira CHZ em um canal (admin)')
    .addChannelOption((o) => o
    .setName('canal')
    .setDescription('Canal do painel (padrão: canal atual)')
    .addChannelTypes(ChannelType.GuildText)))
    .addSubcommandGroup((group) => group
    .setName('admin')
    .setDescription('Administração do sistema de CHZ')
    .addSubcommand((sub) => sub.setName('ver').setDescription('Status, solvência e situação do watcher'))
    .addSubcommand((sub) => sub
    .setName('ativar')
    .setDescription('Liga ou desliga depósitos, apostas e saques em CHZ')
    .addBooleanOption((o) => o.setName('ativo').setDescription('Ligado ou desligado').setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('endereco')
    .setDescription('Define a carteira que recebe os depósitos')
    .addStringOption((o) => o.setName('carteira').setDescription('Endereço 0x... na Chiliz Chain').setRequired(true).setMaxLength(60)))
    .addSubcommand((sub) => sub
    .setName('minimos')
    .setDescription('Define mínimo de depósito, limites de aposta e mínimo de saque')
    .addStringOption((o) => o.setName('deposito').setDescription('Depósito mínimo em CHZ'))
    .addStringOption((o) => o.setName('aposta-min').setDescription('Aposta mínima em CHZ'))
    .addStringOption((o) => o.setName('aposta-max').setDescription('Aposta máxima em CHZ'))
    .addStringOption((o) => o.setName('saque').setDescription('Saque mínimo em CHZ')))
    .addSubcommand((sub) => sub
    .setName('multiplicadores')
    .setDescription('Quanto paga placar exato e acerto de vencedor em CHZ')
    .addStringOption((o) => o.setName('exato').setDescription('Multiplicador do placar exato (ex.: 5)'))
    .addStringOption((o) => o.setName('vencedor').setDescription('Multiplicador do vencedor (ex.: 1.8)')))
    .addSubcommand((sub) => sub
    .setName('canal-logs')
    .setDescription('Canal que recebe depósitos, saques e pedidos da fila')
    .addChannelOption((o) => o
    .setName('canal')
    .setDescription('Canal de logs')
    .addChannelTypes(ChannelType.GuildText)
    .setRequired(true)))
    .addSubcommand((sub) => sub
    .setName('depositos')
    .setDescription('Lista os depósitos detectados')
    .addStringOption((o) => o
    .setName('status')
    .setDescription('Filtrar por situação')
    .addChoices({ name: 'Creditados', value: 'credited' }, { name: 'Sem dono', value: 'orphan' }, { name: 'Abaixo do mínimo', value: 'below_min' }, { name: 'Pendentes', value: 'pending' })))
    .addSubcommand((sub) => sub
    .setName('creditar')
    .setDescription('Credita manualmente um depósito para um membro')
    .addStringOption((o) => o.setName('hash').setDescription('Hash da transação (0x...)').setRequired(true).setMaxLength(80))
    .addUserOption((o) => o.setName('membro').setDescription('Quem recebe o crédito').setRequired(true)))
    .addSubcommand((sub) => sub.setName('saques').setDescription('Mostra a fila de saques pendentes'))
    .addSubcommand((sub) => sub
    .setName('pagar')
    .setDescription('Marca um saque como pago')
    .addIntegerOption((o) => o.setName('id').setDescription('ID do saque').setRequired(true))
    .addStringOption((o) => o.setName('hash').setDescription('Hash do pagamento (0x...)').setMaxLength(80)))
    .addSubcommand((sub) => sub
    .setName('recusar')
    .setDescription('Recusa um saque e devolve o valor ao membro')
    .addIntegerOption((o) => o.setName('id').setDescription('ID do saque').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo da recusa').setMaxLength(300)))
    .addSubcommand((sub) => sub
    .setName('reembolsar')
    .setDescription('Devolve apostas pendentes em CHZ (jogo cancelado, por exemplo)')
    .addIntegerOption((o) => o.setName('jogo').setDescription('ID do jogo (vazio = todos os pendentes)'))
    .addUserOption((o) => o.setName('membro').setDescription('Só as apostas deste membro'))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do reembolso').setMaxLength(200)))
    .addSubcommand((sub) => sub
    .setName('ajustar')
    .setDescription('Ajuste manual de saldo em CHZ (correções)')
    .addUserOption((o) => o.setName('membro').setDescription('Membro afetado').setRequired(true))
    .addStringOption((o) => o
    .setName('operacao')
    .setDescription('Somar ou remover')
    .setRequired(true)
    .addChoices({ name: 'Somar', value: 'add' }, { name: 'Remover', value: 'remove' }))
    .addStringOption((o) => o.setName('valor').setDescription('Valor em CHZ').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do ajuste').setMaxLength(200))));
async function handleCarteira(interaction) {
    const config = store.getConfig();
    const embed = ui.buildWalletEmbed({
        user: interaction.user,
        balanceRow: store.getBalanceRow(interaction.user.id),
        addresses: store.listUserAddresses(interaction.user.id),
        deposits: store.listUserDeposits(interaction.user.id, 3),
        withdrawals: store.listUserWithdrawals(interaction.user.id, 3),
        bets: bets.listUserBets(interaction.user.id, 20),
        config,
    });
    await interaction.reply(ephemeral([embed]));
}
async function handleDepositar(interaction) {
    const config = store.getConfig();
    const address = store.depositAddress(config);
    if (!address) {
        await interaction.reply(ephemeral([
            buildErrorEmbed('A carteira de depósito ainda não foi configurada. Avise a administração.'),
        ]));
        return;
    }
    if (!config.enabled) {
        await interaction.reply(ephemeral([buildErrorEmbed('O sistema de CHZ está desativado no momento.')]));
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
async function handleConfirmar(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const hash = interaction.options.getString('hash', true).trim();
    try {
        const result = await service.confirmByHash(interaction.client, {
            hash,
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
        await interaction.editReply({
            embeds: [ui.buildDepositCreditedEmbed(result.deposit, result.balance)],
        });
    }
    catch (error) {
        if (!(error instanceof service.ChzError))
            log.error('[chz] Falha ao confirmar depósito:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
async function handleApostar(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        const rodada = rodadaService.getRodadaAberta(interaction.guildId);
        if (!rodada) {
            await interaction.editReply({ embeds: [buildErrorEmbed('Nenhuma rodada aberta no momento.')] });
            return;
        }
        const partidaId = interaction.options.getInteger('jogo', true);
        const mandante = interaction.options.getInteger('mandante', true);
        const visitante = interaction.options.getInteger('visitante', true);
        const amount = parseChz(interaction.options.getString('valor', true));
        if (amount <= 0n) {
            await interaction.editReply({ embeds: [buildErrorEmbed('O valor da aposta precisa ser maior que zero.')] });
            return;
        }
        const { bet } = bets.registrarPalpiteComChz({
            rodadaId: rodada.id,
            partidaId,
            userId: interaction.user.id,
            username: interaction.user.username,
            mandante,
            visitante,
            amountWei: amount,
        });
        const partida = rodadaService.getPartida(rodada.id, partidaId);
        await interaction.editReply({
            embeds: [
                ui.buildBetEmbed({
                    bet,
                    partida,
                    mandante,
                    visitante,
                    balance: store.getBalance(interaction.user.id),
                    config: store.getConfig(),
                }),
            ],
        });
    }
    catch (error) {
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
async function handleSacar(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        const amount = parseChz(interaction.options.getString('valor', true));
        const withdrawal = await service.requestWithdrawal(interaction.client, {
            userId: interaction.user.id,
            username: interaction.user.username,
            amountWei: amount,
            address: interaction.options.getString('endereco'),
        });
        await interaction.editReply({
            embeds: [
                buildSuccessEmbed('📤 Saque na fila', `Pedido **#${withdrawal.id}** de **${formatChzLabel(withdrawal.amount_wei)}** registrado.\n` +
                    `Destino: \`${withdrawal.to_address}\`\n\n` +
                    'A equipe paga manualmente e você recebe um aviso na DM com o hash da transação.\n' +
                    `Saldo restante: **${formatChzLabel(store.getBalance(interaction.user.id))}**`),
            ],
        });
    }
    catch (error) {
        if (!(error instanceof service.ChzError))
            log.error('[chz] Falha ao pedir saque:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
    }
}
const LEDGER_LABEL = {
    deposito: '📥 Depósito',
    aposta: '🎯 Aposta',
    aposta_premio: '🏆 Prêmio',
    aposta_reembolso: '↩️ Aposta devolvida',
    saque_solicitado: '📤 Saque pedido',
    saque_reembolso: '↩️ Saque devolvido',
    ajuste_admin: '🛠️ Ajuste da equipe',
    saque: '📤 Saque pedido',
};
async function handleHistorico(interaction) {
    const ledger = store.listLedger(interaction.user.id, 12);
    const minhasApostas = bets.listUserBets(interaction.user.id, 8);
    const embed = new EmbedBuilder()
        .setColor(ui.COLOR)
        .setTitle('📜 Histórico CHZ')
        .setDescription(ledger.length === 0
        ? 'Nenhuma movimentação ainda.'
        : ledger
            .map((row) => {
            const delta = toBigInt(row.delta_wei);
            const sinal = delta >= 0n ? '+' : '-';
            const abs = delta < 0n ? -delta : delta;
            return (`${LEDGER_LABEL[row.source] ?? row.source} · **${sinal}${formatChz(abs)} CHZ** ` +
                `→ ${formatChz(row.balance_after_wei)}`);
        })
            .join('\n')
            .slice(0, 4000));
    if (minhasApostas.length > 0) {
        embed.addFields({
            name: '🎯 Suas apostas',
            value: minhasApostas
                .map((bet) => {
                const p = rodadaService.getPartida(bet.rodada_id, bet.partida_id);
                return `${ui.statusLabel(bet.status)} **${formatChzLabel(bet.amount_wei)}** ` +
                    `(${p ? `${p.time_mandante} x ${p.time_visitante}` : `jogo ${bet.partida_id}`})` +
                    (bet.status === 'won' ? ` → **${formatChzLabel(bet.payout_wei)}**` : '');
            })
                .join('\n')
                .slice(0, 1024),
        });
    }
    await interaction.reply(ephemeral([embed]));
}
async function handlePainel(interaction) {
    if (!(await denyUnlessAdmin(interaction)))
        return;
    const channel = interaction.options.getChannel('canal') ?? interaction.channel;
    if (!channel?.isSendable?.()) {
        await interaction.reply(ephemeral([buildErrorEmbed('Escolha um canal de texto onde eu consiga enviar mensagens.')]));
        return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
        await service.publishPanel(interaction.client, channel);
        await interaction.editReply({
            embeds: [buildSuccessEmbed('💰 Painel publicado', `Painel da carteira CHZ enviado em ${channel}.`)],
        });
    }
    catch (error) {
        log.error('[chz] Falha ao publicar painel:', error);
        await interaction.editReply({ embeds: [buildErrorEmbed('Não consegui publicar o painel neste canal.')] });
    }
}
async function handleAdminVer(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const report = await service.statusReport();
    const { config } = report;
    const embed = new EmbedBuilder()
        .setColor(config.enabled ? ui.COLOR_OK : ui.COLOR_WARN)
        .setTitle('⚙️ Sistema CHZ')
        .addFields({ name: 'Status', value: config.enabled ? '🟢 Ativo' : '🔴 Desativado', inline: true }, { name: 'Rede', value: `${env.chzNetworkName} (id ${env.chzChainId})`, inline: true }, { name: 'Confirmações', value: String(env.chzMinConfirmations), inline: true }, {
        name: '📥 Carteira de depósito',
        value: report.address ? `\`${report.address}\`` : '_não configurada_',
    }, {
        name: '💰 Saldo on-chain',
        value: report.onchain != null ? formatChzLabel(report.onchain) : `_indisponível_`,
        inline: true,
    }, { name: '📊 Devido aos membros', value: formatChzLabel(report.passivo), inline: true }, { name: '🎯 Em jogo agora', value: formatChzLabel(report.emJogo), inline: true }, { name: '📤 Saques na fila', value: formatChzLabel(report.pendingWithdrawals), inline: true }, {
        name: '🎲 Resultado da casa',
        value: formatChzLabel(report.stats.resultadoCasa),
        inline: true,
    }, {
        name: '💵 Limites',
        value: `Depósito mín.: **${formatChzLabel(config.min_deposit_wei)}**\n` +
            `Aposta: **${formatChzLabel(config.bet_min_wei)}** a **${formatChzLabel(config.bet_max_wei)}**\n` +
            `Saque mín.: **${formatChzLabel(config.withdraw_min_wei)}**\n` +
            `Paga **${config.mult_exato}x** no exato e **${config.mult_vencedor}x** no vencedor`,
    }, {
        name: '🔎 Watcher',
        value: `Último bloco lido: **${report.scan?.last_block ?? '—'}**\n` +
            `Última execução: ${report.scan?.last_run_at ?? '—'}` +
            (report.scan?.last_error ? `\n⚠️ ${report.scan.last_error}` : ''),
    }, {
        name: '📝 Canal de logs',
        value: config.log_channel_id ? `<#${config.log_channel_id}>` : '_usa CO_LOG_CHANNEL_ID_',
        inline: true,
    });
    if (report.onchain != null) {
        const cobertura = report.onchain - report.passivo;
        embed.addFields({
            name: cobertura >= 0n ? '✅ Cobertura' : '🚨 Falta na carteira',
            value: cobertura >= 0n
                ? `Sobra **${formatChzLabel(cobertura)}** na carteira além do que é devido.`
                : `A carteira tem **${formatChzLabel(-cobertura)}** menos do que o bot deve aos membros.`,
        });
    }
    if (report.chainError) {
        embed.addFields({ name: '⚠️ RPC', value: report.chainError.slice(0, 300) });
    }
    else if (report.network && !report.network.ok) {
        embed.addFields({
            name: '⚠️ Rede divergente',
            value: `O RPC respondeu chainId **${report.network.chainId}**, mas o esperado é **${report.network.expected}**.`,
        });
    }
    await interaction.editReply({ embeds: [embed] });
}
async function handleAdmin(interaction, sub) {
    if (!(await denyUnlessAdmin(interaction)))
        return;
    if (sub === 'ver') {
        await handleAdminVer(interaction);
        return;
    }
    if (sub === 'ativar') {
        const ativo = interaction.options.getBoolean('ativo', true);
        const address = store.depositAddress();
        if (ativo && !address) {
            await interaction.reply(ephemeral([
                buildErrorEmbed('Configure a carteira de depósito antes de ativar (`/chz admin endereco`).'),
            ]));
            return;
        }
        store.updateConfig({ enabled: ativo ? 1 : 0 });
        await service.refreshPanel(interaction.client);
        await interaction.reply(ephemeral([
            buildSuccessEmbed('⚙️ Sistema CHZ atualizado', ativo
                ? 'Depósitos, apostas e saques em CHZ estão **ativos**.'
                : 'Sistema em pausa: ninguém consegue depositar, apostar ou sacar.'),
        ]));
        return;
    }
    if (sub === 'endereco') {
        const carteira = chain.normalizeAddress(interaction.options.getString('carteira', true));
        if (!carteira) {
            await interaction.reply(ephemeral([buildErrorEmbed('Endereço inválido. Use o formato `0x` + 40 caracteres.')]));
            return;
        }
        store.updateConfig({ deposit_address: carteira });
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📥 Carteira de depósito definida', `\`${carteira}\`\n[Ver no explorer](${chain.addressUrl(carteira)})\n\n` +
                'Depósitos passam a ser detectados a partir dos próximos blocos.'),
        ]));
        return;
    }
    if (sub === 'minimos') {
        const patch = {};
        const feedback = [];
        const campos = [
            ['deposito', 'min_deposit_wei', 'Depósito mínimo'],
            ['aposta-min', 'bet_min_wei', 'Aposta mínima'],
            ['aposta-max', 'bet_max_wei', 'Aposta máxima'],
            ['saque', 'withdraw_min_wei', 'Saque mínimo'],
        ];
        try {
            for (const [option, column, label] of campos) {
                const raw = interaction.options.getString(option);
                if (!raw)
                    continue;
                const wei = parseChz(raw);
                patch[column] = toWeiString(wei);
                feedback.push(`${label}: **${formatChzLabel(wei)}**`);
            }
        }
        catch (error) {
            await interaction.reply(ephemeral([buildErrorEmbed(errorMessage(error))]));
            return;
        }
        if (feedback.length === 0) {
            await interaction.reply(ephemeral([buildErrorEmbed('Informe ao menos um valor para alterar.')]));
            return;
        }
        // Valida antes de salvar (antes salvava e só depois avisava, deixando a config inválida ativa).
        const atual = store.getConfig();
        const minFinal = toBigInt(patch.bet_min_wei ?? atual.bet_min_wei);
        const maxFinal = toBigInt(patch.bet_max_wei ?? atual.bet_max_wei);
        if (minFinal > maxFinal) {
            await interaction.reply(ephemeral([
                buildErrorEmbed(`A aposta mínima (**${formatChzLabel(minFinal)}**) ficaria maior que a máxima (**${formatChzLabel(maxFinal)}**). Nada foi alterado.`),
            ]));
            return;
        }
        store.updateConfig(patch);
        await service.refreshPanel(interaction.client);
        await interaction.reply(ephemeral([buildSuccessEmbed('💵 Limites atualizados', feedback.join('\n'))]));
        return;
    }
    if (sub === 'multiplicadores') {
        const exato = interaction.options.getString('exato');
        const vencedor = interaction.options.getString('vencedor');
        if (!exato && !vencedor) {
            await interaction.reply(ephemeral([buildErrorEmbed('Informe ao menos um multiplicador.')]));
            return;
        }
        const patch = {};
        for (const [value, column] of [
            [exato, 'mult_exato'],
            [vencedor, 'mult_vencedor'],
        ]) {
            if (!value)
                continue;
            if (!isValidMultiplier(value)) {
                await interaction.reply(ephemeral([
                    buildErrorEmbed('Multiplicador inválido. Use um número entre 1 e 100, por exemplo `5` ou `1.8`.'),
                ]));
                return;
            }
            patch[column] = String(value).replace(',', '.');
        }
        const updated = store.updateConfig(patch);
        await service.refreshPanel(interaction.client);
        await interaction.reply(ephemeral([
            buildSuccessEmbed('🎯 Multiplicadores atualizados', `Placar exato paga **${updated.mult_exato}x** e acerto de vencedor paga **${updated.mult_vencedor}x**.\n\n` +
                '_Lembre que aqui é dinheiro real: multiplicador alto no acerto de vencedor ' +
                'favorece quem aposta sempre no favorito._'),
        ]));
        return;
    }
    if (sub === 'canal-logs') {
        const canal = interaction.options.getChannel('canal', true);
        store.updateConfig({ log_channel_id: canal.id });
        await interaction.reply(ephemeral([
            buildSuccessEmbed('📝 Canal de logs definido', `Depósitos, saques e pedidos da fila vão para ${canal}.`),
        ]));
        return;
    }
    if (sub === 'depositos') {
        const status = interaction.options.getString('status');
        const lista = store.listDeposits({ status: status ?? undefined, limit: 12 });
        await interaction.reply(ephemeral([
            lista.length === 0
                ? buildSuccessEmbed('📥 Depósitos', 'Nenhum depósito registrado com esse filtro.')
                : buildSuccessEmbed('📥 Depósitos detectados', lista
                    .map((d) => `${ui.statusLabel(d.status)} **${formatChzLabel(d.amount_wei)}** · ` +
                    (d.user_id ? `<@${d.user_id}>` : '_sem dono_') +
                    `\n\`${d.from_address}\` · [tx](${chain.txUrl(d.tx_hash)})` +
                    (d.note ? `\n_${d.note}_` : ''))
                    .join('\n\n')
                    .slice(0, 4000)),
        ]));
        return;
    }
    if (sub === 'creditar') {
        const membro = interaction.options.getUser('membro', true);
        if (membro.id === interaction.user.id) {
            await interaction.reply(ephemeral([buildErrorEmbed('Você não pode creditar um depósito para você mesmo. Peça para outro admin.')]));
            return;
        }
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const hash = interaction.options.getString('hash', true).trim();
        try {
            const result = await service.creditManually(interaction.client, {
                hash,
                userId: membro.id,
                adminId: interaction.user.id,
            });
            await interaction.editReply({
                embeds: [
                    buildSuccessEmbed('🛠️ Depósito creditado', `**${formatChzLabel(result.amount)}** creditados para ${membro}.\n` +
                        `Saldo do membro: **${formatChzLabel(result.balance)}**`),
                ],
            });
        }
        catch (error) {
            if (!(error instanceof service.ChzError))
                log.error('[chz] Falha ao creditar manualmente:', error);
            await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
        }
        return;
    }
    if (sub === 'saques') {
        const fila = store.listWithdrawals({ status: 'pending', limit: 10 });
        if (fila.length === 0) {
            await interaction.reply(ephemeral([buildSuccessEmbed('📤 Fila de saques', 'Nenhum saque pendente.')]));
            return;
        }
        await interaction.reply({
            embeds: fila.slice(0, 5).map((w) => ui.buildWithdrawalEmbed(w, { forAdmin: true })),
            components: ui.buildWithdrawalComponents(fila[0]),
            flags: MessageFlags.Ephemeral,
        });
        return;
    }
    if (sub === 'pagar' || sub === 'recusar') {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const id = interaction.options.getInteger('id', true);
        try {
            if (sub === 'pagar') {
                const paid = await service.payWithdrawal(interaction.client, {
                    id,
                    txHash: interaction.options.getString('hash'),
                    adminId: interaction.user.id,
                });
                await interaction.editReply({ embeds: [ui.buildWithdrawalEmbed(paid)] });
                return;
            }
            const rejected = await service.rejectWithdrawal(interaction.client, {
                id,
                note: interaction.options.getString('motivo'),
                adminId: interaction.user.id,
            });
            await interaction.editReply({ embeds: [ui.buildWithdrawalEmbed(rejected)] });
        }
        catch (error) {
            if (!(error instanceof service.ChzError))
                log.error(`[chz] Falha em /chz admin ${sub}:`, error);
            await interaction.editReply({ embeds: [buildErrorEmbed(errorMessage(error))] });
        }
        return;
    }
    if (sub === 'reembolsar') {
        const partidaId = interaction.options.getInteger('jogo');
        const membro = interaction.options.getUser('membro');
        const motivo = interaction.options.getString('motivo') ?? 'Reembolso manual da equipe';
        // O jogo pode estar numa rodada aberta ou já fechada (caso comum de adiamento).
        const rodada = partidaId ? rodadaService.getRodadaAtivaDaPartida(interaction.guildId, partidaId) : null;
        if (partidaId && !rodada) {
            await interaction.reply(ephemeral([
                buildErrorEmbed('Não encontrei esse jogo em nenhuma rodada aberta ou fechada deste servidor. Confira o ID do jogo.'),
            ]));
            return;
        }
        const { bets: devolvidas, total } = bets.refundPendingChzBets({
            rodadaId: rodada?.id,
            partidaId: partidaId ?? undefined,
            userId: membro?.id,
            reason: motivo,
        });
        await interaction.reply(ephemeral([
            devolvidas.length === 0
                ? buildSuccessEmbed('↩️ Reembolso', 'Nenhuma aposta pendente encontrada com esse filtro.')
                : buildSuccessEmbed('↩️ Apostas devolvidas', `**${devolvidas.length}** aposta(s) devolvida(s), total de **${formatChzLabel(total)}**.\n` +
                    `Motivo: ${motivo}`),
        ]));
        await service.sendChzLog(interaction.client, {
            embeds: [
                ui.buildLogEmbed('↩️ Apostas em CHZ devolvidas', `<@${interaction.user.id}> devolveu **${devolvidas.length}** aposta(s) · **${formatChzLabel(total)}**\n` +
                    `Motivo: ${motivo}`, ui.COLOR_WARN),
            ],
        });
        return;
    }
    if (sub === 'ajustar') {
        const membro = interaction.options.getUser('membro', true);
        if (membro.id === interaction.user.id) {
            await interaction.reply(ephemeral([buildErrorEmbed('Você não pode ajustar o seu próprio saldo. Peça para outro admin.')]));
            return;
        }
        const operacao = interaction.options.getString('operacao', true);
        const motivo = interaction.options.getString('motivo') ?? 'Ajuste manual';
        try {
            const amount = parseChz(interaction.options.getString('valor', true));
            const balance = operacao === 'add'
                ? store.credit(membro.id, amount, 'ajuste_admin', motivo, membro.username)
                : store.debit(membro.id, amount, 'ajuste_admin', motivo, membro.username);
            await interaction.reply(ephemeral([
                buildSuccessEmbed('🛠️ Saldo ajustado', `${operacao === 'add' ? 'Somados' : 'Removidos'} **${formatChzLabel(amount)}** ` +
                    `${operacao === 'add' ? 'para' : 'de'} ${membro}.\n` +
                    `Saldo agora: **${formatChzLabel(balance)}**\nMotivo: ${motivo}`),
            ]));
            await service.sendChzLog(interaction.client, {
                embeds: [
                    ui.buildLogEmbed('🛠️ Ajuste manual de saldo CHZ', `<@${interaction.user.id}> ${operacao === 'add' ? 'somou' : 'removeu'} ` +
                        `**${formatChzLabel(amount)}** ${operacao === 'add' ? 'para' : 'de'} <@${membro.id}>\n` +
                        `Motivo: ${motivo}`, ui.COLOR_WARN),
                ],
            });
        }
        catch (error) {
            await interaction.reply(ephemeral([buildErrorEmbed(errorMessage(error))]));
        }
        return;
    }
    await interaction.reply(ephemeral([buildErrorEmbed('Subcomando administrativo desconhecido.')]));
}
const chzCommand = {
    data,
    execute: async (interaction) => {
        if (!interaction.guildId) {
            await interaction.reply(ephemeral([buildErrorEmbed('Use este comando dentro de um servidor.')]));
            return;
        }
        const group = interaction.options.getSubcommandGroup(false);
        const sub = interaction.options.getSubcommand(true);
        if (group === 'admin') {
            await handleAdmin(interaction, sub);
            return;
        }
        if (sub === 'carteira')
            return handleCarteira(interaction);
        if (sub === 'depositar')
            return handleDepositar(interaction);
        if (sub === 'confirmar')
            return handleConfirmar(interaction);
        if (sub === 'apostar')
            return handleApostar(interaction);
        if (sub === 'sacar')
            return handleSacar(interaction);
        if (sub === 'historico')
            return handleHistorico(interaction);
        if (sub === 'painel')
            return handlePainel(interaction);
        await interaction.reply(ephemeral([buildErrorEmbed('Subcomando desconhecido.')]));
    },
};
module.exports = {
    isChzAdminMember, chzCommand, handleHistorico };
