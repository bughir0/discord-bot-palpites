"use strict";
/**
 * Loja de visuais (títulos, molduras, selos e cores de nome) e Rei da rodada.
 * Só dados e regras; as telas ficam em modules/temporada.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const C = require("./comunidade");
const store_1 = require("../modules/points/store");

const num = (v) => Number(v ?? 0) || 0;
let pronto = false;
function db() {
    const d = C.db();
    if (!pronto) {
        d.exec(`
      CREATE TABLE IF NOT EXISTS visuais_posse (
        user_id TEXT NOT NULL, item TEXT NOT NULL, preco INTEGER NOT NULL DEFAULT 0,
        obtido_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, item));
      CREATE TABLE IF NOT EXISTS visuais_equipados (
        user_id TEXT PRIMARY KEY, titulo TEXT, moldura TEXT, selo TEXT, cor TEXT);
      CREATE TABLE IF NOT EXISTS visuais_cores (role_id TEXT PRIMARY KEY, nome TEXT NOT NULL, preco INTEGER NOT NULL, guild_id TEXT);
      CREATE TABLE IF NOT EXISTS reis_rodada (
        rodada_id INTEGER NOT NULL, user_id TEXT NOT NULL, pontos INTEGER NOT NULL, numero INTEGER,
        coroado_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (rodada_id, user_id));
      CREATE TABLE IF NOT EXISTS jogos_config (k TEXT PRIMARY KEY, v TEXT);
    `);
        if (!d.prepare(`PRAGMA table_info(visuais_cores)`).all().some((c) => c.name === 'guild_id'))
            d.exec(`ALTER TABLE visuais_cores ADD COLUMN guild_id TEXT`);
        pronto = true;
    }
    return d;
}
exports.db = db;

/* ---------------------------------------------------------------- configuração simples (chave/valor) */
const PADROES = {
    visuais_ativo: '1', rei_cargo_id: '', rei_premio: '50',
    div_tamanho: '20', div_premio_1: '200', div_premio_2: '100', div_premio_3: '50',
    album_preco: '60', alerta_transferencia: '2000', duelo_idade_conta_dias: '14', duelo_max_dupla: '3',
};
function opcao(k, v) {
    if (v === undefined) {
        const r = db().prepare(`SELECT v FROM jogos_config WHERE k = ?`).get(k);
        return r ? r.v : (PADROES[k] ?? null);
    }
    db().prepare(`INSERT INTO jogos_config (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run(k, String(v ?? ''));
    return String(v ?? '');
}
const opcaoNum = (k) => num(opcao(k));
Object.assign(exports, { opcao, opcaoNum, PADROES });

/* ---------------------------------------------------------------- catálogo */
const TITULOS = [
    { id: 'torcedor', nome: 'Torcedor raiz', preco: 150 },
    { id: 'resenha', nome: 'Brabo da resenha', preco: 250 },
    { id: 'pe-quente', nome: 'Pé-quente', preco: 300 },
    { id: 'rei-zebra', nome: 'Rei da zebra', preco: 400 },
    { id: 'professor', nome: 'Professor', preco: 500 },
    { id: 'vidente', nome: 'Vidente', preco: 800 },
    { id: 'lenda', nome: 'Lenda do Palpito', preco: 2000 },
];
const MOLDURAS = [
    { id: 'prata', nome: 'Prata', cor: '#C0CAC3', preco: 300 },
    { id: 'gramado', nome: 'Gramado', cor: '#2ECC71', preco: 300 },
    { id: 'noite', nome: 'Céu de jogo', cor: '#3B82F6', preco: 300 },
    { id: 'fogo', nome: 'Fogo', cor: '#E74C3C', preco: 500 },
    { id: 'ouro', nome: 'Ouro', cor: '#F7B731', preco: 600 },
    { id: 'lenda', nome: 'Lendária', cor: '#A855F7', preco: 1000 },
];
const SELOS = [
    { id: 'raio', nome: 'Raio', emoji: '⚡', preco: 200 },
    { id: 'fogo', nome: 'Fogo', emoji: '🔥', preco: 200 },
    { id: 'trevo', nome: 'Trevo', emoji: '🍀', preco: 250 },
    { id: 'zebra', nome: 'Zebra', emoji: '🦓', preco: 300 },
    { id: 'alvo', nome: 'Na mosca', emoji: '🎯', preco: 400 },
    { id: 'cabra', nome: 'Bode', emoji: '🐐', preco: 1000 },
    { id: 'coroa', nome: 'Coroa', emoji: '👑', preco: 1500 },
];
const TIPOS = { titulo: TITULOS, moldura: MOLDURAS, selo: SELOS };
function cores() {
    return db().prepare(`SELECT * FROM visuais_cores ORDER BY preco, nome`).all().map((c) => ({ id: c.role_id, nome: c.nome, preco: num(c.preco), roleId: c.role_id, guildId: c.guild_id ?? null }));
}
function itensDoTipo(tipo) {
    if (tipo !== 'cor')
        return TIPOS[tipo] ?? [];
    // Cores de nome são cargos de um servidor: mostra só as do servidor da interação.
    const L = require("./liga");
    const g = L.guildDoContexto();
    return cores().filter((c) => !g || (c.guildId ?? L.ligaId()) === g);
}
function acharItem(tipo, id) {
    return itensDoTipo(tipo).find((x) => x.id === id) ?? null;
}
function setCor(roleId, nome, preco, guildId = null) {
    if (preco == null)
        db().prepare(`DELETE FROM visuais_cores WHERE role_id = ?`).run(roleId);
    else
        db().prepare(`INSERT INTO visuais_cores (role_id, nome, preco, guild_id) VALUES (?, ?, ?, ?) ON CONFLICT(role_id) DO UPDATE SET nome = excluded.nome, preco = excluded.preco, guild_id = COALESCE(excluded.guild_id, visuais_cores.guild_id)`).run(roleId, nome, preco, guildId);
}
Object.assign(exports, { TITULOS, MOLDURAS, SELOS, cores, itensDoTipo, acharItem, setCor });

/* ---------------------------------------------------------------- posse e equipados */
function posse(userId) {
    return new Set(db().prepare(`SELECT item FROM visuais_posse WHERE user_id = ?`).all(userId).map((r) => r.item));
}
function equipados(userId) {
    return db().prepare(`SELECT * FROM visuais_equipados WHERE user_id = ?`).get(userId) ?? { user_id: userId, titulo: null, moldura: null, selo: null, cor: null };
}
/** Compra um item (debita a carteira e registra no extrato). */
function comprar(userId, tipo, id) {
    if (opcao('visuais_ativo') !== '1')
        throw new Error('A loja de visuais está fechada no momento.');
    const item = acharItem(tipo, id);
    if (!item)
        throw new Error('Esse item não existe mais.');
    const chave = `${tipo}:${id}`;
    const d = db();
    return d.transaction(() => {
        if (d.prepare(`SELECT 1 FROM visuais_posse WHERE user_id = ? AND item = ?`).get(userId, chave))
            throw new Error('Você já tem esse item. É só equipar.');
        const saldo = (0, store_1.getSaldo)(userId);
        if (saldo < item.preco)
            throw new Error(`Faltam ${(item.preco - saldo).toLocaleString('pt-BR')} pts: você tem ${saldo.toLocaleString('pt-BR')} e o item custa ${item.preco.toLocaleString('pt-BR')}.`);
        (0, store_1.debitSaldo)(userId, item.preco, 'visuais', chave);
        d.prepare(`INSERT INTO visuais_posse (user_id, item, preco) VALUES (?, ?, ?)`).run(userId, chave, item.preco);
        return item;
    })();
}
/** Equipa (ou tira, com id null) um item que a pessoa tem. Devolve o anterior. */
function equipar(userId, tipo, id) {
    if (!['titulo', 'moldura', 'selo', 'cor'].includes(tipo))
        throw new Error('Tipo inválido.');
    if (id) {
        const ganhoGratis = tipo === 'titulo' && id === 'rei-da-rodada';
        if (!ganhoGratis && !posse(userId).has(`${tipo}:${id}`))
            throw new Error('Você ainda não tem esse item.');
        if (ganhoGratis && !ehRei(userId))
            throw new Error('O título "Rei da rodada" é de quem fez mais pontos na última rodada.');
    }
    const atual = equipados(userId);
    db().prepare(`INSERT INTO visuais_equipados (user_id, ${tipo}) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET ${tipo} = excluded.${tipo}`).run(userId, id ?? null);
    return atual[tipo];
}
/** O que aparece no perfil, no site e nos rankings. */
function visuaisDe(userId) {
    const e = equipados(userId);
    const rei = ehRei(userId);
    let titulo = e.titulo === 'rei-da-rodada' ? (rei ? 'Rei da rodada' : null) : (TITULOS.find((t) => t.id === e.titulo)?.nome ?? null);
    const moldura = MOLDURAS.find((m) => m.id === e.moldura) ?? null;
    const selo = SELOS.find((s) => s.id === e.selo)?.emoji ?? null;
    return { titulo, moldura: moldura ? { nome: moldura.nome, cor: moldura.cor } : null, selo, rei, vezesRei: vezesRei(userId) };
}
/** id → emoji do selo (para os rankings). O rei atual ganha 👑 se não tiver selo. */
function selos() {
    const m = new Map();
    for (const r of db().prepare(`SELECT user_id, selo FROM visuais_equipados WHERE selo IS NOT NULL`).all()) {
        const s = SELOS.find((x) => x.id === r.selo);
        if (s)
            m.set(r.user_id, s.emoji);
    }
    for (const id of reisAtuais().map((r) => r.user_id))
        if (!m.has(id))
            m.set(id, '👑');
    return m;
}
Object.assign(exports, { posse, equipados, comprar, equipar, visuaisDe, selos });

/* ---------------------------------------------------------------- Rei da rodada */
function reisAtuais() {
    const d = db();
    const ult = d.prepare(`SELECT MAX(rodada_id) AS r FROM reis_rodada`).get()?.r;
    return ult ? d.prepare(`SELECT * FROM reis_rodada WHERE rodada_id = ?`).all(ult) : [];
}
function ehRei(userId) {
    return reisAtuais().some((r) => r.user_id === userId);
}
function vezesRei(userId) {
    return num(db().prepare(`SELECT COUNT(*) AS n FROM reis_rodada WHERE user_id = ?`).get(userId)?.n);
}
/**
 * Coroa quem fez mais pontos de palpite na última rodada finalizada (empate: todos).
 * Idempotente: cada rodada só é processada uma vez. Devolve { rodada, reis, anteriores } ou null.
 */
function coroarRei() {
    const d = db();
    const g = config_1.env.discordGuildId;
    const r = d.prepare(`SELECT * FROM rodadas WHERE guild_id = ? AND status = 'finalizada' ORDER BY id DESC LIMIT 1`).get(g);
    if (!r)
        return null;
    if (d.prepare(`SELECT 1 FROM reis_rodada WHERE rodada_id >= ?`).get(r.id))
        return null;
    if (opcao('rei_ultima') === String(r.id))
        return null;
    const top = d.prepare(`SELECT discord_user_id AS u, SUM(pontos) AS p FROM palpites WHERE rodada_id = ? GROUP BY 1 HAVING p > 0 ORDER BY p DESC`).all(r.id);
    opcao('rei_ultima', r.id);
    if (!top.length)
        return null;
    const melhor = num(top[0].p);
    const reis = top.filter((x) => num(x.p) === melhor).map((x) => x.u);
    const anteriores = reisAtuais().map((x) => x.user_id);
    const premio = opcaoNum('rei_premio');
    d.transaction(() => {
        for (const u of reis) {
            if (d.prepare(`INSERT OR IGNORE INTO reis_rodada (rodada_id, user_id, pontos, numero) VALUES (?, ?, ?, ?)`).run(r.id, u, melhor, r.numero_rodada).changes && premio > 0)
                (0, store_1.addSaldo)(u, premio, 'rei_rodada', `rei:${r.id}`);
        }
    })();
    return { rodada: r, reis, pontos: melhor, premio, anteriores };
}
function historicoReis(qtd = 10) {
    return db().prepare(`SELECT numero, rodada_id, GROUP_CONCAT(user_id) AS ids, MAX(pontos) AS pontos FROM reis_rodada GROUP BY rodada_id ORDER BY rodada_id DESC LIMIT ?`).all(qtd)
        .map((r) => ({ numero: num(r.numero), pontos: num(r.pontos), ids: String(r.ids).split(',') }));
}
Object.assign(exports, { reisAtuais, ehRei, vezesRei, coroarRei, historicoReis });
