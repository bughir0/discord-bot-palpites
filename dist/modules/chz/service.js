"use strict";
const { env } = require("../../config");
const { log } = require("../../utils/logger");
const store = require("./store");
const chain = require("./chain");
const ui = require("./ui");
const bets = require("./bets");
const { toBigInt, formatChzLabel } = require("./amount");
class ChzError extends Error {
}
function fail(message) {
    throw new ChzError(message);
}
async function resolveChannel(client, channelId) {
    if (!channelId)
        return null;
    try {
        return (await client.channels.fetch(channelId)) ?? null;
    }
    catch {
        return null;
    }
}
async function sendChzLog(client, payload, config) {
    const cfg = config ?? store.getConfig();
    const channel = await resolveChannel(client, cfg.log_channel_id ?? env.coLogChannelId);
    if (!channel?.isSendable?.())
        return null;
    try {
        return await channel.send(payload);
    }
    catch (error) {
        log.error('[chz] Falha ao enviar log:', error);
        return null;
    }
}
async function dmUser(client, userId, payload) {
    try {
        const user = await client.users.fetch(userId);
        await user.send(payload);
        return true;
    }
    catch {
        return false;
    }
}
/**
 * Descobre de quem é o depósito pelo endereço remetente.
 * Se o mesmo endereço estiver registrado por mais de um membro a atribuição fica
 * ambígua de propósito — o depósito vira órfão e um admin decide.
 */
function attributeSender(fromAddress) {
    const matches = store.findUsersByAddress(fromAddress);
    if (matches.length === 1) {
        return { userId: matches[0].discord_user_id, username: matches[0].discord_username };
    }
    if (matches.length > 1)
        return { ambiguous: true };
    return null;
}
/** Grava a transferência recebida (sem creditar) e devolve a linha do depósito. */
function recordDeposit({ txHash, from, to, amountWei, blockNumber, detectedBy }) {
    const existing = store.getDepositByHash(txHash);
    if (existing)
        return { deposit: existing, created: false };
    const attribution = attributeSender(from);
    let status = 'pending';
    let note = null;
    if (attribution?.ambiguous) {
        status = 'orphan';
        note = 'Endereço remetente registrado por mais de um membro';
    }
    else if (!attribution) {
        status = 'orphan';
        note = 'Remetente sem carteira verificada no bot';
    }
    return store.insertDeposit({
        txHash,
        userId: attribution?.ambiguous ? null : attribution?.userId ?? null,
        fromAddress: from,
        toAddress: to,
        amountWei,
        blockNumber,
        status,
        note,
        detectedBy: detectedBy ?? 'watcher',
    });
}
/**
 * Credita o depósito se ele tiver dono e passar do mínimo.
 * É idempotente: dá para chamar de novo à vontade (watcher, confirmação manual, reprocesso).
 */
/**
 * Confere (com cache de 10 min) se o RPC é da rede configurada. Sem isso, um
 * CHZ_RPC_URL apontando para a testnet creditaria CHZ de teste como saldo real.
 */
