"use strict";
/**
 * Recursos de comunidade: perfil, conquistas, sequência de dias, ligas, duelos, palpite relâmpago,
 * lembretes, resumo semanal e os dados públicos do site (rodada ao vivo, hall da fama, agenda).
 * Tabelas são criadas aqui, sob demanda. Nada aqui expõe IDs do Discord para fora do bot.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const database_1 = require("../db/database");
const estatisticas_1 = require("./estatisticas");
const logger_1 = require("../utils/logger");

let pronto = false;
function db() {
    const d = (0, database_1.getDb)();
    if (!pronto) {
        d.exec(`
      CREATE TABLE IF NOT EXISTS membro_prefs (
        user_id TEXT PRIMARY KEY,
        lembretes INTEGER NOT NULL DEFAULT 0,
        perfil_publico INTEGER NOT NULL DEFAULT 0,
        slug TEXT UNIQUE,
        atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS conquistas_membro (
        user_id TEXT NOT NULL,
        conquista TEXT NOT NULL,
        obtida_em TEXT NOT NULL DEFAULT (datetime('now')),
        anunciar INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (user_id, conquista)
      );
      CREATE TABLE IF NOT EXISTS lembretes_enviados (
        user_id TEXT NOT NULL,
        chave TEXT NOT NULL,
        enviado_em TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, chave)
      );
      CREATE TABLE IF NOT EXISTS ligas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo TEXT NOT NULL UNIQUE,
        nome TEXT NOT NULL,
        dono_id TEXT NOT NULL,
        desde_rodada_id INTEGER NOT NULL DEFAULT 0,
        criada_em TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS liga_membros (
        liga_id INTEGER NOT NULL REFERENCES ligas (id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        entrou_em TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (liga_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS duelos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        rodada_id INTEGER NOT NULL,
        desafiante_id TEXT NOT NULL,
        desafiado_id TEXT NOT NULL,
        valor INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pendente',
        vencedor_id TEXT,
        pontos_desafiante INTEGER,
        pontos_desafiado INTEGER,
        channel_id TEXT,
        message_id TEXT,
        criado_em TEXT NOT NULL DEFAULT (datetime('now')),
        decidido_em TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_duelos_status ON duelos (status);
      CREATE TABLE IF NOT EXISTS relampagos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        message_id TEXT,
        criador_id TEXT NOT NULL,
        pergunta TEXT NOT NULL,
        opcoes TEXT NOT NULL,
        pontos INTEGER NOT NULL,
        fecha_em TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'aberto',
        resposta INTEGER,
        criado_em TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS relampago_votos (
        relampago_id INTEGER NOT NULL REFERENCES relampagos (id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        opcao INTEGER NOT NULL,
        votado_em TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (relampago_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS comunidade_config (
        guild_id TEXT PRIMARY KEY,
        canal_resumo_id TEXT,
        bonus_sequencia INTEGER NOT NULL DEFAULT 0,
        ultimo_resumo TEXT
      );
      CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT);
    `);
        pronto = true;
    }
    return d;
}
exports.db = db;

const num = (v) => Number(v ?? 0) || 0;
const hojeBR = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
function diaAnterior(d) {
    return new Date(Date.parse(`${d}T12:00:00Z`) - 86400_000).toISOString().slice(0, 10);
}
exports.hojeBR = hojeBR;

/* ------------------------------------------------------------ config da comunidade */
function getConfig(guildId = config_1.env.discordGuildId) {
    const d = db();
    d.prepare(`INSERT OR IGNORE INTO comunidade_config (guild_id) VALUES (?)`).run(guildId);
    return d.prepare(`SELECT * FROM comunidade_config WHERE guild_id = ?`).get(guildId);
}
function setConfig(guildId, campos) {
    getConfig(guildId);
    for (const [k, v] of Object.entries(campos)) {
        if (!['canal_resumo_id', 'bonus_sequencia', 'ultimo_resumo'].includes(k))
            continue;
        db().prepare(`UPDATE comunidade_config SET ${k} = ? WHERE guild_id = ?`).run(v, guildId);
    }
    return getConfig(guildId);
}
exports.getConfig = getConfig;
exports.setConfig = setConfig;

/* ------------------------------------------------------------ preferências do membro */
function getPrefs(userId) {
    return db().prepare(`SELECT * FROM membro_prefs WHERE user_id = ?`).get(userId) ?? { user_id: userId, lembretes: 0, perfil_publico: 0, slug: null };
}
function slugDe(nome) {
    const base = String(nome ?? 'membro')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'membro';
    return base;
}
function setPrefs(userId, campos, nomeParaSlug) {
    const d = db();
    const atual = getPrefs(userId);
    d.prepare(`INSERT OR IGNORE INTO membro_prefs (user_id) VALUES (?)`).run(userId);
    if (campos.lembretes !== undefined)
        d.prepare(`UPDATE membro_prefs SET lembretes = ?, atualizado_em = datetime('now') WHERE user_id = ?`).run(campos.lembretes ? 1 : 0, userId);
    if (campos.perfil_publico !== undefined) {
        d.prepare(`UPDATE membro_prefs SET perfil_publico = ?, atualizado_em = datetime('now') WHERE user_id = ?`).run(campos.perfil_publico ? 1 : 0, userId);
        if (campos.perfil_publico && !atual.slug) {
            const base = slugDe(nomeParaSlug);
            let slug = base;
            for (let i = 2; d.prepare(`SELECT 1 FROM membro_prefs WHERE slug = ?`).get(slug); i++)
                slug = `${base}-${i}`;
            d.prepare(`UPDATE membro_prefs SET slug = ? WHERE user_id = ?`).run(slug, userId);
        }
    }
    return getPrefs(userId);
}
function userIdPorSlug(slug) {
    const r = db().prepare(`SELECT user_id FROM membro_prefs WHERE slug = ? AND perfil_publico = 1`).get(String(slug ?? '').toLowerCase());
    return r?.user_id ?? null;
}
/** Mapa id → slug de quem deixou o perfil público (para linkar nos rankings do site). */
function slugsPublicos() {
    return new Map(db().prepare(`SELECT user_id, slug FROM membro_prefs WHERE perfil_publico = 1 AND slug IS NOT NULL`).all().map((r) => [r.user_id, r.slug]));
}
exports.getPrefs = getPrefs;
exports.setPrefs = setPrefs;
exports.userIdPorSlug = userIdPorSlug;
exports.slugsPublicos = slugsPublicos;

