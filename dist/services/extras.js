"use strict";
/**
 * Segunda leva de recursos: backup diário, alertas para o dono, relatório mensal, painel de economia,
 * missões semanais, jogo coringa, bolão da temporada, bônus de zebra, times do coração, avisos ao vivo
 * e indicação premiada. Só dados e regras; mensagens do Discord ficam em modules/extras.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const node_zlib_1 = __importDefault(require("node:zlib"));
const config_1 = require("../config");
const C = require("./comunidade");
const store_1 = require("../modules/points/store");

const num = (v) => Number(v ?? 0) || 0;
let pronto = false;
function db() {
    const d = C.db();
    if (!pronto) {
        d.exec(`
      CREATE TABLE IF NOT EXISTS alertas_enviados (chave TEXT PRIMARY KEY, enviado_em TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE IF NOT EXISTS missoes_resgates (
        user_id TEXT NOT NULL, semana TEXT NOT NULL, missao TEXT NOT NULL, pontos INTEGER NOT NULL,
        pago_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, semana, missao));
      CREATE TABLE IF NOT EXISTS coringas (
        rodada_id INTEGER NOT NULL, user_id TEXT NOT NULL, partida_id INTEGER NOT NULL,
        escolhido_em TEXT NOT NULL DEFAULT (datetime('now')), pago INTEGER NOT NULL DEFAULT 0, bonus INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (rodada_id, user_id));
      CREATE TABLE IF NOT EXISTS bolao_temporada (
        edicao TEXT NOT NULL, user_id TEXT NOT NULL, campeao TEXT NOT NULL, rebaixados TEXT NOT NULL, artilheiro TEXT,
        atualizado_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (edicao, user_id));
      CREATE TABLE IF NOT EXISTS zebra_pagos (palpite_id INTEGER PRIMARY KEY, bonus INTEGER NOT NULL DEFAULT 0, pct INTEGER);
      CREATE TABLE IF NOT EXISTS membro_time (user_id TEXT PRIMARY KEY, time TEXT NOT NULL, desde TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE IF NOT EXISTS time_cargos (time TEXT PRIMARY KEY, role_id TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS ao_vivo_estado (chave TEXT PRIMARY KEY, placar_m INTEGER, placar_v INTEGER, status TEXT);
      CREATE TABLE IF NOT EXISTS indicacoes (
        convidado_id TEXT PRIMARY KEY, padrinho_id TEXT NOT NULL, criado_em TEXT NOT NULL DEFAULT (datetime('now')),
        pago INTEGER NOT NULL DEFAULT 0, pago_em TEXT);
    `);
        const cols = new Set(d.prepare(`PRAGMA table_info(comunidade_config)`).all().map((c) => c.name));
        const novas = [
            ['canal_equipe_id', 'TEXT'], ['canal_backup_id', 'TEXT'], ['canal_ao_vivo_id', 'TEXT'],
            ['missoes_premio', 'INTEGER NOT NULL DEFAULT 30'], ['coringa_ativo', 'INTEGER NOT NULL DEFAULT 1'],
            ['zebra_limiar', 'INTEGER NOT NULL DEFAULT 0'], ['zebra_mult', 'INTEGER NOT NULL DEFAULT 1'],
            ['convite_premio', 'INTEGER NOT NULL DEFAULT 50'],
            ['bolao_premio_campeao', 'INTEGER NOT NULL DEFAULT 100'], ['bolao_premio_rebaixado', 'INTEGER NOT NULL DEFAULT 30'],
            ['bolao_premio_artilheiro', 'INTEGER NOT NULL DEFAULT 100'],
        ];
        for (const [n, def] of novas)
            if (!cols.has(n))
                d.exec(`ALTER TABLE comunidade_config ADD COLUMN ${n} ${def}`);
        pronto = true;
    }
    return d;
}
exports.db = db;
const CAMPOS_CONFIG = new Set(['canal_equipe_id', 'canal_backup_id', 'canal_ao_vivo_id', 'missoes_premio', 'coringa_ativo', 'zebra_limiar', 'zebra_mult',
    'convite_premio', 'bolao_premio_campeao', 'bolao_premio_rebaixado', 'bolao_premio_artilheiro']);
function cfg() {
    db();
    return C.getConfig(config_1.env.discordGuildId);
}
function setCfg(campos) {
    db();
    C.getConfig(config_1.env.discordGuildId);
    for (const [k, v] of Object.entries(campos)) {
        if (CAMPOS_CONFIG.has(k))
            db().prepare(`UPDATE comunidade_config SET ${k} = ? WHERE guild_id = ?`).run(v, config_1.env.discordGuildId);
    }
    return cfg();
}
Object.assign(exports, { cfg, setCfg });
function kv(k, v) {
    if (v === undefined)
        return db().prepare(`SELECT v FROM app_kv WHERE k = ?`).get(k)?.v ?? null;
    db().prepare(`INSERT INTO app_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run(k, v);
    return v;
}
exports.kv = kv;

/* ================================================================ backup */
const PASTA_BACKUP = () => node_path_1.default.join(node_path_1.default.dirname(config_1.env.databasePath), 'backups');
/** Cópia consistente do banco (API de backup do SQLite), guarda as 14 mais novas. Devolve o arquivo .db.gz. */
async function fazerBackup() {
    const pasta = PASTA_BACKUP();
    node_fs_1.default.mkdirSync(pasta, { recursive: true });
    const carimbo = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const destino = node_path_1.default.join(pasta, `palpites-${carimbo}.db`);
    await C.db().backup(destino);
    const gz = `${destino}.gz`;
    node_fs_1.default.writeFileSync(gz, node_zlib_1.default.gzipSync(node_fs_1.default.readFileSync(destino), { level: 9 }));
    node_fs_1.default.rmSync(destino);
    const antigos = node_fs_1.default.readdirSync(pasta).filter((f) => /^palpites-.*\.db\.gz$/.test(f)).sort().reverse().slice(14);
    for (const f of antigos)
        node_fs_1.default.rmSync(node_path_1.default.join(pasta, f), { force: true });
    kv('ultimo_backup', new Date().toISOString());
    return { arquivo: gz, nome: node_path_1.default.basename(gz), bytes: node_fs_1.default.statSync(gz).size };
}
function listarBackups() {
    const pasta = PASTA_BACKUP();
    if (!node_fs_1.default.existsSync(pasta))
        return [];
    return node_fs_1.default.readdirSync(pasta).filter((f) => f.endsWith('.db.gz')).sort().reverse()
        .map((f) => ({ nome: f, bytes: node_fs_1.default.statSync(node_path_1.default.join(pasta, f)).size }));
}
Object.assign(exports, { fazerBackup, listarBackups });