let redeCache = { ok: false, exp: 0, detalhe: '' };
async function redeCorreta() {
    if (redeCache.exp > Date.now())
        return redeCache;
    try {
        const network = await chain.checkNetwork();
        redeCache = {
            ok: network.ok,
            exp: Date.now() + 10 * 60 * 1000,
            detalhe: network.ok ? '' : `RPC está na rede ${network.chainId}, esperado ${network.expected}`,
        };
    }
    catch (error) {
        redeCache = { ok: false, exp: Date.now() + 60 * 1000, detalhe: error?.message ?? String(error) };
    }
    if (!redeCache.ok)
        log.once?.('chz-rede-errada', 30 * 60_000, 'error', `[chz] Créditos pausados: ${redeCache.detalhe}. Confira CHZ_RPC_URL / CHZ_NETWORK.`);
    return redeCache;
}
async function tryCreditDeposit(client, deposit, { config, forcedUserId } = {}) {
    if (deposit.status === 'credited')
        return { credited: false, reason: 'ja_creditado', deposit };
    const cfg = config ?? store.getConfig();
    const attribution = forcedUserId
        ? { userId: forcedUserId }
        : attributeSender(deposit.from_address);
    if (attribution?.ambiguous) {
        store.setDepositStatus(deposit.id, 'orphan', 'Endereço remetente registrado por mais de um membro');
        return { credited: false, reason: 'ambiguo', deposit: store.getDepositByHash(deposit.tx_hash) };
    }
    if (!attribution?.userId) {
        store.setDepositStatus(deposit.id, 'orphan', 'Remetente sem carteira verificada no bot');
        return { credited: false, reason: 'sem_dono', deposit: store.getDepositByHash(deposit.tx_hash) };
    }
    const amount = toBigInt(deposit.amount_wei);
    const min = toBigInt(cfg.min_deposit_wei);
    if (amount < min && !forcedUserId) {
        store.setDepositStatus(deposit.id, 'below_min', `Abaixo do mínimo de ${formatChzLabel(min)}`);
        return { credited: false, reason: 'abaixo_minimo', deposit: store.getDepositByHash(deposit.tx_hash) };
    }
    const result = store.creditDepositOnce({
        depositId: deposit.id,
        userId: attribution.userId,
        amountWei: amount,
        username: attribution.username ?? null,
        txHash: deposit.tx_hash,
    });
    if (!result.ok) {
        return { credited: false, reason: 'ja_creditado', deposit: store.getDepositByHash(deposit.tx_hash) };
    }
    const credited = store.getDepositByHash(deposit.tx_hash);
    log.info(`[chz] Depósito creditado: ${formatChzLabel(amount)} para ${attribution.userId} (${deposit.tx_hash})`);
    await dmUser(client, attribution.userId, {
        embeds: [ui.buildDepositCreditedEmbed(credited, result.balance)],
    });
    await sendChzLog(client, {
        embeds: [
            ui.buildLogEmbed('📥 Depósito CHZ creditado', `<@${attribution.userId}> recebeu **${formatChzLabel(amount)}**\n` +
                `De \`${deposit.from_address}\`\n` +
                `[Ver transação](${chain.txUrl(deposit.tx_hash)})`, ui.COLOR_OK),
        ],
    }, cfg);
    return { credited: true, deposit: credited, balance: result.balance };
}
/** Depósitos que ficaram sem dono podem ser creditados depois que o membro registra a wallet. */
async function reprocessOpenDeposits(client, config) {
    const pendentes = [
        ...store.listDeposits({ status: 'pending', limit: 25 }),
        ...store.listDeposits({ status: 'orphan', limit: 25 }),
        ...store.listDeposits({ status: 'below_min', limit: 25 }),
    ];
    let creditados = 0;
    for (const deposit of pendentes) {
        const result = await tryCreditDeposit(client, deposit, { config });
        if (result.credited)
            creditados++;
    }
    return creditados;
}
async function isSuccessfulTx(hash) {
    const receipt = await chain.getTransactionReceipt(hash);
    return receipt?.status === '0x1';
}
/**
 * Varre os blocos novos procurando transferências nativas para a carteira do bot.
 * O cursor fica `chzMinConfirmations` blocos atrás da ponta, então tudo que o
 * watcher encontra já está confirmado.
 */
async function runWatcher(client) {
    if (!(await redeCorreta()).ok)
        return { encontrados: 0, pausado: 'rede' };
    const config = store.getConfig();
    const address = store.depositAddress(config);
    if (!config.enabled)
        return { skipped: 'desativado' };
    if (!address)
        return { skipped: 'sem_endereco' };
    try {
        const head = await chain.getBlockNumber();
        const minConfirmations = BigInt(Math.max(1, env.chzMinConfirmations));
        if (head <= minConfirmations)
            return { skipped: 'rede_muito_nova' };
        const safeHead = head - minConfirmations;
        const cursor = store.getScanCursor();
        if (cursor === null) {
            store.setScanCursor(safeHead);
            log.info(`[chz] Watcher iniciado no bloco ${safeHead} (${address})`);
            return { initialized: String(safeHead) };
        }
        if (cursor >= safeHead) {
            await reprocessOpenDeposits(client, config);
            return { upToDate: true, cursor: String(cursor) };
        }
        const maxBlocks = BigInt(Math.max(1, env.chzScanBlocksPerCycle));
        const target = safeHead - cursor > maxBlocks ? cursor + maxBlocks : safeHead;
        let encontrados = 0;
        for (let n = cursor + 1n; n <= target; n++) {
            const block = await chain.getBlockWithTransactions(n);
            if (!block)
                break;
            for (const tx of block.transactions ?? []) {
                if (chain.normalizeAddress(tx.to) !== address)
                    continue;
                const value = toBigInt(tx.value ?? '0x0');
                if (value <= 0n)
                    continue;
                if (!(await isSuccessfulTx(tx.hash)))
                    continue;
                const { deposit } = recordDeposit({
                    txHash: tx.hash,
                    from: chain.normalizeAddress(tx.from) ?? tx.from,
                    to: address,
                    amountWei: value,
                    blockNumber: Number(n),
                    detectedBy: 'watcher',
                });
                encontrados++;
                await tryCreditDeposit(client, deposit, { config });
            }
            store.setScanCursor(n);
        }
        const reprocessados = await reprocessOpenDeposits(client, config);
        return {
            scannedTo: String(target),
            atrasado: String(safeHead - target),
            encontrados,
            reprocessados,
        };
    }
    catch (error) {
        store.setScanError(error?.message ?? String(error));
        log.once('chz-watcher-error', 15 * 60_000, 'warn', `[chz] Watcher falhou: ${error?.message ?? error}`);
        return { error: error?.message ?? String(error) };
    }
}
/**
 * Confere um hash informado pelo membro. Serve para creditar na hora, sem esperar
 * o ciclo do watcher, e para recuperar depósitos que o watcher não viu.
 */