/* ------------------------------------------------------------ sequência de dias */
/**
 * Dias (horário de Brasília) com participação real: palpite, evento, quiz, bingo, relâmpago ou duelo.
 * Comandos soltos não contam, senão bastaria digitar /perfil todo dia.
 */
function diasDeAtividade(userId) {
    const d = db();
    return d.prepare(`SELECT DISTINCT dia FROM (
        SELECT date(criado_em, '-3 hours') AS dia FROM palpites WHERE discord_user_id = ?
        UNION ALL SELECT date(COALESCE(clicked_button_at, first_message_at, created_at), '-3 hours') FROM event_participants WHERE user_id = ?
        UNION ALL SELECT date(created_at, '-3 hours') FROM points_ledger WHERE user_id = ?
          AND source IN ('quiz_participacao','quiz_top3','bingo_ficha','aposta_palpite')
        UNION ALL SELECT date(votado_em, '-3 hours') FROM relampago_votos WHERE user_id = ?
        UNION ALL SELECT date(criado_em, '-3 hours') FROM duelos WHERE (desafiante_id = ? OR desafiado_id = ?) AND status IN ('aceito','finalizado')
      ) WHERE dia IS NOT NULL ORDER BY dia`).all(userId, userId, userId, userId, userId, userId).map((r) => r.dia);
}
function calcularSequencia(dias) {
    let melhor = 0;
    let corrida = 0;
    let anterior = null;
    for (const d of dias) {
        corrida = anterior && diaAnterior(d) === anterior ? corrida + 1 : 1;
        melhor = Math.max(melhor, corrida);
        anterior = d;
    }
    const hoje = hojeBR();
    let atual = 0;
    let inicio = null;
    if (anterior === hoje || anterior === diaAnterior(hoje)) {
        const set = new Set(dias);
        let d = anterior;
        while (set.has(d)) {
            atual++;
            inicio = d;
            d = diaAnterior(d);
        }
    }
    return { atual, melhor, inicio, ativoHoje: anterior === hoje, totalDias: dias.length };
}
function sequenciaDe(userId) {
    return calcularSequencia(diasDeAtividade(userId));
}
exports.sequenciaDe = sequenciaDe;

/* ------------------------------------------------------------ métricas e conquistas */
function metricas(userId) {
    const d = db();
    const um = (sql, ...p) => d.prepare(sql).get(...p) ?? {};
    const guildId = config_1.env.discordGuildId;
    const palp = um(`SELECT COUNT(*) AS n, COALESCE(SUM(p.pontos),0) AS pontos, COUNT(DISTINCT p.rodada_id) AS rodadas,
        COALESCE(SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante),0) AS exatos,
        COALESCE(SUM(p.pontos > 0),0) AS acertos
      FROM palpites p LEFT JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE p.discord_user_id = ?`, userId);
    const melhorRodada = um(`SELECT p.rodada_id, r.numero_rodada AS numero, SUM(p.pontos) AS pontos,
        SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante) AS exatos
      FROM palpites p JOIN rodadas r ON r.id = p.rodada_id
      LEFT JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE p.discord_user_id = ? GROUP BY p.rodada_id ORDER BY pontos DESC, exatos DESC LIMIT 1`, userId);
    const maxExatosRodada = um(`SELECT MAX(x) AS n FROM (SELECT SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante) AS x
      FROM palpites p JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE p.discord_user_id = ? GROUP BY p.rodada_id)`, userId);
    const ev = um(`SELECT COUNT(DISTINCT ep.event_id) AS n, COALESCE(SUM(ep.message_count),0) AS mensagens
      FROM event_participants ep JOIN events e ON e.id = ep.event_id WHERE ep.user_id = ? AND e.guild_id = ?`, userId, guildId);
    const led = um(`SELECT
        SUM(source = 'quiz_participacao') AS quizzes, SUM(source = 'quiz_top3') AS podios,
        SUM(source = 'bingo_ficha') AS fichas, SUM(source = 'bingo_premio') AS bingos,
        SUM(source = 'relampago') AS relampagos,
        MIN(created_at) AS primeiro
      FROM points_ledger WHERE user_id = ?`, userId);
    const duelos = um(`SELECT SUM(status = 'finalizado') AS jogados, SUM(vencedor_id = ?) AS vencidos FROM duelos
      WHERE (desafiante_id = ? OR desafiado_id = ?)`, userId, userId, userId);
    const saldo = um(`SELECT saldo FROM community_users WHERE user_id = ?`, userId);
    const posicao = saldo.saldo > 0 ? um(`SELECT COUNT(*) + 1 AS n FROM community_users WHERE saldo > ?`, saldo.saldo) : {};
    const temporadas = d.prepare(`SELECT ps.number AS numero, s.pontos,
        (SELECT COUNT(*) + 1 FROM point_season_scores s2 WHERE s2.season_id = s.season_id AND s2.pontos > s.pontos) AS posicao
      FROM point_season_scores s JOIN point_seasons ps ON ps.id = s.season_id
      WHERE s.user_id = ? AND ps.status = 'ended' AND s.pontos > 0 ORDER BY ps.number`).all(userId);
    const meses = um(`SELECT COUNT(DISTINCT m) AS n FROM (
        SELECT substr(criado_em,1,7) AS m FROM palpites WHERE discord_user_id = ?
        UNION SELECT substr(created_at,1,7) FROM event_participants WHERE user_id = ?
        UNION SELECT substr(created_at,1,7) FROM points_ledger WHERE user_id = ? AND source IN ('quiz_participacao','bingo_ficha'))`, userId, userId, userId);
    const primeiroPalpite = um(`SELECT MIN(criado_em) AS d FROM palpites WHERE discord_user_id = ?`, userId);
    const primeiroEvento = um(`SELECT MIN(created_at) AS d FROM event_participants WHERE user_id = ?`, userId);
    const carteira = um(`SELECT COUNT(*) AS n FROM registered_wallets WHERE discord_user_id = ?`, userId);
    const ligas = um(`SELECT COUNT(*) AS n FROM liga_membros WHERE user_id = ?`, userId);
    const seq = sequenciaDe(userId);
    const desde = [primeiroPalpite.d, primeiroEvento.d, led.primeiro].filter(Boolean).sort()[0] ?? null;
    return {
        palpites: num(palp.n),
        pontosPalpites: num(palp.pontos),
        acertos: num(palp.acertos),
        exatos: num(palp.exatos),
        rodadas: num(palp.rodadas),
        maxExatosRodada: num(maxExatosRodada.n),
        melhorRodada: melhorRodada.numero ? { numero: num(melhorRodada.numero), pontos: num(melhorRodada.pontos), exatos: num(melhorRodada.exatos) } : null,
        eventos: num(ev.n),
        mensagensEventos: num(ev.mensagens),
        quizzes: num(led.quizzes),
        podiosQuiz: num(led.podios),
        fichasBingo: num(led.fichas),
        bingosGanhos: num(led.bingos),
        relampagos: num(led.relampagos),
        duelosJogados: num(duelos.jogados),
        duelosVencidos: num(duelos.vencidos),
        saldo: num(saldo.saldo),
        posicao: num(posicao.n) || null,
        temporadas: temporadas.map((t) => ({ numero: num(t.numero), pontos: num(t.pontos), posicao: num(t.posicao) })),
        mesesAtivos: num(meses.n),
        carteira: num(carteira.n) > 0,
        ligas: num(ligas.n),
        sequencia: seq.atual,
        melhorSequencia: seq.melhor,
        diasAtivos: seq.totalDias,
        ativoHoje: seq.ativoHoje,
        desde,
    };
}
exports.metricas = metricas;