/* ================================================================ alertas */
/** true se a chave ainda não foi avisada (e marca como avisada). */
function primeiraVez(chave) {
    return db().prepare(`INSERT OR IGNORE INTO alertas_enviados (chave) VALUES (?)`).run(chave).changes > 0;
}
const falhasRotina = [];
function registrarFalhaRotina(nome, erro) {
    falhasRotina.push({ nome, erro: String(erro?.message ?? erro).slice(0, 300), em: new Date().toISOString() });
    if (falhasRotina.length > 50)
        falhasRotina.shift();
}
/** Lista de alertas novos (cada um só uma vez). */
function verificarAlertas() {
    const alertas = [];
    const hoje = C.hojeBR();
    try {
        const { getApiUsageToday } = require("./apiQuota");
        const u = getApiUsageToday();
        if (u.limit && u.count >= u.limit * 0.8 && primeiraVez(`cota80:${hoje}`))
            alertas.push(`📉 **Cota da API de futebol:** ${u.count} de ${u.limit} chamadas usadas hoje. Resultados e avisos ao vivo podem pausar até a meia-noite.`);
    }
    catch { /* sem cota */ }
    const atrasadas = db().prepare(`SELECT pr.id, pr.time_mandante, pr.time_visitante, pr.data_realizacao_iso, r.numero_rodada
      FROM partidas_rodada pr JOIN rodadas r ON r.id = pr.rodada_id
      WHERE pr.processada = 0 AND r.status IN ('aberta','fechada') AND pr.data_realizacao_iso IS NOT NULL`).all()
        .filter((p) => Date.now() - Date.parse(p.data_realizacao_iso) > 5 * 3600_000);
    for (const p of atrasadas) {
        if (primeiraVez(`atraso:${p.id}`))
            alertas.push(`⏱️ **Resultado atrasado:** ${p.time_mandante} x ${p.time_visitante} (${p.numero_rodada}ª rodada) começou há mais de 5h e ainda não foi conferido. Veja com \`/resultado\`.`);
    }
    while (falhasRotina.length) {
        const f = falhasRotina.shift();
        if (primeiraVez(`rotina:${f.nome}:${f.em.slice(0, 13)}`))
            alertas.push(`⚠️ **Rotina "${f.nome}" falhou:** ${f.erro}`);
    }
    try {
        alertas.push(...require("./antifraude").verificarSuspeitas(primeiraVez));
    }
    catch (e) {
        registrarFalhaRotina('antifraude', e);
    }
    const ultimo = kv('ultimo_backup');
    if (ultimo && Date.now() - Date.parse(ultimo) > 36 * 3600_000 && primeiraVez(`backup:${hoje}`))
        alertas.push('💾 **Backup:** o último backup do banco tem mais de 36 horas.');
    return alertas;
}
Object.assign(exports, { verificarAlertas, registrarFalhaRotina });

