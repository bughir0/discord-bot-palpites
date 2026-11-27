"use strict";
const { getDb } = require("../../db/database");
const { env } = require("../../config");
const { toBigInt, toWeiString, formatChzLabel } = require("./amount");
const CONFIG_FIELDS = [
    'enabled',
    'deposit_address',
    'min_deposit_wei',
    'bet_min_wei',
    'bet_max_wei',
    'withdraw_min_wei',
    'mult_exato',
    'mult_vencedor',
    'log_channel_id',
    'panel_channel_id',
    'panel_message_id',
];
function db() {
    return getDb();
}
function getConfig() {
    db().prepare('INSERT OR IGNORE INTO chz_config (id) VALUES (1)').run();
    return db().prepare('SELECT * FROM chz_config WHERE id = 1').get();
}
function updateConfig(patch) {
    getConfig();
    const entries = Object.entries(patch).filter(([key]) => CONFIG_FIELDS.includes(key));
    if (entries.length === 0)
        return getConfig();
    const sets = entries.map(([key]) => `${key} = ?`).join(', ');
    const values = entries.map(([, value]) => (typeof value === 'boolean' ? (value ? 1 : 0) : value));
    db()
        .prepare(`UPDATE chz_config SET ${sets}, updated_at = datetime('now') WHERE id = 1`)
        .run(...values);
    return getConfig();
}
/** Carteira que recebe os depósitos: config do Discord tem prioridade sobre o .env. */
function depositAddress(config) {
    const cfg = config ?? getConfig();
    return cfg.deposit_address ?? env.chzDepositAddress ?? null;
}
function getBalanceRow(userId) {
    return (db().prepare('SELECT * FROM chz_balances WHERE user_id = ?').get(userId) ?? {
        user_id: userId,
        username: null,
        balance_wei: '0',
        total_deposited_wei: '0',
        total_withdrawn_wei: '0',
    });
}
function getBalance(userId) {
    return toBigInt(getBalanceRow(userId).balance_wei);
}
/**
 * Único ponto que mexe em saldo: grava o novo saldo e o lançamento no ledger
 * na mesma transação. `delta` negativo debita e nunca deixa o saldo abaixo de zero.
 */