/** Lista fixa de conquistas. `valor` lê a métrica; `alvo` é o que precisa atingir. */
const CONQUISTAS = [
    { id: 'palpite_1', emoji: '🎯', nome: 'Primeiro palpite', descricao: 'Fez o primeiro palpite', valor: (m) => m.palpites, alvo: 1 },
    { id: 'palpite_50', emoji: '📝', nome: 'Palpiteiro', descricao: '50 palpites feitos', valor: (m) => m.palpites, alvo: 50 },
    { id: 'palpite_200', emoji: '📚', nome: 'Viciado em palpite', descricao: '200 palpites feitos', valor: (m) => m.palpites, alvo: 200 },
    { id: 'exato_1', emoji: '🎯', nome: 'Na mosca', descricao: 'Acertou um placar exato', valor: (m) => m.exatos, alvo: 1 },
    { id: 'exato_10', emoji: '🔮', nome: 'Vidente', descricao: '10 placares exatos', valor: (m) => m.exatos, alvo: 10 },
    { id: 'exato_25', emoji: '🧙', nome: 'Oráculo', descricao: '25 placares exatos', valor: (m) => m.exatos, alvo: 25 },
    { id: 'rodada_ouro', emoji: '🥇', nome: 'Rodada de ouro', descricao: '3 placares exatos na mesma rodada', valor: (m) => m.maxExatosRodada, alvo: 3 },
    { id: 'evento_1', emoji: '🎉', nome: 'Chegou chegando', descricao: 'Foi ao primeiro evento', valor: (m) => m.eventos, alvo: 1 },
    { id: 'evento_20', emoji: '🎪', nome: 'Figurinha carimbada', descricao: 'Esteve em 20 eventos', valor: (m) => m.eventos, alvo: 20 },
    { id: 'evento_100', emoji: '🏟️', nome: 'Lenda dos eventos', descricao: 'Esteve em 100 eventos', valor: (m) => m.eventos, alvo: 100 },
    { id: 'tagarela', emoji: '💬', nome: 'Tagarela', descricao: '500 mensagens durante eventos', valor: (m) => m.mensagensEventos, alvo: 500 },
    { id: 'quiz_1', emoji: '🧠', nome: 'Primeiro quiz', descricao: 'Jogou um quiz ao vivo', valor: (m) => m.quizzes, alvo: 1 },
    { id: 'quiz_podio', emoji: '🥉', nome: 'No pódio', descricao: 'Ficou no top 3 de um quiz', valor: (m) => m.podiosQuiz, alvo: 1 },
    { id: 'quiz_podio_5', emoji: '🏆', nome: 'Cérebro da comunidade', descricao: '5 pódios no quiz', valor: (m) => m.podiosQuiz, alvo: 5 },
    { id: 'bingo_1', emoji: '🎟️', nome: 'Ficha na mão', descricao: 'Comprou uma ficha de bingo', valor: (m) => m.fichasBingo, alvo: 1 },
    { id: 'bingo_win', emoji: '🍀', nome: 'Sortudo', descricao: 'Ganhou um bingo', valor: (m) => m.bingosGanhos, alvo: 1 },
    { id: 'seq_7', emoji: '🔥', nome: 'Semana cheia', descricao: '7 dias seguidos participando', valor: (m) => m.melhorSequencia, alvo: 7 },
    { id: 'seq_30', emoji: '☄️', nome: 'Imparável', descricao: '30 dias seguidos participando', valor: (m) => m.melhorSequencia, alvo: 30 },
    { id: 'duelo_1', emoji: '⚔️', nome: 'Duelista', descricao: 'Venceu um duelo', valor: (m) => m.duelosVencidos, alvo: 1 },
    { id: 'duelo_5', emoji: '🗡️', nome: 'Rei do duelo', descricao: 'Venceu 5 duelos', valor: (m) => m.duelosVencidos, alvo: 5 },
    { id: 'relampago_5', emoji: '⚡', nome: 'Reflexo rápido', descricao: 'Acertou 5 palpites relâmpago', valor: (m) => m.relampagos, alvo: 5 },
    { id: 'temporada_top3', emoji: '👑', nome: 'Pódio da temporada', descricao: 'Terminou uma temporada no top 3', valor: (m) => (m.temporadas.some((t) => t.posicao <= 3) ? 1 : 0), alvo: 1 },
    { id: 'veterano', emoji: '🎖️', nome: 'Veterano', descricao: 'Participou em 6 meses diferentes', valor: (m) => m.mesesAtivos, alvo: 6 },
    { id: 'carteira', emoji: '👛', nome: 'Conectado', descricao: 'Vinculou uma carteira', valor: (m) => (m.carteira ? 1 : 0), alvo: 1 },
    { id: 'liga', emoji: '🤝', nome: 'Bolão entre amigos', descricao: 'Entrou numa liga privada', valor: (m) => m.ligas, alvo: 1 },
];
exports.CONQUISTAS = CONQUISTAS;
function avaliarConquistas(m, userId) {
    const datas = userId
        ? new Map(db().prepare(`SELECT conquista, obtida_em FROM conquistas_membro WHERE user_id = ?`).all(userId).map((r) => [r.conquista, r.obtida_em]))
        : new Map();
    return CONQUISTAS.map((c) => {
        const v = num(c.valor(m));
        return {
            id: c.id,
            emoji: c.emoji,
            nome: c.nome,
            descricao: c.descricao,
            obtida: v >= c.alvo,
            progresso: Math.min(v, c.alvo),
            alvo: c.alvo,
            obtidaEm: datas.get(c.id) ?? null,
        };
    });
}
exports.avaliarConquistas = avaliarConquistas;
/** Grava conquistas novas e devolve as que acabaram de ser liberadas. */
function sincronizarConquistas(userId, m = metricas(userId), anunciar = true) {
    const lista = avaliarConquistas(m, userId);
    const ins = db().prepare(`INSERT OR IGNORE INTO conquistas_membro (user_id, conquista, anunciar) VALUES (?, ?, ?)`);
    const novas = [];
    for (const c of lista) {
        if (c.obtida && !c.obtidaEm) {
            if (ins.run(userId, c.id, anunciar ? 1 : 0).changes)
                novas.push(c);
        }
    }
    return novas;
}
exports.sincronizarConquistas = sincronizarConquistas;

