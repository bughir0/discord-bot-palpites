"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.addRegisteredWallet = addRegisteredWallet;
exports.getUserWallets = getUserWallets;
exports.listAllWallets = listAllWallets;
const database_1 = require("../../db/database");
function addRegisteredWallet(userId, username, address, source = 'manual') {
    const normalized = address.trim().toLowerCase();
    if (!/^0x[a-f0-9]{40}$/.test(normalized)) {
        return { ok: false, message: 'Endereço inválido. Use formato 0x...' };
    }
    const dup = (0, database_1.getDb)()
        .prepare('SELECT 1 FROM registered_wallets WHERE discord_user_id = ? AND wallet_address = ?')
        .get(userId, normalized);
    if (dup)
        return { ok: false, message: 'Esta wallet já está registrada!' };
    (0, database_1.getDb)()
        .prepare(`INSERT INTO registered_wallets (discord_user_id, discord_username, wallet_address, source, created_at)
       VALUES (?, ?, ?, ?, datetime('now'))`)
        .run(userId, username, normalized, source);
    return { ok: true, message: 'Wallet registrada com sucesso!' };
}
function getUserWallets(userId) {
    const rows = (0, database_1.getDb)()
        .prepare('SELECT wallet_address FROM registered_wallets WHERE discord_user_id = ? ORDER BY id')
        .all(userId);
    return rows.map((r) => r.wallet_address);
}
function listAllWallets() {
    const rows = (0, database_1.getDb)()
        .prepare('SELECT discord_user_id, discord_username, wallet_address, verified_at FROM registered_wallets ORDER BY discord_user_id')
        .all();
    const map = new Map();
    for (const r of rows) {
        const cur = map.get(r.discord_user_id) ?? { username: r.discord_username, wallets: [], verificadas: 0 };
        cur.wallets.push(r.wallet_address);
        if (r.verified_at)
            cur.verificadas++;
        map.set(r.discord_user_id, cur);
    }
    return [...map.entries()].map(([user_id, v]) => ({
        user_id,
        username: v.username,
        wallets: v.wallets,
        verificadas: v.verificadas,
    }));
}