/* ================================================================ economia */
const NOMES_FONTE = {
    palpite: 'Palpites', evento: 'Eventos', admin_evento: 'Eventos (staff)', aposta_palpite: 'Pimentinhas apostadas', aposta_premio: 'Pimentinhas ganhas',
    aposta_reembolso: 'Pimentinhas devolvidas', aposta_estorno: 'Pimentinhas estornadas', bonus_admin: 'Bônus da staff', admin: 'Ajuste da staff',
    admin_multiplo: 'Ajuste em massa', bingo_ficha: 'Fichas de bingo', bingo_premio: 'Prêmio do bingo', bingo_reembolso: 'Bingo devolvido',
    quiz_participacao: 'Quiz (participação)', quiz_top3: 'Quiz (pódio)', transferencia: 'Transferências', season_reset: 'Reset de temporada',
    loja: 'Loja', shop: 'Loja', shop_purchase: 'Loja', shop_refund: 'Loja (estorno)', relampago: 'Relâmpago', duelo_aposta: 'Duelos (apostado)',
    duelo_premio: 'Duelos (prêmio)', duelo_reembolso: 'Duelos (devolvido)', sequencia: 'Bônus de sequência', missao: 'Missões', coringa: 'Coringa',
    zebra_bonus: 'Bônus de zebra', bolao_temporada: 'Bolão da temporada', indicacao: 'Indicações',
};
const nomeFonte = (s) => NOMES_FONTE[s] ?? s;
function economia(dias = 7) {
    const d = db();
    const periodo = (ini, fim) => d.prepare(`SELECT source, SUM(CASE WHEN delta > 0 THEN delta ELSE 0 END) AS entrou,
        SUM(CASE WHEN delta < 0 THEN -delta ELSE 0 END) AS saiu FROM points_ledger
      WHERE created_at >= datetime('now', ?) AND created_at < datetime('now', ?) AND source <> 'season_reset'
      GROUP BY source`).all(`-${ini} days`, `-${fim} days`);
    const atual = periodo(dias, 0);
    const anterior = periodo(dias * 2, dias);
    const soma = (l, k) => l.reduce((s, r) => s + num(r[k]), 0);
    const circ = d.prepare(`SELECT COALESCE(SUM(saldo),0) AS total, COUNT(*) AS pessoas FROM community_users WHERE saldo > 0`).get();
    const semanas = d.prepare(`SELECT strftime('%Y-%W', created_at, '-3 hours') AS s, SUM(CASE WHEN delta > 0 THEN delta ELSE 0 END) AS entrou,
        SUM(CASE WHEN delta < 0 THEN -delta ELSE 0 END) AS saiu FROM points_ledger
      WHERE created_at >= datetime('now','-56 days') AND source <> 'season_reset' GROUP BY s ORDER BY s`).all();
    return {
        dias,
        entrou: soma(atual, 'entrou'),
        saiu: soma(atual, 'saiu'),
        entrouAntes: soma(anterior, 'entrou'),
        saiuAntes: soma(anterior, 'saiu'),
        emCirculacao: num(circ.total),
        pessoasComSaldo: num(circ.pessoas),
        fontes: atual.map((r) => ({ fonte: nomeFonte(r.source), entrou: num(r.entrou), saiu: num(r.saiu) }))
            .sort((a, b) => b.entrou + b.saiu - (a.entrou + a.saiu)),
        semanas: semanas.map((s) => ({ semana: s.s, entrou: num(s.entrou), saiu: num(s.saiu) })),
    };
}
exports.economia = economia;

/* ================================================================ relatório mensal */
function relatorioMensal(ym) {
    const d = db();
    const g = config_1.env.discordGuildId;
    const [a, m] = ym.split('-').map(Number);
    const anterior = new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7);
    const ativosDoMes = (mes) => new Set(d.prepare(`SELECT DISTINCT u FROM (
        SELECT discord_user_id AS u, substr(criado_em,1,7) AS m FROM palpites
        UNION ALL SELECT user_id, substr(created_at,1,7) FROM event_participants
        UNION ALL SELECT user_id, substr(created_at,1,7) FROM points_ledger WHERE source IN ('quiz_participacao','bingo_ficha','relampago','duelo_aposta')
      ) WHERE m = ?`).all(mes).map((r) => r.u));
    const agora = ativosDoMes(ym);
    const antes = ativosDoMes(anterior);
    const voltaram = [...antes].filter((u) => agora.has(u)).length;
    const primeiras = new Set(d.prepare(`SELECT u FROM (
        SELECT discord_user_id AS u, MIN(criado_em) AS p FROM palpites GROUP BY u
        UNION ALL SELECT user_id, MIN(created_at) FROM event_participants GROUP BY user_id
      ) GROUP BY u HAVING substr(MIN(p),1,7) = ?`).all(ym).map((r) => r.u));
    const palpites = num(d.prepare(`SELECT COUNT(*) AS n FROM palpites WHERE substr(criado_em,1,7) = ?`).get(ym).n);
    const eventos = d.prepare(`SELECT e.name AS nome, COUNT(ep.id) AS pessoas FROM events e LEFT JOIN event_participants ep ON ep.event_id = e.id
      WHERE e.guild_id = ? AND substr(e.started_at,1,7) = ? GROUP BY e.id ORDER BY pessoas DESC`).all(g, ym);
    const eco = d.prepare(`SELECT SUM(CASE WHEN delta > 0 THEN delta ELSE 0 END) AS entrou, SUM(CASE WHEN delta < 0 THEN -delta ELSE 0 END) AS saiu
      FROM points_ledger WHERE substr(created_at,1,7) = ? AND source <> 'season_reset'`).get(ym);
    return {
        mes: ym,
        ativos: agora.size,
        ativosAntes: antes.size,
        novos: primeiras.size,
        retencao: antes.size ? Math.round((voltaram / antes.size) * 100) : null,
        sumiram: antes.size - voltaram,
        palpites,
        eventos: eventos.length,
        mediaPorEvento: eventos.length ? Math.round(eventos.reduce((s, e) => s + num(e.pessoas), 0) / eventos.length) : 0,
        topEventos: eventos.slice(0, 3).map((e) => ({ nome: e.nome, pessoas: num(e.pessoas) })),
        pontosEntraram: num(eco.entrou),
        pontosSairam: num(eco.saiu),
    };
}
exports.relatorioMensal = relatorioMensal;