/** Na primeira vez, grava as conquistas antigas de todo mundo sem anunciar (senão o resumo viraria uma enxurrada). */
function backfillConquistas() {
    const d = db();
    if (d.prepare(`SELECT v FROM app_kv WHERE k = 'conquistas_backfill'`).get())
        return 0;
    const ids = d.prepare(`SELECT DISTINCT u FROM (
        SELECT discord_user_id AS u FROM palpites UNION SELECT user_id FROM event_participants UNION SELECT user_id FROM points_ledger)`).all().map((r) => r.u);
    for (const id of ids) {
        try {
            sincronizarConquistas(id, metricas(id), false);
        }
        catch (e) {
            logger_1.log.warn('Conquistas: falha no backfill de um membro:', e?.message ?? e);
        }
    }
    d.prepare(`INSERT OR REPLACE INTO app_kv (k, v) VALUES ('conquistas_backfill', ?)`).run(new Date().toISOString());
    return ids.length;
}
exports.backfillConquistas = backfillConquistas;
/** Quem teve atividade nos últimos `dias` dias (para sincronizar só quem mexeu). */
function membrosRecentes(dias = 2) {
    return db().prepare(`SELECT DISTINCT u FROM (
        SELECT discord_user_id AS u FROM palpites WHERE criado_em >= datetime('now', ?)
        UNION SELECT user_id FROM event_participants WHERE created_at >= datetime('now', ?)
        UNION SELECT user_id FROM points_ledger WHERE created_at >= datetime('now', ?)
        UNION SELECT user_id FROM relampago_votos WHERE votado_em >= datetime('now', ?)
        UNION SELECT user_id FROM liga_membros WHERE entrou_em >= datetime('now', ?))`).all(...Array(5).fill(`-${dias} days`)).map((r) => r.u);
}
exports.membrosRecentes = membrosRecentes;