async function confirmByHash(client, { hash, userId, isAdminCall = false, forcedUserId = null }) {
    if (!chain.isTxHash(hash)) {
        fail('Hash inválido. Ele tem 66 caracteres e começa com `0x`.');
    }
    const config = store.getConfig();
    const address = store.depositAddress(config);
    if (!address)
        fail('A carteira de depósito ainda não foi configurada. Avise a administração.');
    if (!(await redeCorreta()).ok)
        fail('A conexão com a Chiliz Chain está apontando para a rede errada, então depósitos estão pausados. Avise a administração.');
    const known = store.getDepositByHash(hash);
    if (known?.status === 'credited') {
        fail(`Esse depósito de **${formatChzLabel(known.amount_wei)}** já foi creditado` +
            (known.user_id ? ` para <@${known.user_id}>.` : '.'));
    }
    const tx = await chain.getTransaction(hash);
    if (!tx)
        fail('Transação não encontrada na Chiliz Chain. Confira o hash e se a rede é a correta.');
    if (!tx.blockNumber) {
        fail('A transação ainda não entrou em um bloco. Espere alguns segundos e tente de novo.');
    }
    if (chain.normalizeAddress(tx.to) !== address) {
        fail('Essa transação não foi enviada para a carteira do bot.\n' +
            `Endereço correto: \`${address}\``);
    }
    const value = toBigInt(tx.value ?? '0x0');
    if (value <= 0n)
        fail('Essa transação não transferiu CHZ.');
    if (!(await isSuccessfulTx(hash)))
        fail('Essa transação falhou na rede, então não houve transferência.');
    const head = await chain.getBlockNumber();
    const confirmations = head - toBigInt(tx.blockNumber) + 1n;
    const needed = BigInt(Math.max(1, env.chzMinConfirmations));
    const from = chain.normalizeAddress(tx.from) ?? tx.from;
    if (confirmations < needed) {
        return {
            pending: true,
            confirmations,
            needed,
            amount: value,
            from,
        };
    }
    const { deposit } = recordDeposit({
        txHash: hash,
        from,
        to: address,
        amountWei: value,
        blockNumber: Number(toBigInt(tx.blockNumber)),
        detectedBy: isAdminCall ? 'admin' : 'membro',
    });
    if (!isAdminCall) {
        const wallets = store.listUserAddresses(userId);
        if (!wallets.includes(from)) {
            fail('O CHZ dessa transação saiu de `' +
                from +
                '`, que não é uma carteira verificada no seu perfil.\n' +
                'Verifique esse endereço no site do Palpito (passo a passo em `/minhas-wallets`) e confirme de novo — ou peça ajuda à equipe.');
        }
    }
    // Fora de chamada de admin nunca forçamos o dono: a atribuição passa pelo
    // endereço registrado, então endereço repetido entre membros vira órfão em vez
    // de creditar para quem chegou primeiro no comando.
    const result = await tryCreditDeposit(client, deposit, {
        config,
        forcedUserId: isAdminCall ? forcedUserId : null,
    });
    if (!result.credited) {
        if (result.reason === 'abaixo_minimo') {
            fail(`Depósito de **${formatChzLabel(value)}** está abaixo do mínimo de ` +
                `**${formatChzLabel(config.min_deposit_wei)}**. Fale com a equipe para creditar manualmente.`);
        }
        if (result.reason === 'ambiguo') {
            fail('Esse endereço remetente está registrado por mais de um membro, então preciso que a ' +
                'equipe credite manualmente para evitar erro.');
        }
        if (result.reason === 'sem_dono') {
            fail('Não consegui identificar o dono desse depósito. Verifique a carteira remetente no site do Palpito e tente de novo.');
        }
        fail('Esse depósito já foi processado.');
    }
    return { credited: true, deposit: result.deposit, balance: result.balance, amount: value };
}
/** Admin creditando manualmente um depósito órfão (ex.: enviado de corretora). */
async function creditManually(client, { hash, userId, adminId }) {
    const result = await confirmByHash(client, {
        hash,
        userId,
        isAdminCall: true,
        forcedUserId: userId,
    });
    if (result.pending) {
        fail(`Esse depósito ainda tem **${result.confirmations}/${result.needed}** confirmações. ` +
            'Nada foi creditado — espere alguns minutos e rode o comando de novo (o monitor também credita sozinho).');
    }
    await sendChzLog(client, {
        embeds: [
            ui.buildLogEmbed('🛠️ Depósito creditado manualmente', `<@${adminId}> creditou **${formatChzLabel(result.amount)}** para <@${userId}>\n` +
                `[Ver transação](${chain.txUrl(hash)})`, ui.COLOR_WARN),
        ],
    });
    return result;
}
async function requestWithdrawal(client, { userId, username, amountWei, address }) {
    const config = store.getConfig();
    if (!config.enabled)
        fail('O sistema de CHZ está desativado no momento.');
    const amount = toBigInt(amountWei);
    const min = toBigInt(config.withdraw_min_wei);
    if (amount < min)
        fail(`O saque mínimo é **${formatChzLabel(min)}**.`);
    const wallets = store.listUserAddresses(userId);
    if (wallets.length === 0) {
        fail('Verifique sua carteira no site do Palpito antes de sacar — é para ela que o pagamento vai (passo a passo em `/minhas-wallets`).');
    }
    if (!address && wallets.length > 1) {
        fail('Você tem mais de uma carteira verificada. Diga para qual quer sacar na opção `endereco`:\n' +
            wallets.map((w) => `\`${w}\``).join('\n'));
    }
    const target = address ? chain.normalizeAddress(address) : wallets[0];
    if (!target)
        fail('Endereço inválido. Use o formato `0x...`.');
    if (!wallets.includes(target)) {
        fail('Só é possível sacar para uma carteira verificada no seu perfil.\n' +
            `Suas carteiras verificadas: ${wallets.map((w) => `\`${w}\``).join(', ')}`);
    }
    if (store.countPendingWithdrawals(userId) > 0) {
        fail('Você já tem um saque na fila. Espere a equipe pagar antes de pedir outro.');
    }
    let withdrawal;
    try {
        withdrawal = store.holdForWithdrawal({ userId, username, toAddress: target, amountWei: amount });
    }
    catch (error) {
        if (error?.code === 'CHZ_INSUFFICIENT')
            fail(error.message);
        throw error;
    }
    const message = await sendChzLog(client, {
        content: '📤 **Novo pedido de saque em CHZ**',
        embeds: [ui.buildWithdrawalEmbed(withdrawal, { forAdmin: true })],
        components: ui.buildWithdrawalComponents(withdrawal),
    }, config);
    if (!message) {
        log.warn('[chz] Pedido de saque criado, mas não há canal de logs configurado (/chz admin canal-logs).');
    }
    return withdrawal;
}
async function payWithdrawal(client, { id, txHash, adminId }) {
    const withdrawal = store.getWithdrawal(id);
    if (!withdrawal)
        fail('Saque não encontrado.');
    if (withdrawal.status !== 'pending')
        fail(`O saque #${id} já está marcado como **${ui.statusLabel(withdrawal.status)}**.`);
    if (withdrawal.user_id === adminId)
        fail('Você não pode marcar como pago um saque seu. Peça para outro admin.');
    if (txHash && !chain.isTxHash(txHash))
        fail('Hash inválido. Ele tem 66 caracteres e começa com `0x`.');
    const { ok, withdrawal: paid } = store.markWithdrawalPaid(id, { txHash, decidedBy: adminId });
    if (!ok)
        fail(`O saque #${id} acabou de ser resolvido por outra pessoa (${ui.statusLabel(paid?.status)}).`);
    await dmUser(client, withdrawal.user_id, {
        embeds: [
            ui.buildLogEmbed('✅ Saque pago', `**${formatChzLabel(withdrawal.amount_wei)}** enviados para \`${withdrawal.to_address}\`` +
                (txHash ? `\n[Ver transação](${chain.txUrl(txHash)})` : ''), ui.COLOR_OK),
        ],
    });
    await sendChzLog(client, {
        embeds: [
            ui.buildLogEmbed('📤 Saque pago', `Saque #${id} de <@${withdrawal.user_id}> · **${formatChzLabel(withdrawal.amount_wei)}**\n` +
                `Confirmado por <@${adminId}>` +
                (txHash ? `\n[Ver transação](${chain.txUrl(txHash)})` : ''), ui.COLOR_OK),
        ],
    });
    return paid;
}
async function rejectWithdrawal(client, { id, note, adminId }) {
    const withdrawal = store.getWithdrawal(id);
    if (!withdrawal)
        fail('Saque não encontrado.');
    if (withdrawal.status !== 'pending')
        fail(`O saque #${id} já está marcado como **${ui.statusLabel(withdrawal.status)}**.`);
    const { ok, withdrawal: rejected } = store.rejectWithdrawalWithRefund(id, { note, decidedBy: adminId });
    if (!ok)
        fail(`O saque #${id} acabou de ser resolvido por outra pessoa (${ui.statusLabel(rejected?.status)}).`);
    await dmUser(client, withdrawal.user_id, {
        embeds: [
            ui.buildLogEmbed('↩️ Saque recusado', `**${formatChzLabel(withdrawal.amount_wei)}** voltaram para o seu saldo no bot.` +
                (note ? `\n**Motivo:** ${note}` : ''), ui.COLOR_ERR),
        ],
    });
    await sendChzLog(client, {
        embeds: [
            ui.buildLogEmbed('↩️ Saque recusado', `Saque #${id} de <@${withdrawal.user_id}> recusado por <@${adminId}>` +
                (note ? `\n**Motivo:** ${note}` : '') +
                `\nValor devolvido: **${formatChzLabel(withdrawal.amount_wei)}**`, ui.COLOR_ERR),
        ],
    });
    return rejected;
}
/** Relatório de solvência: o que existe na carteira on-chain contra o que o bot deve. */
async function statusReport() {
    const config = store.getConfig();
    const address = store.depositAddress(config);
    const passivo = store.sumBalances();
    const pendingWithdrawals = store
        .listWithdrawals({ status: 'pending', limit: 100 })
        .reduce((acc, w) => acc + toBigInt(w.amount_wei), 0n);
    const scan = store.getScanState();
    const stats = bets.getBetStats();
    let onchain = null;
    let network = null;
    let chainError = null;
    if (address) {
        try {
            onchain = await chain.getBalance(address);
            network = await chain.checkNetwork();
        }
        catch (error) {
            chainError = error?.message ?? String(error);
        }
    }
    return {
        config,
        address,
        passivo,
        pendingWithdrawals,
        emJogo: stats.emJogo,
        onchain,
        network,
        chainError,
        scan,
        stats,
    };
}
async function publishPanel(client, channel) {
    const config = store.getConfig();
    const message = await channel.send({
        embeds: [ui.buildPanelEmbed(config)],
        components: ui.buildPanelComponents(),
    });
    store.updateConfig({ panel_channel_id: channel.id, panel_message_id: message.id });
    return message;
}
async function refreshPanel(client) {
    const config = store.getConfig();
    if (!config.panel_channel_id || !config.panel_message_id)
        return false;
    const channel = await resolveChannel(client, config.panel_channel_id);
    if (!channel?.isTextBased?.())
        return false;
    try {
        const message = await channel.messages.fetch(config.panel_message_id);
        await message.edit({
            embeds: [ui.buildPanelEmbed(config)],
            components: ui.buildPanelComponents(),
        });
        return true;
    }
    catch {
        return false;
    }
}
module.exports = {
    ChzError,
    fail,
    resolveChannel,
    sendChzLog,
    dmUser,
    attributeSender,
    recordDeposit,
    tryCreditDeposit,
    reprocessOpenDeposits,
    runWatcher,
    confirmByHash,
    creditManually,
    requestWithdrawal,
    payWithdrawal,
    rejectWithdrawal,
    statusReport,
    publishPanel,
    refreshPanel,
};
