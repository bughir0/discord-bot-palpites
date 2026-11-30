"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSaldo = getSaldo;
exports.setSaldo = setSaldo;
exports.addSaldo = addSaldo;
exports.debitSaldo = debitSaldo;
exports.transferSaldo = transferSaldo;
exports.listSaldos = listSaldos;
exports.resetAllSaldos = resetAllSaldos;
exports.listShopItems = listShopItems;
exports.getShopItem = getShopItem;
exports.addShopItem = addShopItem;
exports.setShopSettings = setShopSettings;
exports.purchaseShopItem = purchaseShopItem;
exports.updateShopItem = updateShopItem;
exports.removeShopItem = removeShopItem;
exports.setShopStock = setShopStock;
exports.addShopStock = addShopStock;
exports.refundPurchase = refundPurchase;
exports.markPurchaseDelivered = markPurchaseDelivered;
exports.listPendingPurchases = listPendingPurchases;
exports.getPurchaseByCode = getPurchaseByCode;
exports.getRanking = getRanking;
const database_1 = require("../../db/database");
function db() {
    return (0, database_1.getDb)();
}
function getSaldo(userId) {
    const row = db()
        .prepare('SELECT saldo FROM community_users WHERE user_id = ?')
        .get(userId);
    return row?.saldo ?? 0;
}
function setSaldo(userId, saldo) {
    db()
        .prepare(`INSERT INTO community_users (user_id, saldo, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET saldo = excluded.saldo, updated_at = datetime('now')`)
        .run(userId, saldo);
}
function addSaldo(userId, delta, source = 'manual', reference) {
    // Liga pública: pontos criados pela equipe de um servidor que não é parceiro não valem.
    if (delta > 0 && !require("../../services/liga").creditoPermitido(source))
        return getSaldo(userId);
    db().prepare('INSERT OR IGNORE INTO community_users (user_id, saldo) VALUES (?, 0)').run(userId);
    db()
        .prepare(`UPDATE community_users SET saldo = saldo + ?, updated_at = datetime('now') WHERE user_id = ?`)
        .run(delta, userId);
    db()
        .prepare('INSERT INTO points_ledger (user_id, delta, source, reference) VALUES (?, ?, ?, ?)')
        .run(userId, delta, source, reference ?? null);
    return getSaldo(userId);
}
function debitSaldo(userId, amount, source = 'debit', reference) {
    if (amount <= 0)
        throw Object.assign(new Error('Valor inválido'), { code: 'INVALID_AMOUNT' });
    const tx = db().transaction(() => {
        db().prepare('INSERT OR IGNORE INTO community_users (user_id, saldo) VALUES (?, 0)').run(userId);
        const saldo = getSaldo(userId);
        if (saldo < amount) {
            throw Object.assign(new Error('Saldo insuficiente'), { code: 'INSUFFICIENT_FUNDS', saldoAtual: saldo });
        }
        db()
            .prepare(`UPDATE community_users SET saldo = saldo - ?, updated_at = datetime('now') WHERE user_id = ?`)
            .run(amount, userId);
        db()
            .prepare('INSERT INTO points_ledger (user_id, delta, source, reference) VALUES (?, ?, ?, ?)')
            .run(userId, -amount, source, reference ?? null);
        return getSaldo(userId);
    });
    return tx();
}
function listSaldos() {
    return db()
        .prepare('SELECT user_id, saldo FROM community_users ORDER BY saldo DESC')
        .all();
}
function resetAllSaldos(source = 'season_reset', reference) {
    const tx = db().transaction(() => {
        const rows = db()
            .prepare('SELECT user_id, saldo FROM community_users WHERE saldo != 0')
            .all();
        const insertLedger = db().prepare('INSERT INTO points_ledger (user_id, delta, source, reference) VALUES (?, ?, ?, ?)');
        for (const row of rows) {
            insertLedger.run(row.user_id, -row.saldo, source, reference ?? null);
        }
        db().prepare(`UPDATE community_users SET saldo = 0, updated_at = datetime('now')`).run();
        return rows;
    });
    return tx();
}
function transferSaldo(fromId, toId, amount) {
    // Uma transação só, com extrato dos dois lados.
    return db().transaction(() => {
        debitSaldo(fromId, amount, 'transferencia_envio', toId);
        addSaldo(toId, amount, 'transferencia', fromId);
    })();
}
function listShopItems(guildId) {
    return db()
        .prepare('SELECT * FROM shop_items WHERE guild_id = ? ORDER BY id DESC')
        .all(guildId);
}
function getShopItem(guildId, itemId) {
    return db()
        .prepare('SELECT * FROM shop_items WHERE guild_id = ? AND id = ?')
        .get(guildId, itemId);
}
function addShopItem(guildId, input) {
    const r = db()
        .prepare(`INSERT INTO shop_items (guild_id, name, description, price, stock, image_url, delivery_type, delivery_role_id, delivery_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(guildId, input.name, input.description ?? null, input.price, input.stock, input.imageUrl ?? null, input.deliveryType ?? 'none', input.deliveryRoleId ?? null, input.deliveryText ?? null);
    return Number(r.lastInsertRowid);
}
function setShopSettings(guildId, channelId, messageId, meta = {}) {
    db()
        .prepare(`INSERT INTO shop_settings (guild_id, channel_id, message_id, title, description, image_url, color, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(guild_id) DO UPDATE SET
         channel_id = excluded.channel_id,
         message_id = excluded.message_id,
         title = excluded.title,
         description = excluded.description,
         image_url = excluded.image_url,
         color = excluded.color,
         updated_at = datetime('now')`)
        .run(guildId, channelId, messageId, meta.title ?? null, meta.description ?? null, meta.imageUrl ?? null, meta.color ?? null);
}
function purchaseShopItem(guildId, userId, itemId, quantity) {
    const database = db();
    const tx = database.transaction(() => {
        const item = getShopItem(guildId, itemId);
        if (!item)
            throw Object.assign(new Error('Item não encontrado'), { code: 'ITEM_NOT_FOUND' });
        const totalPrice = item.price * quantity;
        if (item.stock !== -1 && item.stock < quantity) {
            throw Object.assign(new Error('Sem estoque'), { code: 'OUT_OF_STOCK' });
        }
        const saldo = getSaldo(userId);
        if (saldo < totalPrice) {
            throw Object.assign(new Error('Saldo insuficiente'), { code: 'INSUFFICIENT_FUNDS', totalPrice, saldoAtual: saldo });
        }
        if (item.stock !== -1) {
            database
                .prepare('UPDATE shop_items SET stock = stock - ?, updated_at = datetime(\'now\') WHERE id = ? AND guild_id = ?')
                .run(quantity, itemId, guildId);
        }
        const ins = database
            .prepare('INSERT INTO shop_purchases (guild_id, user_id, item_id, quantity, total_price, status) VALUES (?, ?, ?, ?, ?, ?)')
            .run(guildId, userId, itemId, quantity, totalPrice, 'pending');
        const purchaseId = Number(ins.lastInsertRowid);
        const purchaseCode = `PC-${purchaseId.toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        database.prepare('UPDATE shop_purchases SET purchase_code = ? WHERE id = ?').run(purchaseCode, purchaseId);
        // Débito com registro no extrato (antes o saldo era sobrescrito sem histórico).
        debitSaldo(userId, totalPrice, 'loja_compra', purchaseCode);
        const remainingStock = item.stock === -1
            ? -1
            : (getShopItem(guildId, itemId)?.stock ?? 0);
        return { purchaseId, purchaseCode, item, totalPrice, newSaldo: getSaldo(userId), remainingStock };
    });
    return tx();
}
function updateShopItem(guildId, itemId, patch) {
    const map = {
        name: 'name',
        description: 'description',
        price: 'price',
        stock: 'stock',
        imageUrl: 'image_url',
        deliveryType: 'delivery_type',
        deliveryRoleId: 'delivery_role_id',
        deliveryText: 'delivery_text',
    };
    const sets = [];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
        const key = k;
        if (patch[key] === undefined)
            continue;
        sets.push(`${col} = ?`);
        params.push(patch[key]);
    }
    if (sets.length === 0)
        return { changes: 0 };
    params.push(guildId, itemId);
    const r = db()
        .prepare(`UPDATE shop_items SET ${sets.join(', ')}, updated_at = datetime('now') WHERE guild_id = ? AND id = ?`)
        .run(...params);
    return { changes: r.changes };
}
function removeShopItem(guildId, itemId) {
    const r = db().prepare('DELETE FROM shop_items WHERE guild_id = ? AND id = ?').run(guildId, itemId);
    return { changes: r.changes };
}
function setShopStock(guildId, itemId, stock) {
    const r = db()
        .prepare('UPDATE shop_items SET stock = ?, updated_at = datetime(\'now\') WHERE guild_id = ? AND id = ?')
        .run(stock, guildId, itemId);
    return { changes: r.changes };
}
function addShopStock(guildId, itemId, delta) {
    // Nunca abaixo de zero: -1 significa "estoque infinito".
    const r = db()
        .prepare('UPDATE shop_items SET stock = MAX(0, stock + ?), updated_at = datetime(\'now\') WHERE guild_id = ? AND id = ? AND stock != -1')
        .run(delta, guildId, itemId);
    return { changes: r.changes };
}
/** Devolve os pontos de uma compra que não pôde ser entregue e marca como cancelada. */
function refundPurchase(guildId, purchaseId, motivo) {
    return db().transaction(() => {
        const compra = db().prepare('SELECT * FROM shop_purchases WHERE id = ? AND guild_id = ?').get(purchaseId, guildId);
        if (!compra || compra.status !== 'pending')
            return null;
        db().prepare(`UPDATE shop_purchases SET status = 'refunded', delivery_note = ? WHERE id = ?`).run(motivo ?? 'Reembolsada', purchaseId);
        addSaldo(compra.user_id, compra.total_price, 'loja_reembolso', compra.purchase_code ?? String(purchaseId));
        db().prepare(`UPDATE shop_items SET stock = stock + ? WHERE id = ? AND guild_id = ? AND stock != -1`).run(compra.quantity, compra.item_id, guildId);
        return compra;
    })();
}
function markPurchaseDelivered(guildId, purchaseCode, staffId, note = null) {
    const r = db()
        .prepare(`UPDATE shop_purchases SET status = 'delivered', staff_id = ?, delivered_at = datetime('now'), delivery_note = ?
       WHERE guild_id = ? AND purchase_code = ? AND status = 'pending'`)
        .run(staffId, note, guildId, purchaseCode);
    return { changes: r.changes };
}
function listPendingPurchases(guildId, limit = 20) {
    return db()
        .prepare(`SELECT p.*, i.name AS item_name FROM shop_purchases p
       LEFT JOIN shop_items i ON i.id = p.item_id
       WHERE p.guild_id = ? AND p.status = 'pending' ORDER BY p.id DESC LIMIT ?`)
        .all(guildId, limit);
}
function getPurchaseByCode(guildId, purchaseCode) {
    return db()
        .prepare(`SELECT p.*, i.name AS item_name FROM shop_purchases p
       LEFT JOIN shop_items i ON i.id = p.item_id
       WHERE p.guild_id = ? AND p.purchase_code = ?`)
        .get(guildId, purchaseCode);
}
function getRanking(limit = 10) {
    return db()
        .prepare('SELECT user_id, saldo FROM community_users WHERE saldo > 0 ORDER BY saldo DESC LIMIT ?')
        .all(limit);
}