/** Pontos por rodada (últimas `qtd`) para o gráfico do perfil. */
function historicoRodadas(userId, qtd = 12) {
    return db().prepare(`SELECT r.numero_rodada AS numero, COALESCE(SUM(p.pontos),0) AS pontos, COUNT(p.id) AS palpites
      FROM rodadas r LEFT JOIN palpites p ON p.rodada_id = r.id AND p.discord_user_id = ?
      WHERE r.guild_id = ? AND r.status = 'finalizada'
      GROUP BY r.id ORDER BY r.numero_rodada DESC LIMIT ?`).all(userId, config_1.env.discordGuildId, qtd).reverse()
        .map((r) => ({ numero: num(r.numero), pontos: num(r.pontos), jogou: num(r.palpites) > 0 }));
}
/** Números da temporada ativa (retrospectiva). */
function retrospectiva(userId) {
    const d = db();
    const t = d.prepare(`SELECT id, number, started_at, ends_at FROM point_seasons WHERE status = 'active' ORDER BY id DESC LIMIT 1`).get();
    if (!t)
        return null;
    const um = (sql, ...p) => d.prepare(sql).get(...p) ?? {};
    const palp = um(`SELECT COUNT(*) AS n, COALESCE(SUM(p.pontos),0) AS pontos,
        COALESCE(SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante),0) AS exatos
      FROM palpites p LEFT JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE p.discord_user_id = ? AND p.criado_em >= ?`, userId, t.started_at);
    const ev = um(`SELECT COUNT(DISTINCT event_id) AS n FROM event_participants WHERE user_id = ? AND created_at >= ?`, userId, t.started_at.replace('T', ' ').slice(0, 19));
    const ganhos = um(`SELECT COALESCE(SUM(delta),0) AS n FROM points_ledger WHERE user_id = ? AND delta > 0 AND created_at >= ? AND source <> 'season_reset'`, userId, t.started_at.replace('T', ' ').slice(0, 19));
    const fonte = d.prepare(`SELECT source, SUM(delta) AS n FROM points_ledger WHERE user_id = ? AND delta > 0 AND created_at >= ? AND source <> 'season_reset'
      GROUP BY source ORDER BY n DESC LIMIT 1`).get(userId, t.started_at.replace('T', ' ').slice(0, 19));
    const melhor = um(`SELECT r.numero_rodada AS numero, SUM(p.pontos) AS pontos FROM palpites p JOIN rodadas r ON r.id = p.rodada_id
      WHERE p.discord_user_id = ? AND p.criado_em >= ? GROUP BY p.rodada_id ORDER BY pontos DESC LIMIT 1`, userId, t.started_at);
    const NOMES_FONTE = { palpite: 'palpites', evento: 'eventos', admin_evento: 'eventos', quiz_participacao: 'quiz', quiz_top3: 'quiz', aposta_premio: 'pimentinhas', bingo_premio: 'bingo', relampago: 'palpite relâmpago', duelo_premio: 'duelos', sequencia: 'sequência de dias' };
    return {
        temporada: num(t.number),
        inicio: t.started_at,
        fim: t.ends_at,
        palpites: num(palp.n),
        pontosPalpites: num(palp.pontos),
        exatos: num(palp.exatos),
        eventos: num(ev.n),
        pontosGanhos: num(ganhos.n),
        principalFonte: fonte ? (NOMES_FONTE[fonte.source] ?? 'bônus') : null,
        melhorRodada: melhor.numero ? { numero: num(melhor.numero), pontos: num(melhor.pontos) } : null,
    };
}
/** Perfil completo (bot e site). */
async function perfil(userId) {
    const m = metricas(userId);
    sincronizarConquistas(userId, m);
    const conquistas = avaliarConquistas(m, userId);
    const pessoa = (await (0, estatisticas_1.resolverPessoas)([userId], 128))(userId, (0, estatisticas_1.nomeReserva)(userId));
    let time = null;
    try {
        time = require("./extras").getTime(userId);
    }
    catch { /* sem times */ }
    return {
        pessoa,
        time,
        metricas: m,
        conquistas,
        historico: historicoRodadas(userId),
        retrospectiva: retrospectiva(userId),
    };
}
exports.perfil = perfil;

/* ------------------------------------------------------------ rodada ao vivo e tendência */
function rodadaDoMomento() {
    const d = db();
    const g = config_1.env.discordGuildId;
    return d.prepare(`SELECT * FROM rodadas WHERE guild_id = ? AND status IN ('aberta','fechada') ORDER BY id DESC LIMIT 1`).get(g)
        ?? d.prepare(`SELECT * FROM rodadas WHERE guild_id = ? ORDER BY id DESC LIMIT 1`).get(g)
        ?? null;
}
/** Para cada jogo: quantos palpitaram em cada resultado, placar mais comum e acertos (se já acabou). */
function tendenciaRodada(rodadaId) {
    const d = db();
    const partidas = d.prepare(`SELECT * FROM partidas_rodada WHERE rodada_id = ? ORDER BY data_realizacao_iso, id`).all(rodadaId);
    const dist = new Map(d.prepare(`SELECT partida_id, COUNT(*) AS total,
        SUM(palpite_mandante > palpite_visitante) AS mandante, SUM(palpite_mandante = palpite_visitante) AS empate,
        SUM(palpite_mandante < palpite_visitante) AS visitante
      FROM palpites WHERE rodada_id = ? GROUP BY partida_id`).all(rodadaId).map((r) => [r.partida_id, r]));
    const comuns = new Map();
    for (const r of d.prepare(`SELECT partida_id, palpite_mandante AS m, palpite_visitante AS v, COUNT(*) AS n FROM palpites
        WHERE rodada_id = ? GROUP BY partida_id, m, v ORDER BY n DESC`).all(rodadaId)) {
        if (!comuns.has(r.partida_id))
            comuns.set(r.partida_id, r);
    }
    return partidas.map((p) => {
        const x = dist.get(p.partida_id) ?? {};
        const total = num(x.total);
        const c = comuns.get(p.partida_id);
        const terminou = !!p.processada && p.placar_mandante != null;
        let acertaramVencedor = null;
        let exatos = null;
        if (terminou && total) {
            const res = Math.sign(p.placar_mandante - p.placar_visitante);
            acertaramVencedor = res > 0 ? num(x.mandante) : res < 0 ? num(x.visitante) : num(x.empate);
            exatos = num(d.prepare(`SELECT COUNT(*) AS n FROM palpites WHERE rodada_id = ? AND partida_id = ? AND palpite_mandante = ? AND palpite_visitante = ?`)
                .get(rodadaId, p.partida_id, p.placar_mandante, p.placar_visitante).n);
        }
        return {
            partidaId: p.partida_id,
            mandante: { nome: p.time_mandante, sigla: p.sigla_mandante, escudo: p.escudo_mandante },
            visitante: { nome: p.time_visitante, sigla: p.sigla_visitante, escudo: p.escudo_visitante },
            inicio: p.data_realizacao_iso ? new Date(p.data_realizacao_iso).toISOString() : null,
            estadio: p.estadio,
            status: p.status,
            terminou,
            placar: p.placar_mandante != null ? [num(p.placar_mandante), num(p.placar_visitante)] : null,
            palpites: total,
            mandantePct: total ? Math.round((num(x.mandante) / total) * 100) : 0,
            empatePct: total ? Math.round((num(x.empate) / total) * 100) : 0,
            visitantePct: total ? Math.round((num(x.visitante) / total) * 100) : 0,
            placarComum: c ? { placar: [num(c.m), num(c.v)], vezes: num(c.n) } : null,
            acertaramVencedor,
            exatos,
        };
    });
}
exports.tendenciaRodada = tendenciaRodada;
async function rodadaAoVivo() {
    const r = rodadaDoMomento();
    if (!r)
        return { ok: true, rodada: null };
    const jogos = tendenciaRodada(r.id);
    const lideres = db().prepare(`SELECT discord_user_id AS id, MAX(discord_username) AS reserva, SUM(pontos) AS pontos, COUNT(*) AS palpites
      FROM palpites WHERE rodada_id = ? GROUP BY discord_user_id HAVING SUM(pontos) > 0 ORDER BY pontos DESC, palpites DESC LIMIT 10`).all(r.id);
    const pessoa = await (0, estatisticas_1.resolverPessoas)(lideres.map((l) => l.id));
    const participantes = num(db().prepare(`SELECT COUNT(DISTINCT discord_user_id) AS n FROM palpites WHERE rodada_id = ?`).get(r.id).n);
    return {
        ok: true,
        geradoEm: new Date().toISOString(),
        rodada: {
            numero: num(r.numero_rodada),
            status: r.status,
            participantes,
            jogos,
            lideres: lideres.map((l) => ({ ...pessoa(l.id, l.reserva), pontos: num(l.pontos) })),
        },
    };
}
exports.rodadaAoVivo = rodadaAoVivo;

