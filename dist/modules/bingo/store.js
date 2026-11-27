"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TZ = void 0;
exports.defaultDrawAtIso = defaultDrawAtIso;
exports.weeklyDrawAtIso = weeklyDrawAtIso;
exports.monthlyDrawAtIso = monthlyDrawAtIso;
exports.titleFromPeriod = titleFromPeriod;
exports.periodLabel = periodLabel;
exports.monthTitleFromIso = monthTitleFromIso;
exports.createBingo = createBingo;
exports.setBingoMessage = setBingoMessage;
exports.getBingoById = getBingoById;
exports.getOpenBingoInChannel = getOpenBingoInChannel;
exports.getOpenBingoInGuild = getOpenBingoInGuild;
exports.listTickets = listTickets;
exports.listTicketNumbers = listTicketNumbers;
exports.listUserTickets = listUserTickets;
exports.countSoldTickets = countSoldTickets;
exports.listBuyers = listBuyers;
exports.sampleAvailableNumbers = sampleAvailableNumbers;
exports.buyTickets = buyTickets;
exports.buyRandomTickets = buyRandomTickets;
exports.drawBingo = drawBingo;
exports.cancelBingo = cancelBingo;
exports.listDueBingos = listDueBingos;
const crypto_1 = require("node:crypto");
const database_1 = require("../../db/database");
const store_1 = require("../points/store");
const TZ = 'America/Sao_Paulo';
exports.TZ = TZ;
const MESES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function db() {
    return (0, database_1.getDb)();
}
function zonedParts(date, timeZone = TZ) {
    const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        weekday: 'short',
    });
    const map = {};
    for (const p of fmt.formatToParts(date)) {
        if (p.type !== 'literal')
            map[p.type] = p.value;
    }
    return {
        year: Number(map.year),
        month: Number(map.month),
        day: Number(map.day),
        hour: Number(map.hour),
        minute: Number(map.minute),
        second: Number(map.second),
        weekday: WEEKDAY_INDEX[map.weekday] ?? 0,
    };
}
function zonedLocalToUtc(year, month, day, hour, minute, timeZone = TZ) {
    const asUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
    const guess = new Date(asUtc);
    const parts = zonedParts(guess, timeZone);
    const spAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const adjusted = new Date(asUtc + (asUtc - spAsUtc));
    const parts2 = zonedParts(adjusted, timeZone);
    const spAsUtc2 = Date.UTC(parts2.year, parts2.month - 1, parts2.day, parts2.hour, parts2.minute, parts2.second);
    if (spAsUtc2 === asUtc)
        return adjusted;
    return new Date(adjusted.getTime() + (asUtc - spAsUtc2));
}
function lastDayOfMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
function pad2(n) {
    return String(n).padStart(2, '0');
}
/** Próximo domingo às 20:00 em Brasília (se hoje for domingo após 20h, usa o próximo). */
function weeklyDrawAtIso(from = new Date()) {
    let probe = new Date(from.getTime());
    for (let i = 0; i < 8; i++) {
        const p = zonedParts(probe);
        if (p.weekday === 0) {
            const draw = zonedLocalToUtc(p.year, p.month, p.day, 20, 0);
            if (draw.getTime() > from.getTime())
                return draw.toISOString();
        }
        probe = new Date(probe.getTime() + 24 * 3600_000);
    }
    const fallback = zonedParts(new Date(from.getTime() + 7 * 24 * 3600_000));
    return zonedLocalToUtc(fallback.year, fallback.month, fallback.day, 20, 0).toISOString();
}
/** Último dia do mês, 20:00 em Brasília. Se já passou, usa o mês seguinte. */
function monthlyDrawAtIso(from = new Date()) {
    const p = zonedParts(from);
    let year = p.year;
    let month = p.month;
    let draw = zonedLocalToUtc(year, month, lastDayOfMonth(year, month), 20, 0);
    if (draw.getTime() <= from.getTime()) {
        month += 1;
        if (month > 12) {
            month = 1;
            year += 1;
        }
        draw = zonedLocalToUtc(year, month, lastDayOfMonth(year, month), 20, 0);
    }
    return draw.toISOString();
}
/** @param {'weekly'|'monthly'} period */
function defaultDrawAtIso(period = 'monthly', from = new Date()) {
    return period === 'weekly' ? weeklyDrawAtIso(from) : monthlyDrawAtIso(from);
}
function periodLabel(period) {
    return period === 'weekly' ? 'semanal' : 'mensal';
}
function titleFromPeriod(period, drawIso) {
    const p = zonedParts(new Date(drawIso));
    if (period === 'weekly') {
        return `Bingo Semanal — ${pad2(p.day)}/${pad2(p.month)}/${p.year}`;
    }
    return `Bingo Mensal — ${MESES[p.month - 1]} ${p.year}`;
}
function monthTitleFromIso(iso) {
    return titleFromPeriod('monthly', iso);
}
function createBingo({ guildId, channelId, hostId, ticketPrice, ticketCount, prize, title, description, drawAt, period = 'monthly' }) {
    const normalized = period === 'weekly' ? 'weekly' : 'monthly';
    const draw = drawAt ?? defaultDrawAtIso(normalized);
    const r = db()
        .prepare(`INSERT INTO bingos (guild_id, channel_id, host_id, entry_cost, title, description, status, pot, ticket_count, prize, draw_at, period)
       VALUES (?, ?, ?, ?, ?, ?, 'open', 0, ?, ?, ?, ?)`)
        .run(guildId, channelId, hostId, ticketPrice, title ?? titleFromPeriod(normalized, draw), description ?? null, ticketCount, prize, draw, normalized);
    return getBingoById(Number(r.lastInsertRowid));
}
function setBingoMessage(bingoId, messageId) {
    db().prepare('UPDATE bingos SET message_id = ? WHERE id = ?').run(messageId, bingoId);
}
function getBingoById(id) {
    return db().prepare('SELECT * FROM bingos WHERE id = ?').get(id) ?? null;
}
function getOpenBingoInChannel(guildId, channelId) {
    return db()
        .prepare(`SELECT * FROM bingos WHERE guild_id = ? AND channel_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1`)
        .get(guildId, channelId) ?? null;
}
function getOpenBingoInGuild(guildId) {
    return db()
        .prepare(`SELECT * FROM bingos WHERE guild_id = ? AND status = 'open' ORDER BY id DESC LIMIT 1`)
        .get(guildId) ?? null;
}
function listTickets(bingoId) {
    return db()
        .prepare(`SELECT * FROM bingo_tickets WHERE bingo_id = ? ORDER BY number ASC`)
        .all(bingoId);
}
function listTicketNumbers(bingoId) {
    return listTickets(bingoId).map((t) => t.number);
}
function listUserTickets(bingoId, userId) {
    return db()
        .prepare(`SELECT * FROM bingo_tickets WHERE bingo_id = ? AND user_id = ? ORDER BY number ASC`)
        .all(bingoId, userId);
}
function countSoldTickets(bingoId) {
    const row = db()
        .prepare(`SELECT COUNT(*) AS n FROM bingo_tickets WHERE bingo_id = ?`)
        .get(bingoId);
    return row?.n ?? 0;
}
function listBuyers(bingoId) {
    return db()
        .prepare(`SELECT user_id, username, COUNT(*) AS qty,
              GROUP_CONCAT(number, ',') AS numbers
       FROM bingo_tickets WHERE bingo_id = ? GROUP BY user_id ORDER BY qty DESC, MIN(bought_at) ASC`)
        .all(bingoId);
}
function sampleAvailableNumbers(bingo, limit = 8) {
    const sold = new Set(listTicketNumbers(bingo.id));
    const available = [];
    for (let n = 1; n <= bingo.ticket_count && available.length < limit; n++) {
        if (!sold.has(n))
            available.push(n);
    }
    return available;
}
function assertTicketBingo(bingo) {
    if (!bingo)
        throw Object.assign(new Error('Bingo não encontrado.'), { code: 'NOT_FOUND' });
    if (bingo.status !== 'open')
        throw Object.assign(new Error('Este bingo já foi encerrado.'), { code: 'CLOSED' });
    if (!bingo.ticket_count || bingo.ticket_count < 1)
        throw Object.assign(new Error('Este bingo é do modelo antigo. Cancele e abra um bingo novo.'), { code: 'LEGACY' });
    return bingo;
}
function availablePool(bingo) {
    const sold = new Set(listTicketNumbers(bingo.id));
    const available = [];
    for (let n = 1; n <= bingo.ticket_count; n++) {
        if (!sold.has(n))
            available.push(n);
    }
    return available;
}
function insertPurchases(bingo, userId, username, numbers) {
    const price = bingo.entry_cost * numbers.length;
    (0, store_1.debitSaldo)(userId, price, 'bingo_ficha', `bingo:${bingo.id}`);
    const insert = db().prepare(`INSERT INTO bingo_tickets (bingo_id, number, user_id, username) VALUES (?, ?, ?, ?)`);
    for (const n of numbers) {
        insert.run(bingo.id, n, userId, username ?? null);
    }
    db().prepare(`UPDATE bingos SET pot = pot + ? WHERE id = ?`).run(price, bingo.id);
    return {
        bingo: getBingoById(bingo.id),
        saldo: (0, store_1.getSaldo)(userId),
        numbers,
        price,
        sold: countSoldTickets(bingo.id),
        mine: listUserTickets(bingo.id, userId),
        buyers: listBuyers(bingo.id),
    };
}
function buyTickets(bingoId, userId, username, rawNumbers) {
    const tx = db().transaction(() => {
        const bingo = assertTicketBingo(getBingoById(bingoId));
        const unique = [];
        const seen = new Set();
        for (const n of rawNumbers) {
            const num = Number(n);
            if (!Number.isInteger(num) || num < 1 || num > bingo.ticket_count) {
                throw Object.assign(new Error(`Ficha inválida: **${n}**. Use números de **1** a **${bingo.ticket_count}**.`), { code: 'INVALID_NUMBER' });
            }
            if (seen.has(num))
                continue;
            seen.add(num);
            unique.push(num);
        }
        if (unique.length === 0)
            throw Object.assign(new Error('Informe pelo menos um número de ficha.'), { code: 'EMPTY' });
        if (unique.length > 20)
            throw Object.assign(new Error('No máximo **20 fichas** por compra.'), { code: 'TOO_MANY' });
        const sold = new Set(listTicketNumbers(bingoId));
        const taken = unique.filter((n) => sold.has(n));
        if (taken.length > 0) {
            const hint = sampleAvailableNumbers(bingo, 8);
            const hintText = hint.length ? ` Livres (exemplos): **${hint.join(', ')}**.` : '';
            throw Object.assign(new Error(`A ficha **${taken[0]}** já foi comprada.${hintText}`), { code: 'TAKEN', taken });
        }
        return insertPurchases(bingo, userId, username, unique);
    });
    return tx();
}
function buyRandomTickets(bingoId, userId, username, qty = 1) {
    const tx = db().transaction(() => {
        const bingo = assertTicketBingo(getBingoById(bingoId));
        const count = Math.max(1, Math.min(20, Number(qty) || 1));
        const available = availablePool(bingo);
        if (available.length === 0)
            throw Object.assign(new Error('Todas as fichas já foram vendidas. Espere o sorteio.'), { code: 'SOLD_OUT' });
        if (available.length < count)
            throw Object.assign(new Error(`Só restam **${available.length}** ficha(s).`), { code: 'SOLD_OUT' });
        const picked = [];
        for (let i = 0; i < count; i++) {
            const idx = (0, crypto_1.randomInt)(available.length);
            picked.push(available[idx]);
            available.splice(idx, 1);
        }
        picked.sort((a, b) => a - b);
        return insertPurchases(bingo, userId, username, picked);
    });
    return tx();
}
/** O bot sorteia sozinho 1 ficha comprada — o moderador não escolhe o ganhador. */
function drawBingo(bingoId, endedBy) {
    const tx = db().transaction(() => {
        const bingo = assertTicketBingo(getBingoById(bingoId));
        const tickets = listTickets(bingoId);
        if (tickets.length === 0)
            throw Object.assign(new Error('Ninguém comprou ficha. Cancele o bingo se quiser encerrar.'), { code: 'EMPTY' });
        const winning = tickets[(0, crypto_1.randomInt)(tickets.length)];
        const prize = bingo.prize ?? 0;
        if (prize > 0) {
            (0, store_1.addSaldo)(winning.user_id, prize, 'bingo_premio', `bingo:${bingoId}`);
        }
        db()
            .prepare(`UPDATE bingos SET status = 'finished', winner_id = ?, winning_number = ?, ended_at = datetime('now') WHERE id = ?`)
            .run(winning.user_id, winning.number, bingoId);
        return {
            bingo: getBingoById(bingoId),
            winning,
            prize,
            winnerSaldo: (0, store_1.getSaldo)(winning.user_id),
            tickets,
            buyers: listBuyers(bingoId),
            endedBy,
        };
    });
    return tx();
}
function cancelBingo(bingoId, endedBy) {
    const tx = db().transaction(() => {
        const bingo = getBingoById(bingoId);
        if (!bingo)
            throw Object.assign(new Error('Bingo não encontrado.'), { code: 'NOT_FOUND' });
        if (bingo.status !== 'open')
            throw Object.assign(new Error('Este bingo já foi encerrado.'), { code: 'CLOSED' });
        const tickets = listTickets(bingoId);
        let refundedPeople = 0;
        let refundedTickets = 0;
        if (tickets.length > 0) {
            const byUser = new Map();
            for (const t of tickets) {
                byUser.set(t.user_id, (byUser.get(t.user_id) ?? 0) + 1);
            }
            for (const [userId, qty] of byUser) {
                (0, store_1.addSaldo)(userId, bingo.entry_cost * qty, 'bingo_reembolso', `bingo:${bingoId}`);
                refundedPeople += 1;
                refundedTickets += qty;
            }
        }
        else {
            const participants = db()
                .prepare(`SELECT * FROM bingo_participants WHERE bingo_id = ?`)
                .all(bingoId);
            for (const p of participants) {
                (0, store_1.addSaldo)(p.user_id, bingo.entry_cost, 'bingo_reembolso', `bingo:${bingoId}`);
            }
            refundedPeople = participants.length;
            refundedTickets = participants.length;
        }
        db()
            .prepare(`UPDATE bingos SET status = 'cancelled', pot = 0, ended_at = datetime('now') WHERE id = ?`)
            .run(bingoId);
        return {
            bingo: getBingoById(bingoId),
            refunded: refundedPeople,
            refundedTickets,
            entryCost: bingo.entry_cost,
            endedBy,
        };
    });
    return tx();
}
function listDueBingos(now = new Date()) {
    const open = db()
        .prepare(`SELECT * FROM bingos WHERE status = 'open' AND draw_at IS NOT NULL AND ticket_count > 0`)
        .all();
    const ts = now.getTime();
    return open.filter((b) => {
        const at = new Date(b.draw_at).getTime();
        return Number.isFinite(at) && at <= ts;
    });
}
