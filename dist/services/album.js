"use strict";
/**
 * Álbum de figurinhas: 3 figurinhas por time do campeonato (escudo, torcida, lenda) e 5 especiais do Palpito.
 * Pacotes vêm de rodadas jogadas, missões completas, conquistas novas ou da compra com pontos.
 * Repetidas servem para trocar com outros membros. Completar um time e o álbum dá pontos.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const node_crypto_1 = require("node:crypto");
const config_1 = require("../config");
const C = require("./comunidade");
const V = require("./visuais");
const configService_1 = require("./configService");
const store_1 = require("../modules/points/store");

const num = (v) => Number(v ?? 0) || 0;
const POR_PACOTE = 3;
const PREMIO_TIME = 25;
const PREMIO_ALBUM = 500;
const COMPRAS_POR_DIA = 5;
let pronto = false;
function db() {
    const d = V.db();
    if (!pronto) {
        d.exec(`
      CREATE TABLE IF NOT EXISTS album_cartas (user_id TEXT NOT NULL, carta TEXT NOT NULL, qtd INTEGER NOT NULL DEFAULT 0,
        primeira_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, carta));
      CREATE TABLE IF NOT EXISTS album_pacotes (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, origem TEXT NOT NULL,
        aberto INTEGER NOT NULL DEFAULT 0, criado_em TEXT NOT NULL DEFAULT (datetime('now')), aberto_em TEXT, cartas TEXT,
        UNIQUE (user_id, origem));
      CREATE TABLE IF NOT EXISTS album_premios (user_id TEXT NOT NULL, chave TEXT NOT NULL, pontos INTEGER NOT NULL,
        pago_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, chave));
      CREATE TABLE IF NOT EXISTS album_trocas (id INTEGER PRIMARY KEY AUTOINCREMENT, de_id TEXT NOT NULL, para_id TEXT NOT NULL,
        carta_de TEXT NOT NULL, carta_para TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendente',
        criado_em TEXT NOT NULL DEFAULT (datetime('now')), decidido_em TEXT);
      CREATE INDEX IF NOT EXISTS idx_album_pacotes_user ON album_pacotes (user_id, aberto);
    `);
        if (!V.opcao('album_inicio'))
            V.opcao('album_inicio', new Date().toISOString().replace('T', ' ').slice(0, 19));
        pronto = true;
    }
    return d;
}
exports.db = db;

/* ---------------------------------------------------------------- figurinhas */
const VARIANTES = [
    { id: 'escudo', nome: 'Escudo', raridade: 'comum' },
    { id: 'torcida', nome: 'Torcida', raridade: 'rara' },
    { id: 'lenda', nome: 'Lenda', raridade: 'lendaria' },
];
const ESPECIAIS = [
    { id: 'esp:pimentinha', nome: 'Pimentinha', emoji: '🌶️', raridade: 'rara' },
    { id: 'esp:coringa', nome: 'Coringa', emoji: '🃏', raridade: 'rara' },
    { id: 'esp:zebra', nome: 'Zebra', emoji: '🦓', raridade: 'lendaria' },
    { id: 'esp:relampago', nome: 'Relâmpago', emoji: '⚡', raridade: 'rara' },
    { id: 'esp:vidente', nome: 'Vidente', emoji: '🔮', raridade: 'lendaria' },
];
const PESOS = { comum: 72, rara: 23, lendaria: 5 };
const EMOJI_RARIDADE = { comum: '⚪', rara: '🔵', lendaria: '🟡' };
let cacheTimes = { exp: 0, v: [] };
/** Times do campeonato configurado, com escudo. */
function timesDoAlbum() {
    if (cacheTimes.exp > Date.now())
        return cacheTimes.v;
    const cfg = configService_1.configService.getOrCreate(config_1.env.discordGuildId);
    const linhas = C.db().prepare(`SELECT pr.time_mandante AS t, pr.escudo_mandante AS e FROM partidas_rodada pr JOIN rodadas r ON r.id = pr.rodada_id WHERE r.campeonato_id = ?
      UNION ALL SELECT pr.time_visitante, pr.escudo_visitante FROM partidas_rodada pr JOIN rodadas r ON r.id = pr.rodada_id WHERE r.campeonato_id = ?`).all(cfg.campeonato_id, cfg.campeonato_id);
    const m = new Map();
    for (const l of linhas) {
        if (!l.t || l.t === 'A definir')
            continue;
        if (!m.has(l.t) || (!m.get(l.t) && l.e))
            m.set(l.t, l.e ?? null);
    }
    const v = [...m].map(([nome, escudo]) => ({ nome, escudo })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    cacheTimes = { exp: Date.now() + 10 * 60_000, v };
    return v;
}
function todasCartas() {
    const lista = [];
    for (const t of timesDoAlbum())
        for (const v of VARIANTES)
            lista.push({ id: `${v.id}:${t.nome}`, nome: `${t.nome} · ${v.nome}`, time: t.nome, variante: v.id, raridade: v.raridade, escudo: t.escudo });
    for (const e of ESPECIAIS)
        lista.push({ ...e, time: null, variante: 'especial' });
    return lista;
}
function carta(id) {
    return todasCartas().find((c) => c.id === id) ?? null;
}
function sortear() {
    const cartas = todasCartas();
    const total = Object.values(PESOS).reduce((s, x) => s + x, 0);
    let r = (0, node_crypto_1.randomInt)(total);
    let rar = 'comum';
    for (const [k, w] of Object.entries(PESOS)) {
        if (r < w) {
            rar = k;
            break;
        }
        r -= w;
    }
    const pool = cartas.filter((c) => c.raridade === rar);
    return pool[(0, node_crypto_1.randomInt)(pool.length)];
}
Object.assign(exports, { VARIANTES, ESPECIAIS, EMOJI_RARIDADE, timesDoAlbum, todasCartas, carta });

/* ---------------------------------------------------------------- pacotes */
function darPacote(userId, origem) {
    return db().prepare(`INSERT OR IGNORE INTO album_pacotes (user_id, origem) VALUES (?, ?)`).run(userId, origem).changes > 0;
}
function pacotesFechados(userId) {
    return num(db().prepare(`SELECT COUNT(*) AS n FROM album_pacotes WHERE user_id = ? AND aberto = 0`).get(userId)?.n);
}
/** Primeira visita: um pacote de boas-vindas. */
function boasVindas(userId) {
    return darPacote(userId, 'boas-vindas');
}
/**
 * Distribui pacotes ganhos desde que o álbum foi lançado: rodada com 5+ palpites, missões da semana
 * completas e cada conquista nova. Idempotente (um pacote por origem). Devolve quantos foram dados por pessoa.
 */
function distribuirPacotes() {
    const d = db();
    const inicio = V.opcao('album_inicio');
    const dados = new Map();
    const dar = (u, o) => {
        if (darPacote(u, o))
            dados.set(u, (dados.get(u) ?? 0) + 1);
    };
    // Rodadas finalizadas depois do lançamento (a última antes dele também conta, como boas-vindas).
    if (!V.opcao('album_desde_rodada')) {
        const ult = num(d.prepare(`SELECT MAX(id) AS m FROM rodadas WHERE guild_id = ? AND status = 'finalizada'`).get(config_1.env.discordGuildId)?.m);
        V.opcao('album_desde_rodada', String(Math.max(0, ult - 1)));
    }
    const linhas = d.prepare(`SELECT p.rodada_id AS r, p.discord_user_id AS u FROM palpites p JOIN rodadas r ON r.id = p.rodada_id
      WHERE r.guild_id = ? AND r.status = 'finalizada' AND r.id > ?
      GROUP BY 1, 2 HAVING COUNT(*) >= 5`).all(config_1.env.discordGuildId, V.opcaoNum('album_desde_rodada'));
    d.transaction(() => {
        for (const l of linhas)
            dar(l.u, `rodada:${l.r}`);
        try {
            for (const l of d.prepare(`SELECT user_id AS u, semana FROM missoes_resgates WHERE missao = 'todas' AND pago_em >= ?`).all(inicio))
                dar(l.u, `missoes:${l.semana}`);
        }
        catch { /* sem missões */ }
        for (const l of d.prepare(`SELECT user_id AS u, conquista FROM conquistas_membro WHERE obtida_em >= ?`).all(inicio))
            dar(l.u, `conquista:${l.conquista}`);
    })();
    return dados;
}
function comprarPacote(userId) {
    const d = db();
    const preco = V.opcaoNum('album_preco');
    if (preco <= 0)
        throw new Error('A venda de pacotes está desligada.');
    const hoje = num(d.prepare(`SELECT COUNT(*) AS n FROM album_pacotes WHERE user_id = ? AND origem LIKE 'compra:%' AND criado_em >= datetime('now','-1 day')`).get(userId)?.n);
    if (hoje >= COMPRAS_POR_DIA)
        throw new Error(`Limite de ${COMPRAS_POR_DIA} pacotes comprados por dia. Volte amanhã.`);
    return d.transaction(() => {
        const saldo = (0, store_1.getSaldo)(userId);
        if (saldo < preco)
            throw new Error(`Um pacote custa ${preco} pts e você tem ${saldo}.`);
        const origem = `compra:${Date.now().toString(36)}${(0, node_crypto_1.randomInt)(1e6).toString(36)}`;
        (0, store_1.debitSaldo)(userId, preco, 'album_pacote', origem);
        darPacote(userId, origem);
        return preco;
    })();
}
/** Abre o pacote mais antigo: 3 figurinhas. Devolve as cartas (com "nova") e prêmios conquistados. */
function abrirPacote(userId) {
    const d = db();
    if (!todasCartas().some((c) => c.time))
        throw new Error('O álbum ainda não tem times: espere a primeira rodada do campeonato.');
    const res = d.transaction(() => {
        const p = d.prepare(`SELECT * FROM album_pacotes WHERE user_id = ? AND aberto = 0 ORDER BY id LIMIT 1`).get(userId);
        if (!p)
            throw new Error('Você não tem pacotes fechados.');
        const tinha = new Set(d.prepare(`SELECT carta FROM album_cartas WHERE user_id = ? AND qtd > 0`).all(userId).map((r) => r.carta));
        const saiu = [];
        for (let i = 0; i < POR_PACOTE; i++) {
            const c = sortear();
            const nova = !tinha.has(c.id);
            tinha.add(c.id);
            saiu.push({ ...c, nova });
            d.prepare(`INSERT INTO album_cartas (user_id, carta, qtd) VALUES (?, ?, 1) ON CONFLICT(user_id, carta) DO UPDATE SET qtd = qtd + 1`).run(userId, c.id);
        }
        d.prepare(`UPDATE album_pacotes SET aberto = 1, aberto_em = datetime('now'), cartas = ? WHERE id = ?`).run(JSON.stringify(saiu.map((c) => c.id)), p.id);
        return { cartas: saiu, origem: p.origem };
    })();
    return { ...res, premios: pagarPremios(userId), restantes: pacotesFechados(userId) };
}
/** Paga +25 por time completo e +500 pelo álbum completo (uma vez cada). */
function pagarPremios(userId) {
    const d = db();
    const tenho = new Set(d.prepare(`SELECT carta FROM album_cartas WHERE user_id = ? AND qtd > 0`).all(userId).map((r) => r.carta));
    const ganhos = [];
    const pagar = (chave, pontos, rotulo) => {
        d.transaction(() => {
            if (d.prepare(`INSERT OR IGNORE INTO album_premios (user_id, chave, pontos) VALUES (?, ?, ?)`).run(userId, chave, pontos).changes) {
                (0, store_1.addSaldo)(userId, pontos, 'album_premio', chave);
                ganhos.push({ rotulo, pontos });
            }
        })();
    };
    for (const t of timesDoAlbum()) {
        if (VARIANTES.every((v) => tenho.has(`${v.id}:${t.nome}`)))
            pagar(`time:${t.nome}`, PREMIO_TIME, `Time completo: ${t.nome}`);
    }
    const todas = todasCartas();
    if (todas.length && todas.every((c) => tenho.has(c.id)))
        pagar(`album:${V.opcao('album_inicio').slice(0, 4)}`, PREMIO_ALBUM, 'Álbum completo');
    return ganhos;
}
/** Situação do álbum de uma pessoa. */
function albumDe(userId) {
    const d = db();
    const qtd = new Map(d.prepare(`SELECT carta, qtd FROM album_cartas WHERE user_id = ? AND qtd > 0`).all(userId).map((r) => [r.carta, num(r.qtd)]));
    const todas = todasCartas();
    const times = timesDoAlbum().map((t) => {
        const cartas = VARIANTES.map((v) => ({ id: `${v.id}:${t.nome}`, variante: v.nome, raridade: v.raridade, qtd: qtd.get(`${v.id}:${t.nome}`) ?? 0 }));
        return { time: t.nome, escudo: t.escudo, cartas, completo: cartas.every((c) => c.qtd > 0) };
    });
    const especiais = ESPECIAIS.map((e) => ({ ...e, qtd: qtd.get(e.id) ?? 0 }));
    const repetidas = todas.filter((c) => (qtd.get(c.id) ?? 0) > 1).map((c) => ({ ...c, sobra: qtd.get(c.id) - 1 }));
    const faltam = todas.filter((c) => !qtd.get(c.id));
    return {
        total: todas.length,
        tenho: todas.filter((c) => qtd.get(c.id)).length,
        times,
        especiais,
        repetidas,
        faltam,
        pacotes: pacotesFechados(userId),
        timesCompletos: times.filter((t) => t.completo).length,
        precoPacote: V.opcaoNum('album_preco'),
    };
}
Object.assign(exports, { darPacote, boasVindas, distribuirPacotes, comprarPacote, abrirPacote, pagarPremios, albumDe, pacotesFechados });

/* ---------------------------------------------------------------- trocas */
function qtdDe(userId, cartaId) {
    return num(db().prepare(`SELECT qtd FROM album_cartas WHERE user_id = ? AND carta = ?`).get(userId, cartaId)?.qtd);
}
/** Propõe trocar uma repetida sua por uma figurinha da outra pessoa. */
function proporTroca(de, para, cartaDe, cartaPara) {
    if (de === para)
        throw new Error('Escolha outra pessoa para trocar.');
    if (!carta(cartaDe) || !carta(cartaPara))
        throw new Error('Figurinha inválida.');
    if (cartaDe === cartaPara)
        throw new Error('As duas figurinhas são iguais.');
    if (qtdDe(de, cartaDe) < 2)
        throw new Error('Você só troca figurinhas repetidas (precisa ter pelo menos 2).');
    if (qtdDe(para, cartaPara) < 1)
        throw new Error('A outra pessoa não tem essa figurinha.');
    const d = db();
    const abertas = num(d.prepare(`SELECT COUNT(*) AS n FROM album_trocas WHERE de_id = ? AND status = 'pendente'`).get(de)?.n);
    if (abertas >= 5)
        throw new Error('Você já tem 5 propostas esperando resposta.');
    const r = d.prepare(`INSERT INTO album_trocas (de_id, para_id, carta_de, carta_para) VALUES (?, ?, ?, ?)`).run(de, para, cartaDe, cartaPara);
    return getTroca(r.lastInsertRowid);
}
function getTroca(id) {
    return db().prepare(`SELECT * FROM album_trocas WHERE id = ?`).get(id) ?? null;
}
/** Aceita ou recusa (só quem recebeu). Confere de novo as figurinhas na hora. */
function responderTroca(id, userId, aceitar) {
    const d = db();
    return d.transaction(() => {
        const t = getTroca(id);
        if (!t || t.status !== 'pendente')
            throw new Error('Essa troca não está mais disponível.');
        if (t.para_id !== userId && !(t.de_id === userId && !aceitar))
            throw new Error('Essa proposta não é para você.');
        if (Date.now() - Date.parse(`${t.criado_em.replace(' ', 'T')}Z`) > 24 * 3600_000) {
            d.prepare(`UPDATE album_trocas SET status = 'expirada', decidido_em = datetime('now') WHERE id = ?`).run(id);
            throw new Error('A proposta expirou (vale 24 horas).');
        }
        if (!aceitar) {
            d.prepare(`UPDATE album_trocas SET status = ?, decidido_em = datetime('now') WHERE id = ?`).run(t.de_id === userId ? 'cancelada' : 'recusada', id);
            return { ...t, status: 'recusada' };
        }
        if (qtdDe(t.de_id, t.carta_de) < 1 || qtdDe(t.para_id, t.carta_para) < 1)
            throw new Error('Alguém não tem mais a figurinha da troca.');
        const mover = (u, c, delta) => d.prepare(`INSERT INTO album_cartas (user_id, carta, qtd) VALUES (?, ?, ?) ON CONFLICT(user_id, carta) DO UPDATE SET qtd = qtd + ?`).run(u, c, Math.max(0, delta), delta);
        mover(t.de_id, t.carta_de, -1);
        mover(t.para_id, t.carta_de, 1);
        mover(t.para_id, t.carta_para, -1);
        mover(t.de_id, t.carta_para, 1);
        d.prepare(`UPDATE album_trocas SET status = 'aceita', decidido_em = datetime('now') WHERE id = ?`).run(id);
        return { ...t, status: 'aceita' };
    })();
}
Object.assign(exports, { proporTroca, getTroca, responderTroca, qtdDe });