/* ------------------------------------------------------------ hall da fama */
async function hallDaFama() {
    const d = db();
    const g = config_1.env.discordGuildId;
    const temporadas = d.prepare(`SELECT id, number, started_at, COALESCE(reset_at, ends_at) AS fim FROM point_seasons WHERE status = 'ended' ORDER BY number DESC`).all();
    const podios = temporadas.map((t) => ({
        numero: num(t.number),
        fim: t.fim,
        top: d.prepare(`SELECT user_id AS id, pontos FROM point_season_scores WHERE season_id = ? AND pontos > 0 ORDER BY pontos DESC LIMIT 3`).all(t.id),
    })).filter((t) => t.top.length);
    const um = (sql, ...p) => d.prepare(sql).get(...p);
    const recordes = [
        (() => {
            const r = um(`SELECT p.discord_user_id AS id, MAX(p.discord_username) AS reserva, r.numero_rodada AS rodada, SUM(p.pontos) AS v
          FROM palpites p JOIN rodadas r ON r.id = p.rodada_id WHERE r.guild_id = ? GROUP BY p.rodada_id, p.discord_user_id ORDER BY v DESC LIMIT 1`, g);
            return r && { id: r.id, reserva: r.reserva, titulo: 'Maior pontuação numa rodada', valor: `${r.v} pts`, detalhe: `${r.rodada}ª rodada` };
        })(),
        (() => {
            const r = um(`SELECT p.discord_user_id AS id, MAX(p.discord_username) AS reserva,
            SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante) AS v
          FROM palpites p JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
          GROUP BY p.discord_user_id ORDER BY v DESC LIMIT 1`);
            return r && r.v > 0 && { id: r.id, reserva: r.reserva, titulo: 'Mais placares exatos', valor: r.v === 1 ? '1 exato' : `${r.v} exatos`, detalhe: 'desde o início' };
        })(),
        (() => {
            const r = um(`SELECT ep.user_id AS id, COUNT(DISTINCT ep.event_id) AS v FROM event_participants ep JOIN events e ON e.id = ep.event_id
          WHERE e.guild_id = ? GROUP BY ep.user_id ORDER BY v DESC LIMIT 1`, g);
            return r && { id: r.id, titulo: 'Mais presente em eventos', valor: r.v === 1 ? '1 evento' : `${r.v} eventos`, detalhe: 'desde o primeiro' };
        })(),
        (() => {
            const r = um(`SELECT user_id AS id, COUNT(*) AS v FROM points_ledger WHERE source = 'quiz_top3' GROUP BY user_id ORDER BY v DESC LIMIT 1`);
            return r && { id: r.id, titulo: 'Mais pódios no quiz', valor: r.v === 1 ? '1 pódio' : `${r.v} pódios`, detalhe: 'quizzes ao vivo' };
        })(),
        (() => {
            const r = um(`SELECT winner_id AS id, prize AS v, title FROM bingos WHERE guild_id = ? AND status = 'finished' AND winner_id IS NOT NULL ORDER BY prize DESC LIMIT 1`, g);
            return r && { id: r.id, titulo: 'Maior prêmio no bingo', valor: `${r.v} pts`, detalhe: r.title };
        })(),
        (() => {
            const r = um(`SELECT vencedor_id AS id, COUNT(*) AS v FROM duelos WHERE status = 'finalizado' AND vencedor_id IS NOT NULL GROUP BY vencedor_id ORDER BY v DESC LIMIT 1`);
            return r && { id: r.id, titulo: 'Rei dos duelos', valor: r.v === 1 ? '1 vitória' : `${r.v} vitórias`, detalhe: 'duelos 1x1' };
        })(),
    ].filter(Boolean);
    const ids = [...new Set([...podios.flatMap((t) => t.top.map((x) => x.id)), ...recordes.map((r) => r.id)])];
    const pessoa = await (0, estatisticas_1.resolverPessoas)(ids);
    return {
        ok: true,
        geradoEm: new Date().toISOString(),
        temporadas: podios.map((t) => ({ numero: t.numero, fim: t.fim, top: t.top.map((x) => ({ ...pessoa(x.id, (0, estatisticas_1.nomeReserva)(x.id)), pontos: num(x.pontos) })) })),
        recordes: recordes.map(({ id, reserva, ...r }) => ({ ...r, ...pessoa(id, reserva ?? (0, estatisticas_1.nomeReserva)(id)) })),
    };
}
exports.hallDaFama = hallDaFama;