function applyDelta(userId, delta, { source, reference = null, username = null }) {
    const amount = toBigInt(delta);
    const tx = db().transaction(() => {
        db()
            .prepare('INSERT OR IGNORE INTO chz_balances (user_id, username) VALUES (?, ?)')
            .run(userId, username);
        const row = db().prepare('SELECT * FROM chz_balances WHERE user_id = ?').get(userId);
        const current = toBigInt(row.balance_wei);
        const next = current + amount;
        if (next < 0n) {
            throw Object.assign(new Error(`Saldo insuficiente. Você tem **${formatChzLabel(current)}** disponível.`), { code: 'CHZ_INSUFFICIENT', balance: current });
        }
        const totalDeposited = source === 'deposito'
            ? toBigInt(row.total_deposited_wei) + amount
            : toBigInt(row.total_deposited_wei);
        db()
            .prepare(`UPDATE chz_balances SET balance_wei = ?, total_deposited_wei = ?,
          username = COALESCE(?, username), updated_at = datetime('now') WHERE user_id = ?`)
            .run(toWeiString(next), toWeiString(totalDeposited), username, userId);
        db()
            .prepare(`INSERT INTO chz_ledger (user_id, delta_wei, balance_after_wei, source, reference)
         VALUES (?, ?, ?, ?, ?)`)
            .run(userId, toWeiString(amount), toWeiString(next), source, reference);
        return next;
    });
    return tx();
}
function credit(userId, amount, source, reference, username) {
    return applyDelta(userId, toBigInt(amount), { source, reference, username });
}
function debit(userId, amount, source, reference, username) {
    return applyDelta(userId, -toBigInt(amount), { source, reference, username });
}
function listLedger(userId, limit = 10) {
    return db()
        .prepare('SELECT * FROM chz_ledger WHERE user_id = ? ORDER BY id DESC LIMIT ?')
        .all(userId, limit);
}
function listTopBalances(limit = 10) {
    // CAST em TEXT numérico funciona aqui porque saldos cabem em REAL para ordenação.
    return db()
        .prepare(`SELECT * FROM chz_balances WHERE balance_wei != '0'
       ORDER BY CAST(balance_wei AS REAL) DESC LIMIT ?`)
        .all(limit);
}
function sumBalances() {
    const rows = db().prepare('SELECT balance_wei FROM chz_balances').all();
    return rows.reduce((acc, row) => acc + toBigInt(row.balance_wei), 0n);
}
/** Wallets registradas no módulo `wallets` — base da identificação do remetente. */
function findUsersByAddress(address) {
    return db()
        .prepare(`SELECT DISTINCT discord_user_id, discord_username FROM registered_wallets
       WHERE wallet_address = ? AND verified_at IS NOT NULL`)
        .all(String(address ?? '').toLowerCase());
}
function listUserAddresses(userId) {
    return db()
        .prepare('SELECT wallet_address FROM registered_wallets WHERE discord_user_id = ? AND verified_at IS NOT NULL ORDER BY id')
        .all(userId)
        .map((row) => row.wallet_address);
}
function insertDeposit({ txHash, userId, fromAddress, toAddress, amountWei, blockNumber, status, note, detectedBy }) {
    const info = db()
        .prepare(`INSERT OR IGNORE INTO chz_deposits
        (tx_hash, user_id, from_address, to_address, amount_wei, block_number, status, note, detected_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(String(txHash).toLowerCase(), userId ?? null, String(fromAddress).toLowerCase(), String(toAddress).toLowerCase(), toWeiString(amountWei), blockNumber != null ? Number(blockNumber) : null, status ?? 'pending', note ?? null, detectedBy ?? 'watcher');
    return { created: info.changes > 0, deposit: getDepositByHash(txHash) };
}
function getDepositByHash(txHash) {
    return db()
        .prepare('SELECT * FROM chz_deposits WHERE tx_hash = ?')
        .get(String(txHash ?? '').toLowerCase()) ?? null;
}
function markDepositCredited(id, userId) {
    db()
        .prepare(`UPDATE chz_deposits SET status = 'credited', user_id = COALESCE(?, user_id),
        credited_at = datetime('now') WHERE id = ?`)
        .run(userId ?? null, id);
    return db().prepare('SELECT * FROM chz_deposits WHERE id = ?').get(id);
}
/**
 * Credita o depósito uma única vez: marca a linha como creditada com UPDATE
 * condicional e só então soma o saldo, tudo na mesma transação. Se duas rotinas
 * (watcher e confirmação manual) tentarem juntas, só a primeira credita.
 */
function creditDepositOnce({ depositId, userId, amountWei, username, txHash }) {
    const tx = db().transaction(() => {
        const claimed = db()
            .prepare(`UPDATE chz_deposits SET status = 'credited', user_id = ?, credited_at = datetime('now')
         WHERE id = ? AND status != 'credited'`)
            .run(userId, depositId);
        if (claimed.changes === 0)
            return { ok: false, balance: getBalance(userId) };
        const balance = credit(userId, amountWei, 'deposito', `deposit:${String(txHash).toLowerCase()}`, username);
        return { ok: true, balance };
    });
    return tx();
}
function setDepositStatus(id, status, note) {
    db()
        .prepare('UPDATE chz_deposits SET status = ?, note = COALESCE(?, note) WHERE id = ?')
        .run(status, note ?? null, id);
    return db().prepare('SELECT * FROM chz_deposits WHERE id = ?').get(id);
}
function listDeposits({ status, limit = 10 } = {}) {
    if (status) {
        return db()
            .prepare('SELECT * FROM chz_deposits WHERE status = ? ORDER BY id DESC LIMIT ?')
            .all(status, limit);
    }
    return db().prepare('SELECT * FROM chz_deposits ORDER BY id DESC LIMIT ?').all(limit);
}
function listUserDeposits(userId, limit = 5) {
    return db()
        .prepare('SELECT * FROM chz_deposits WHERE user_id = ? ORDER BY id DESC LIMIT ?')
        .all(userId, limit);
}
/** Debita o saldo e cria o pedido na mesma transação — nunca sai dinheiro sem pedido na fila. */
function holdForWithdrawal({ userId, username, toAddress, amountWei }) {
    const tx = db().transaction(() => {
        debit(userId, amountWei, 'saque_solicitado', `withdraw:${userId}`, username);
        const info = db()
            .prepare(`INSERT INTO chz_withdrawals (user_id, username, to_address, amount_wei)
         VALUES (?, ?, ?, ?)`)
            .run(userId, username ?? null, String(toAddress).toLowerCase(), toWeiString(amountWei));
        return getWithdrawal(Number(info.lastInsertRowid));
    });
    return tx();
}
function getWithdrawal(id) {
    return db().prepare('SELECT * FROM chz_withdrawals WHERE id = ?').get(id) ?? null;
}
function listWithdrawals({ status, limit = 10 } = {}) {
    if (status) {
        return db()
            .prepare('SELECT * FROM chz_withdrawals WHERE status = ? ORDER BY id ASC LIMIT ?')
            .all(status, limit);
    }
    return db().prepare('SELECT * FROM chz_withdrawals ORDER BY id DESC LIMIT ?').all(limit);
}
function listUserWithdrawals(userId, limit = 5) {
    return db()
        .prepare('SELECT * FROM chz_withdrawals WHERE user_id = ? ORDER BY id DESC LIMIT ?')
        .all(userId, limit);
}
function countPendingWithdrawals(userId) {
    return (db()
        .prepare(`SELECT COUNT(*) AS total FROM chz_withdrawals WHERE user_id = ? AND status = 'pending'`)
        .get(userId)?.total ?? 0);
}
function markWithdrawalPaid(id, { txHash, decidedBy }) {
    const withdrawal = getWithdrawal(id);
    if (!withdrawal)
        return { ok: false, withdrawal: null };
    const tx = db().transaction(() => {
        const claimed = db()
            .prepare(`UPDATE chz_withdrawals SET status = 'paid', tx_hash = ?, decided_by = ?,
          decided_at = datetime('now') WHERE id = ? AND status = 'pending'`)
            .run(txHash ? String(txHash).toLowerCase() : null, decidedBy ?? null, id);
        if (claimed.changes === 0)
            return { ok: false, withdrawal: getWithdrawal(id) };
        db()
            .prepare(`UPDATE chz_balances SET total_withdrawn_wei = ?, updated_at = datetime('now')
          WHERE user_id = ?`)
            .run(toWeiString(toBigInt(getBalanceRow(withdrawal.user_id).total_withdrawn_wei) + toBigInt(withdrawal.amount_wei)), withdrawal.user_id);
        return { ok: true, withdrawal: getWithdrawal(id) };
    });
    return tx();
}
/** Recusa o saque e devolve o valor na mesma transação (evita devolver duas vezes). */
function rejectWithdrawalWithRefund(id, { note, decidedBy }) {
    const withdrawal = getWithdrawal(id);
    if (!withdrawal)
        return { ok: false, withdrawal: null };
    const tx = db().transaction(() => {
        const claimed = db()
            .prepare(`UPDATE chz_withdrawals SET status = 'rejected', note = ?, decided_by = ?,
          decided_at = datetime('now') WHERE id = ? AND status = 'pending'`)
            .run(note ?? null, decidedBy ?? null, id);
        if (claimed.changes === 0)
            return { ok: false, withdrawal: getWithdrawal(id) };
        credit(withdrawal.user_id, withdrawal.amount_wei, 'saque_reembolso', `withdraw:${id}`, withdrawal.username);
        return { ok: true, withdrawal: getWithdrawal(id) };
    });
    return tx();
}
function getScanCursor() {
    const row = db().prepare('SELECT last_block FROM chz_scan_state WHERE id = 1').get();
    return row?.last_block != null ? BigInt(row.last_block) : null;
}
function setScanCursor(blockNumber) {
    db()
        .prepare(`INSERT INTO chz_scan_state (id, last_block, last_run_at, last_error)
       VALUES (1, ?, datetime('now'), NULL)
       ON CONFLICT(id) DO UPDATE SET last_block = excluded.last_block,
         last_run_at = excluded.last_run_at, last_error = NULL`)
        .run(Number(blockNumber));
}
function setScanError(message) {
    db()
        .prepare(`INSERT INTO chz_scan_state (id, last_run_at, last_error) VALUES (1, datetime('now'), ?)
       ON CONFLICT(id) DO UPDATE SET last_run_at = excluded.last_run_at, last_error = excluded.last_error`)
        .run(message ? String(message).slice(0, 500) : null);
}
function getScanState() {
    return db().prepare('SELECT * FROM chz_scan_state WHERE id = 1').get() ?? null;
}
module.exports = {
    getConfig,
    updateConfig,
    depositAddress,
    getBalanceRow,
    getBalance,
    credit,
    debit,
    listLedger,
    listTopBalances,
    sumBalances,
    findUsersByAddress,
    listUserAddresses,
    insertDeposit,
    getDepositByHash,
    markDepositCredited,
    creditDepositOnce,
    setDepositStatus,
    listDeposits,
    listUserDeposits,
    holdForWithdrawal,
    getWithdrawal,
    listWithdrawals,
    listUserWithdrawals,
    countPendingWithdrawals,
    markWithdrawalPaid,
    rejectWithdrawalWithRefund,
    getScanCursor,
    setScanCursor,
    setScanError,
    getScanState,
};