/* ================================================================ missões semanais */
/** Segunda-feira 00:00 de Brasília da semana atual, em ISO (UTC). */
function inicioSemana(agora = Date.now()) {
    const br = new Date(agora - 3 * 3600_000);
    const dia = (br.getUTCDay() + 6) % 7;
    const seg = Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate() - dia, 3, 0, 0);
    return new Date(seg).toISOString();
}
const semanaChave = (iso = inicioSemana()) => new Date(Date.parse(iso) - 3 * 3600_000).toISOString().slice(0, 10);
const MISSOES = [
    { id: 'palpites_8', emoji: '⚽', nome: 'Palpiteiro da semana', descricao: 'Palpite em 8 jogos', alvo: 8,
        sql: `SELECT COUNT(*) AS n FROM palpites WHERE discord_user_id = @u AND criado_em >= @ini` },
    { id: 'eventos_2', emoji: '🎉', nome: 'Presença confirmada', descricao: 'Participe de 2 eventos', alvo: 2,
        sql: `SELECT COUNT(DISTINCT event_id) AS n FROM event_participants WHERE user_id = @u AND datetime(created_at) >= datetime(@ini)` },
    { id: 'relampago_1', emoji: '⚡', nome: 'Raio certeiro', descricao: 'Acerte 1 palpite relâmpago', alvo: 1,
        sql: `SELECT COUNT(*) AS n FROM points_ledger WHERE user_id = @u AND source = 'relampago' AND datetime(created_at) >= datetime(@ini)` },
    { id: 'exato_1', emoji: '🎯', nome: 'Na mosca', descricao: 'Crave 1 placar exato num jogo desta semana', alvo: 1,
        fn: (u, ini) => db().prepare(`SELECT pr.data_realizacao_iso AS d FROM palpites p JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
          WHERE p.discord_user_id = ? AND pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante
          AND p.criado_em >= datetime(?, '-10 days')`).all(u, ini).filter((r) => Date.parse(r.d) >= Date.parse(ini)).length },
    { id: 'quiz_1', emoji: '🧠', nome: 'Cabeça boa', descricao: 'Jogue 1 quiz ao vivo', alvo: 1,
        sql: `SELECT COUNT(*) AS n FROM points_ledger WHERE user_id = @u AND source = 'quiz_participacao' AND datetime(created_at) >= datetime(@ini)` },
    { id: 'dias_4', emoji: '🔥', nome: 'Sempre por aqui', descricao: 'Participe em 4 dias diferentes', alvo: 4, dias: true },
    { id: 'duelo_1', emoji: '⚔️', nome: 'Desafio aceito', descricao: 'Jogue 1 duelo (desafie ou aceite)', alvo: 1,
        sql: `SELECT COUNT(*) AS n FROM duelos WHERE (desafiante_id = @u OR desafiado_id = @u) AND status IN ('aceito','finalizado') AND datetime(criado_em) >= datetime(@ini)` },
    { id: 'bingo_1', emoji: '🎟️', nome: 'Sorte grande', descricao: 'Compre 1 ficha de bingo', alvo: 1,
        sql: `SELECT COUNT(*) AS n FROM points_ledger WHERE user_id = @u AND source = 'bingo_ficha' AND datetime(created_at) >= datetime(@ini)` },
    { id: 'coringa_1', emoji: '🃏', nome: 'Carta na manga', descricao: 'Escolha seu jogo coringa da rodada', alvo: 1,
        sql: `SELECT COUNT(*) AS n FROM coringas WHERE user_id = @u AND datetime(escolhido_em) >= datetime(@ini)` },
];
/** As 3 missões da semana: sempre as mesmas para todo mundo, mudam toda segunda. */
function missoesDaSemana(chave = semanaChave()) {
    // Embaralha as missões (menos a fixa de palpites) com uma semente tirada da data da segunda-feira.
    let h = 2166136261;
    for (const c of chave)
        h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const aleatorio = () => {
        h = (h + 0x6d2b79f5) >>> 0;
        let t = h;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const resto = MISSOES.slice(1);
    for (let i = resto.length - 1; i > 0; i--) {
        const j = Math.floor(aleatorio() * (i + 1));
        [resto[i], resto[j]] = [resto[j], resto[i]];
    }
    // Sem jogos do Brasileirão na semana (fim de ano), a missão de palpites dá lugar a outra.
    const ini = Date.parse(`${chave}T03:00:00Z`);
    const temJogo = db().prepare(`SELECT data_realizacao_iso AS d FROM partidas_rodada WHERE data_realizacao_iso IS NOT NULL ORDER BY id DESC LIMIT 400`).all()
        .some((r) => { const t = Date.parse(r.d); return t >= ini && t < ini + 7 * 86400_000; });
    return temJogo ? [MISSOES[0], resto[0], resto[1]] : resto.filter((m) => !['exato_1', 'coringa_1'].includes(m.id)).slice(0, 3);
}
function progressoMissoes(userId) {
    const ini = inicioSemana();
    const semana = semanaChave(ini);
    const premio = num(cfg().missoes_premio);
    const pagos = new Set(db().prepare(`SELECT missao FROM missoes_resgates WHERE user_id = ? AND semana = ?`).all(userId, semana).map((r) => r.missao));
    const lista = missoesDaSemana(semana).map((m) => {
        let v = 0;
        if (m.dias) {
            const dias = new Set(db().prepare(`SELECT DISTINCT dia FROM (
            SELECT date(criado_em,'-3 hours') AS dia FROM palpites WHERE discord_user_id = @u AND criado_em >= @ini
            UNION SELECT date(created_at,'-3 hours') FROM event_participants WHERE user_id = @u AND datetime(created_at) >= datetime(@ini)
            UNION SELECT date(created_at,'-3 hours') FROM points_ledger WHERE user_id = @u AND datetime(created_at) >= datetime(@ini)
              AND source IN ('quiz_participacao','bingo_ficha','aposta_palpite')
            UNION SELECT date(votado_em,'-3 hours') FROM relampago_votos WHERE user_id = @u AND datetime(votado_em) >= datetime(@ini))`).all({ u: userId, ini }).map((r) => r.dia));
            v = dias.size;
        }
        else if (m.fn) {
            v = m.fn(userId, ini);
        }
        else {
            v = num(db().prepare(m.sql).get({ u: userId, ini }).n);
        }
        return { id: m.id, emoji: m.emoji, nome: m.nome, descricao: m.descricao, alvo: m.alvo, progresso: Math.min(v, m.alvo), feita: v >= m.alvo, resgatada: pagos.has(m.id), premio };
    });
    const todas = lista.every((m) => m.feita);
    return { semana, fimSemana: new Date(Date.parse(ini) + 7 * 86400_000).toISOString(), premio, lista, todas, bonusResgatado: pagos.has('todas') };
}
/** Paga as missões feitas e ainda não resgatadas (+ bônus por completar as 3). Devolve o total pago. */
function resgatarMissoes(userId) {
    const p = progressoMissoes(userId);
    const d = db();
    let total = 0;
    const pagas = [];
    d.transaction(() => {
        const ins = d.prepare(`INSERT OR IGNORE INTO missoes_resgates (user_id, semana, missao, pontos) VALUES (?, ?, ?, ?)`);
        for (const m of p.lista) {
            if (m.feita && !m.resgatada && p.premio > 0 && ins.run(userId, p.semana, m.id, p.premio).changes) {
                (0, store_1.addSaldo)(userId, p.premio, 'missao', `missao:${p.semana}:${m.id}`);
                total += p.premio;
                pagas.push(m.nome);
            }
        }
        if (p.todas && !p.bonusResgatado && p.premio > 0 && ins.run(userId, p.semana, 'todas', p.premio).changes) {
            (0, store_1.addSaldo)(userId, p.premio, 'missao', `missao:${p.semana}:todas`);
            total += p.premio;
            pagas.push('bônus das 3 missões');
        }
    })();
    return { total, pagas };
}
Object.assign(exports, { inicioSemana, semanaChave, missoesDaSemana, progressoMissoes, resgatarMissoes, MISSOES });

/* ================================================================ jogo coringa */
function getCoringa(rodadaId, userId) {
    return db().prepare(`SELECT c.*, pr.time_mandante, pr.time_visitante, pr.data_realizacao_iso FROM coringas c
      JOIN partidas_rodada pr ON pr.rodada_id = c.rodada_id AND pr.partida_id = c.partida_id WHERE c.rodada_id = ? AND c.user_id = ?`).get(rodadaId, userId) ?? null;
}
function escolherCoringa(rodadaId, userId, partida) {
    const atual = getCoringa(rodadaId, userId);
    if (atual && Date.parse(atual.data_realizacao_iso) <= Date.now())
        throw new Error(`Seu coringa já está em jogo: **${atual.time_mandante} x ${atual.time_visitante}** começou e não dá mais para trocar.`);
    db().prepare(`INSERT INTO coringas (rodada_id, user_id, partida_id) VALUES (?, ?, ?)
      ON CONFLICT(rodada_id, user_id) DO UPDATE SET partida_id = excluded.partida_id, escolhido_em = datetime('now')`).run(rodadaId, userId, partida.partida_id);
    return getCoringa(rodadaId, userId);
}
/** Paga o coringa dos jogos já conferidos: o que o palpite rendeu, de novo, na carteira. */
function pagarCoringas() {
    const d = db();
    const pend = d.prepare(`SELECT c.*, p.pontos FROM coringas c
      JOIN partidas_rodada pr ON pr.rodada_id = c.rodada_id AND pr.partida_id = c.partida_id
      LEFT JOIN palpites p ON p.rodada_id = c.rodada_id AND p.partida_id = c.partida_id AND p.discord_user_id = c.user_id
      WHERE c.pago = 0 AND pr.processada = 1`).all();
    const pagos = [];
    for (const c of pend) {
        const bonus = num(c.pontos);
        d.transaction(() => {
            const ok = d.prepare(`UPDATE coringas SET pago = 1, bonus = ? WHERE rodada_id = ? AND user_id = ? AND pago = 0`).run(bonus, c.rodada_id, c.user_id);
            if (ok.changes && bonus > 0)
                (0, store_1.addSaldo)(c.user_id, bonus, 'coringa', `coringa:${c.rodada_id}`);
        })();
        if (bonus > 0)
            pagos.push({ userId: c.user_id, bonus });
    }
    return pagos;
}
Object.assign(exports, { getCoringa, escolherCoringa, pagarCoringas });

/* ================================================================ times */
function listaTimes() {
    return db().prepare(`SELECT DISTINCT nome FROM (SELECT time_mandante AS nome FROM partidas_rodada UNION SELECT time_visitante FROM partidas_rodada)
      WHERE nome IS NOT NULL AND nome <> 'A definir' ORDER BY nome`).all().map((r) => r.nome);
}
function getTime(userId) {
    return db().prepare(`SELECT time FROM membro_time WHERE user_id = ?`).get(userId)?.time ?? null;
}
function setTime(userId, time) {
    const anterior = getTime(userId);
    if (time)
        db().prepare(`INSERT INTO membro_time (user_id, time) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET time = excluded.time, desde = datetime('now')`).run(userId, time);
    else
        db().prepare(`DELETE FROM membro_time WHERE user_id = ?`).run(userId);
    return anterior;
}
function cargoDoTime(time) {
    return time ? db().prepare(`SELECT role_id FROM time_cargos WHERE time = ?`).get(time)?.role_id ?? null : null;
}
function setCargoTime(time, roleId) {
    if (roleId)
        db().prepare(`INSERT INTO time_cargos (time, role_id) VALUES (?, ?) ON CONFLICT(time) DO UPDATE SET role_id = excluded.role_id`).run(time, roleId);
    else
        db().prepare(`DELETE FROM time_cargos WHERE time = ?`).run(time);
}
/** Ranking das torcidas: média de pontos de palpite por torcedor (mín. 2 torcedores que palpitaram). */
function rankingTorcidas(escopo = 'temporada') {
    const d = db();
    let filtro = '';
    const params = [];
    if (escopo === 'rodada') {
        const r = d.prepare(`SELECT id FROM rodadas WHERE guild_id = ? AND status = 'finalizada' ORDER BY id DESC LIMIT 1`).get(config_1.env.discordGuildId);
        filtro = 'AND p.rodada_id = ?';
        params.push(r?.id ?? -1);
    }
    else {
        const t = d.prepare(`SELECT started_at FROM point_seasons WHERE status = 'active' ORDER BY id DESC LIMIT 1`).get();
        if (t) {
            filtro = 'AND p.criado_em >= ?';
            params.push(t.started_at);
        }
    }
    return d.prepare(`SELECT mt.time, COUNT(DISTINCT mt.user_id) AS torcedores, COUNT(DISTINCT p.discord_user_id) AS jogaram,
        COALESCE(SUM(p.pontos),0) AS pontos,
        COALESCE(SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante),0) AS exatos
      FROM membro_time mt
      LEFT JOIN palpites p ON p.discord_user_id = mt.user_id ${filtro}
      LEFT JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      GROUP BY mt.time`).all(...params)
        .map((r) => ({ time: r.time, torcedores: num(r.torcedores), jogaram: num(r.jogaram), pontos: num(r.pontos), exatos: num(r.exatos),
        media: num(r.jogaram) ? Math.round((num(r.pontos) / num(r.jogaram)) * 10) / 10 : 0 }))
        .filter((r) => r.jogaram >= 2)
        .sort((a, b) => b.media - a.media || b.exatos - a.exatos);
}
Object.assign(exports, { listaTimes, getTime, setTime, cargoDoTime, setCargoTime, rankingTorcidas });

/* ================================================================ bolão da temporada */
function bolaoEstado() {
    const raw = kv('bolao_temporada');
    return raw ? JSON.parse(raw) : { edicao: null, status: 'fechado' };
}
function setBolaoEstado(e) {
    kv('bolao_temporada', JSON.stringify(e));
    return e;
}
const normal = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function salvarBolao(userId, campeao, rebaixados, artilheiro) {
    const e = bolaoEstado();
    if (e.status !== 'aberto')
        throw new Error('O bolão da temporada não está aberto agora.');
    const times = listaTimes();
    const achar = (t) => times.find((x) => normal(x) === normal(t));
    const c = achar(campeao);
    if (!c)
        throw new Error(`Não reconheci o time "${campeao}". Escolha da lista.`);
    const rs = rebaixados.map((t) => achar(t));
    if (rs.some((x) => !x))
        throw new Error('Algum time rebaixado não foi reconhecido. Escolha da lista.');
    if (new Set(rs).size !== rs.length)
        throw new Error('Os quatro rebaixados precisam ser times diferentes.');
    if (rs.includes(c))
        throw new Error('O campeão não pode estar entre os rebaixados.');
    db().prepare(`INSERT INTO bolao_temporada (edicao, user_id, campeao, rebaixados, artilheiro) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(edicao, user_id) DO UPDATE SET campeao = excluded.campeao, rebaixados = excluded.rebaixados, artilheiro = excluded.artilheiro, atualizado_em = datetime('now')`)
        .run(e.edicao, userId, c, JSON.stringify(rs), artilheiro?.trim().slice(0, 60) || null);
    return getBolao(userId);
}
function getBolao(userId, edicao = bolaoEstado().edicao) {
    const r = db().prepare(`SELECT * FROM bolao_temporada WHERE edicao = ? AND user_id = ?`).get(edicao, userId);
    return r ? { ...r, rebaixados: JSON.parse(r.rebaixados) } : null;
}
function resumoBolao(edicao = bolaoEstado().edicao) {
    const linhas = db().prepare(`SELECT campeao, rebaixados, artilheiro FROM bolao_temporada WHERE edicao = ?`).all(edicao);
    const conta = (arr) => Object.entries(arr.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
    return {
        total: linhas.length,
        campeoes: conta(linhas.map((l) => l.campeao)).slice(0, 5),
        rebaixados: conta(linhas.flatMap((l) => JSON.parse(l.rebaixados))).slice(0, 6),
        artilheiros: conta(linhas.map((l) => l.artilheiro).filter(Boolean).map((a) => a.trim())).slice(0, 5),
    };
}
/** Fecha a edição com o resultado oficial e paga quem acertou. */
function resolverBolao(campeao, rebaixados, artilheiro) {
    const e = bolaoEstado();
    if (!e.edicao)
        throw new Error('Nenhuma edição do bolão foi aberta.');
    if (e.status === 'encerrado')
        throw new Error(`A edição ${e.edicao} já foi encerrada e paga.`);
    const c = cfg();
    const rs = new Set(rebaixados.map(normal));
    const d = db();
    const linhas = d.prepare(`SELECT * FROM bolao_temporada WHERE edicao = ?`).all(e.edicao);
    const ganhadores = [];
    d.transaction(() => {
        for (const l of linhas) {
            let pts = 0;
            const acertos = [];
            if (normal(l.campeao) === normal(campeao)) {
                pts += num(c.bolao_premio_campeao);
                acertos.push('campeão');
            }
            const r = JSON.parse(l.rebaixados).filter((t) => rs.has(normal(t))).length;
            if (r) {
                pts += r * num(c.bolao_premio_rebaixado);
                acertos.push(`${r} rebaixado(s)`);
            }
            if (artilheiro && l.artilheiro && normal(l.artilheiro) === normal(artilheiro)) {
                pts += num(c.bolao_premio_artilheiro);
                acertos.push('artilheiro');
            }
            if (pts > 0) {
                (0, store_1.addSaldo)(l.user_id, pts, 'bolao_temporada', `bolao:${e.edicao}`);
                ganhadores.push({ userId: l.user_id, pontos: pts, acertos });
            }
        }
        setBolaoEstado({ ...e, status: 'encerrado', resultado: { campeao, rebaixados, artilheiro } });
    })();
    return { edicao: e.edicao, participantes: linhas.length, ganhadores: ganhadores.sort((a, b) => b.pontos - a.pontos) };
}
Object.assign(exports, { bolaoEstado, setBolaoEstado, salvarBolao, getBolao, resumoBolao, resolverBolao });

/* ================================================================ bônus de zebra */
/** Ao ligar o bônus, marca as apostas antigas como avaliadas (o bônus vale daqui para frente). */
function marcarZebrasAntigas() {
    db().prepare(`INSERT OR IGNORE INTO zebra_pagos (palpite_id, bonus) SELECT id, 0 FROM palpites WHERE aposta > 0 AND aposta_status IN ('won','lost','refunded')`).run();
}
function pagarZebras() {
    const c = cfg();
    const limiar = num(c.zebra_limiar);
    const mult = Math.max(1, num(c.zebra_mult));
    if (limiar <= 0)
        return [];
    const d = db();
    const ganhas = d.prepare(`SELECT p.*, pr.placar_mandante AS pm, pr.placar_visitante AS pv, pr.time_mandante, pr.time_visitante FROM palpites p
      JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE p.aposta > 0 AND p.aposta_status = 'won' AND pr.processada = 1 AND pr.placar_mandante IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM zebra_pagos z WHERE z.palpite_id = p.id)`).all();
    const pagos = [];
    for (const p of ganhas) {
        const sinal = Math.sign(p.pm - p.pv);
        const r = d.prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN (palpite_mandante > palpite_visitante AND ? > 0) OR (palpite_mandante < palpite_visitante AND ? < 0)
          OR (palpite_mandante = palpite_visitante AND ? = 0) THEN 1 ELSE 0 END) AS iguais FROM palpites WHERE rodada_id = ? AND partida_id = ?`)
            .get(sinal, sinal, sinal, p.rodada_id, p.partida_id);
        const pct = num(r.total) ? Math.round((num(r.iguais) / num(r.total)) * 100) : 100;
        const bonus = pct <= limiar && num(r.total) >= 5 ? p.aposta * mult : 0;
        d.transaction(() => {
            if (d.prepare(`INSERT OR IGNORE INTO zebra_pagos (palpite_id, bonus, pct) VALUES (?, ?, ?)`).run(p.id, bonus, pct).changes && bonus > 0)
                (0, store_1.addSaldo)(p.discord_user_id, bonus, 'zebra_bonus', `palpite:${p.id}`);
        })();
        if (bonus > 0)
            pagos.push({ userId: p.discord_user_id, bonus, pct, jogo: `${p.time_mandante} ${p.pm} x ${p.pv} ${p.time_visitante}` });
    }
    return pagos;
}
Object.assign(exports, { marcarZebrasAntigas, pagarZebras });

/* ================================================================ avisos ao vivo */
/** Compara o placar da API com o último visto; devolve os eventos (gol, fim) e grava o placar ao vivo. */
function registrarAoVivo(rodadaId, partida, api) {
    const chave = `${rodadaId}:${partida.partida_id}`;
    const d = db();
    const antes = d.prepare(`SELECT * FROM ao_vivo_estado WHERE chave = ?`).get(chave);
    const m = api.placar_mandante;
    const v = api.placar_visitante;
    const status = api.status;
    if (m == null || v == null)
        return [];
    d.prepare(`INSERT INTO ao_vivo_estado (chave, placar_m, placar_v, status) VALUES (?, ?, ?, ?)
      ON CONFLICT(chave) DO UPDATE SET placar_m = excluded.placar_m, placar_v = excluded.placar_v, status = excluded.status`).run(chave, m, v, status);
    if (!partida.processada && status === 'andamento') {
        d.prepare(`UPDATE partidas_rodada SET placar_mandante = ?, placar_visitante = ?, status = 'andamento' WHERE id = ? AND processada = 0`).run(m, v, partida.id);
    }
    const eventos = [];
    const pm = antes?.placar_m ?? 0;
    const pv = antes?.placar_v ?? 0;
    if (m + v > pm + pv)
        eventos.push({ tipo: 'gol', m, v, marcou: m > pm ? partida.time_mandante : partida.time_visitante });
    if (status === 'finalizado' && antes?.status !== 'finalizado')
        eventos.push({ tipo: 'fim', m, v });
    if (!eventos.length)
        return [];
    const vivos = num(d.prepare(`SELECT COUNT(*) AS n FROM palpites WHERE rodada_id = ? AND partida_id = ? AND palpite_mandante >= ? AND palpite_visitante >= ?`)
        .get(rodadaId, partida.partida_id, m, v).n);
    const cravaram = num(d.prepare(`SELECT COUNT(*) AS n FROM palpites WHERE rodada_id = ? AND partida_id = ? AND palpite_mandante = ? AND palpite_visitante = ?`)
        .get(rodadaId, partida.partida_id, m, v).n);
    const total = num(d.prepare(`SELECT COUNT(*) AS n FROM palpites WHERE rodada_id = ? AND partida_id = ?`).get(rodadaId, partida.partida_id).n);
    return eventos.map((e) => ({ ...e, vivos, cravaram, total }));
}
exports.registrarAoVivo = registrarAoVivo;

/* ================================================================ indicação premiada */
function registrarIndicacao(convidado, padrinho, entrouEm, contaCriadaEm) {
    if (convidado === padrinho)
        throw new Error('Você não pode indicar a si mesmo.');
    if (Date.now() - entrouEm > 14 * 86400_000)
        throw new Error('A indicação só vale para quem entrou no servidor nos últimos 14 dias.');
    if (Date.now() - contaCriadaEm < 30 * 86400_000)
        throw new Error('Sua conta do Discord precisa ter pelo menos 30 dias para registrar uma indicação.');
    const regra = require("./antifraude").checarIndicacao(padrinho);
    if (regra)
        throw new Error(regra);
    const d = db();
    if (d.prepare(`SELECT 1 FROM indicacoes WHERE convidado_id = ?`).get(convidado))
        throw new Error('Você já registrou quem te indicou.');
    if (d.prepare(`SELECT 1 FROM indicacoes WHERE convidado_id = ? AND padrinho_id = ?`).get(padrinho, convidado))
        throw new Error('Essa pessoa foi indicada por você; indicação cruzada não vale.');
    d.prepare(`INSERT INTO indicacoes (convidado_id, padrinho_id) VALUES (?, ?)`).run(convidado, padrinho);
}
/** Paga o padrinho quando o convidado palpita em 3 rodadas diferentes (máx. 10 pagamentos por padrinho no mês). */
function pagarIndicacoes() {
    const d = db();
    const premio = num(cfg().convite_premio);
    if (premio <= 0)
        return [];
    const pend = d.prepare(`SELECT i.* FROM indicacoes i WHERE i.pago = 0
      AND (SELECT COUNT(DISTINCT rodada_id) FROM palpites WHERE discord_user_id = i.convidado_id) >= 3`).all();
    const pagos = [];
    for (const i of pend) {
        const noMes = num(d.prepare(`SELECT COUNT(*) AS n FROM indicacoes WHERE padrinho_id = ? AND pago = 1 AND pago_em >= datetime('now','start of month')`).get(i.padrinho_id).n);
        if (noMes >= 10)
            continue;
        d.transaction(() => {
            if (d.prepare(`UPDATE indicacoes SET pago = 1, pago_em = datetime('now') WHERE convidado_id = ? AND pago = 0`).run(i.convidado_id).changes) {
                (0, store_1.addSaldo)(i.padrinho_id, premio, 'indicacao', `indicacao:${i.convidado_id}`);
                (0, store_1.addSaldo)(i.convidado_id, Math.ceil(premio / 2), 'indicacao', `indicacao:boas-vindas`);
            }
        })();
        pagos.push({ padrinho: i.padrinho_id, convidado: i.convidado_id, premio });
    }
    return pagos;
}
function indicacoesDe(userId) {
    return db().prepare(`SELECT convidado_id, pago, criado_em FROM indicacoes WHERE padrinho_id = ? ORDER BY criado_em DESC`).all(userId);
}
Object.assign(exports, { registrarIndicacao, pagarIndicacoes, indicacoesDe });