/* ------------------------------------------------------------ agenda */
function agenda() {
    const d = db();
    const g = config_1.env.discordGuildId;
    const agora = new Date().toISOString();
    const itens = [];
    for (const p of d.prepare(`SELECT pr.*, r.numero_rodada FROM partidas_rodada pr JOIN rodadas r ON r.id = pr.rodada_id
        WHERE r.guild_id = ? AND r.status IN ('aberta','fechada') AND pr.processada = 0 AND pr.data_realizacao_iso IS NOT NULL`).all(g)
        .filter((x) => Date.parse(x.data_realizacao_iso) > Date.now()).slice(0, 40)) {
        itens.push({
            tipo: 'jogo',
            titulo: `${p.time_mandante} x ${p.time_visitante}`,
            detalhe: `${p.numero_rodada}ª rodada${p.estadio ? ` · ${p.estadio}` : ''}`,
            inicio: new Date(p.data_realizacao_iso).toISOString(),
            duracaoMin: 120,
            escudos: [p.escudo_mandante, p.escudo_visitante],
        });
    }
    for (const b of d.prepare(`SELECT title, draw_at, entry_cost FROM bingos WHERE guild_id = ? AND status = 'open' AND draw_at IS NOT NULL AND draw_at > ?`).all(g, agora)) {
        itens.push({ tipo: 'bingo', titulo: `Sorteio: ${b.title}`, detalhe: `Ficha a ${b.entry_cost} pts`, inicio: b.draw_at, duracaoMin: 30 });
    }
    const t = d.prepare(`SELECT number, ends_at FROM point_seasons WHERE status = 'active' AND ends_at > ? ORDER BY id DESC LIMIT 1`).get(agora);
    if (t)
        itens.push({ tipo: 'temporada', titulo: `Fim da temporada ${t.number}`, detalhe: 'Os pontos são zerados e começa uma nova', inicio: t.ends_at, duracaoMin: 60 });
    itens.sort((a, b) => a.inicio.localeCompare(b.inicio));
    return { ok: true, geradoEm: agora, itens };
}
exports.agenda = agenda;

/* ------------------------------------------------------------ resumo semanal */
async function resumoSemanal() {
    const d = db();
    const g = config_1.env.discordGuildId;
    const desde = `datetime('now','-7 days')`;
    const desdeIso = new Date(Date.now() - 7 * 86400_000).toISOString();
    const um = (sql, ...p) => d.prepare(sql).get(...p) ?? {};
    const ativos = um(`SELECT COUNT(DISTINCT u) AS n FROM (
        SELECT discord_user_id AS u FROM palpites WHERE criado_em >= ?
        UNION SELECT user_id FROM event_participants WHERE created_at >= ${desde}
        UNION SELECT user_id FROM points_ledger WHERE created_at >= ${desde} AND source IN ('quiz_participacao','bingo_ficha','relampago','duelo_premio'))`, desdeIso);
    const palpites = um(`SELECT COUNT(*) AS n FROM palpites WHERE criado_em >= ?`, desdeIso);
    const eventos = um(`SELECT COUNT(*) AS n FROM events WHERE guild_id = ? AND started_at >= ?`, g, desdeIso);
    const subiram = d.prepare(`SELECT user_id AS id, SUM(delta) AS n FROM points_ledger WHERE created_at >= ${desde}
        AND source NOT IN ('season_reset','transferencia') GROUP BY user_id HAVING n > 0 ORDER BY n DESC LIMIT 5`).all();
    // Jogos da semana com palpites suficientes: zebra (menos gente acertou o vencedor) e placar exato raro.
    const jogos = d.prepare(`SELECT pr.rodada_id, pr.partida_id, pr.time_mandante, pr.time_visitante, pr.placar_mandante AS pm, pr.placar_visitante AS pv,
        COUNT(p.id) AS total,
        SUM(CASE WHEN (pr.placar_mandante > pr.placar_visitante AND p.palpite_mandante > p.palpite_visitante)
                   OR (pr.placar_mandante < pr.placar_visitante AND p.palpite_mandante < p.palpite_visitante)
                   OR (pr.placar_mandante = pr.placar_visitante AND p.palpite_mandante = p.palpite_visitante) THEN 1 ELSE 0 END) AS certos,
        SUM(p.palpite_mandante = pr.placar_mandante AND p.palpite_visitante = pr.placar_visitante) AS exatos
      FROM partidas_rodada pr JOIN palpites p ON p.rodada_id = pr.rodada_id AND p.partida_id = pr.partida_id
      WHERE pr.processada = 1 AND pr.placar_mandante IS NOT NULL AND pr.data_realizacao_iso >= ?
      GROUP BY pr.rodada_id, pr.partida_id HAVING total >= 5`).all(desdeIso);
    const zebra = [...jogos].sort((a, b) => a.certos / a.total - b.certos / b.total)[0] ?? null;
    const raro = jogos.filter((j) => j.exatos > 0 && j.exatos <= 3).sort((a, b) => a.exatos - b.exatos)[0] ?? null;
    const quemAcertouRaro = raro
        ? d.prepare(`SELECT discord_user_id AS id, discord_username AS reserva FROM palpites WHERE rodada_id = ? AND partida_id = ? AND palpite_mandante = ? AND palpite_visitante = ?`)
            .all(raro.rodada_id, raro.partida_id, raro.pm, raro.pv)
        : [];
    const conquistas = d.prepare(`SELECT user_id AS id, conquista FROM conquistas_membro WHERE anunciar = 1 AND obtida_em >= ${desde} ORDER BY obtida_em`).all();
    const duelos = um(`SELECT COUNT(*) AS n, MAX(valor) AS maior FROM duelos WHERE status = 'finalizado' AND decidido_em >= ${desde}`);
    const relampagos = um(`SELECT COUNT(*) AS n FROM relampagos WHERE status = 'resolvido' AND criado_em >= ${desde}`);
    const ids = [...new Set([...subiram.map((s) => s.id), ...quemAcertouRaro.map((q) => q.id), ...conquistas.map((c) => c.id)])];
    const pessoa = await (0, estatisticas_1.resolverPessoas)(ids);
    const nome = (id, r) => pessoa(id, r ?? (0, estatisticas_1.nomeReserva)(id)).nome;
    const porPessoa = new Map();
    for (const c of conquistas) {
        const info = CONQUISTAS.find((x) => x.id === c.conquista);
        if (!info)
            continue;
        const l = porPessoa.get(c.id) ?? [];
        l.push(`${info.emoji} ${info.nome}`);
        porPessoa.set(c.id, l);
    }
    return {
        ativos: num(ativos.n),
        palpites: num(palpites.n),
        eventos: num(eventos.n),
        subiram: subiram.map((s) => ({ nome: nome(s.id), pontos: num(s.n) })),
        zebra: zebra && { jogo: `${zebra.time_mandante} ${zebra.pm} x ${zebra.pv} ${zebra.time_visitante}`, pct: Math.round((zebra.certos / zebra.total) * 100), total: num(zebra.total) },
        raro: raro && { jogo: `${raro.time_mandante} ${raro.pm} x ${raro.pv} ${raro.time_visitante}`, nomes: quemAcertouRaro.map((q) => nome(q.id, q.reserva)) },
        conquistas: [...porPessoa.entries()].map(([id, l]) => ({ nome: nome(id), conquistas: l })),
        duelos: num(duelos.n),
        maiorDuelo: num(duelos.maior),
        relampagos: num(relampagos.n),
    };
}
exports.resumoSemanal = resumoSemanal;

/* ------------------------------------------------------------ ligas */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function novoCodigo() {
    let s = '';
    for (let i = 0; i < 6; i++)
        s += ALFABETO[Math.floor(Math.random() * ALFABETO.length)];
    return s;
}
function criarLiga(donoId, nome) {
    const d = db();
    const donas = num(d.prepare(`SELECT COUNT(*) AS n FROM ligas WHERE dono_id = ?`).get(donoId).n);
    if (donas >= 3)
        throw new Error('Você já criou 3 ligas. Apague uma com `/liga apagar` antes de criar outra.');
    const ultima = d.prepare(`SELECT id FROM rodadas WHERE guild_id = ? ORDER BY id DESC LIMIT 1`).get(config_1.env.discordGuildId);
    let codigo = novoCodigo();
    while (d.prepare(`SELECT 1 FROM ligas WHERE codigo = ?`).get(codigo))
        codigo = novoCodigo();
    const tx = d.transaction(() => {
        const r = d.prepare(`INSERT INTO ligas (codigo, nome, dono_id, desde_rodada_id) VALUES (?, ?, ?, ?)`).run(codigo, nome.slice(0, 40), donoId, ultima?.id ?? 0);
        d.prepare(`INSERT INTO liga_membros (liga_id, user_id) VALUES (?, ?)`).run(r.lastInsertRowid, donoId);
        return r.lastInsertRowid;
    });
    tx();
    return getLiga(codigo);
}
function getLiga(codigo) {
    return db().prepare(`SELECT l.*, (SELECT COUNT(*) FROM liga_membros m WHERE m.liga_id = l.id) AS membros FROM ligas l WHERE l.codigo = ?`)
        .get(String(codigo ?? '').trim().toUpperCase()) ?? null;
}
function entrarLiga(codigo, userId) {
    const l = getLiga(codigo);
    if (!l)
        throw new Error('Não achei uma liga com esse código. Confira com quem te convidou.');
    if (l.membros >= 50)
        throw new Error('Essa liga já tem 50 pessoas, o máximo.');
    const r = db().prepare(`INSERT OR IGNORE INTO liga_membros (liga_id, user_id) VALUES (?, ?)`).run(l.id, userId);
    if (!r.changes)
        throw new Error(`Você já está na liga **${l.nome}**.`);
    return getLiga(codigo);
}
function sairLiga(codigo, userId) {
    const l = getLiga(codigo);
    if (!l)
        throw new Error('Não achei uma liga com esse código.');
    if (l.dono_id === userId)
        throw new Error('Você criou essa liga. Para encerrá-la, use `/liga apagar`.');
    const r = db().prepare(`DELETE FROM liga_membros WHERE liga_id = ? AND user_id = ?`).run(l.id, userId);
    if (!r.changes)
        throw new Error('Você não está nessa liga.');
    return l;
}
function apagarLiga(codigo, userId) {
    const l = getLiga(codigo);
    if (!l)
        throw new Error('Não achei uma liga com esse código.');
    if (l.dono_id !== userId)
        throw new Error('Só quem criou a liga pode apagá-la.');
    db().prepare(`DELETE FROM liga_membros WHERE liga_id = ?`).run(l.id);
    db().prepare(`DELETE FROM ligas WHERE id = ?`).run(l.id);
    return l;
}
function ligasDe(userId) {
    return db().prepare(`SELECT l.*, (SELECT COUNT(*) FROM liga_membros m2 WHERE m2.liga_id = l.id) AS membros
      FROM ligas l JOIN liga_membros m ON m.liga_id = l.id WHERE m.user_id = ? ORDER BY l.criada_em`).all(userId);
}
/** Ranking da liga: pontos de palpite somados a partir da rodada em que a liga foi criada. */
function rankingLiga(ligaId, desdeRodadaId) {
    return db().prepare(`SELECT m.user_id AS id, COALESCE(SUM(p.pontos),0) AS pontos, COUNT(p.id) AS palpites,
        COALESCE(SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante),0) AS exatos
      FROM liga_membros m
      LEFT JOIN palpites p ON p.discord_user_id = m.user_id AND p.rodada_id >= ?
      LEFT JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE m.liga_id = ? GROUP BY m.user_id ORDER BY pontos DESC, exatos DESC, palpites DESC`).all(desdeRodadaId, ligaId)
        .map((r) => ({ id: r.id, pontos: num(r.pontos), palpites: num(r.palpites), exatos: num(r.exatos) }));
}
Object.assign(exports, { criarLiga, getLiga, entrarLiga, sairLiga, apagarLiga, ligasDe, rankingLiga });
