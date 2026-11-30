"use strict";
/**
 * Estatísticas da comunidade: uso do bot, mais ativos, top pontos, eventos, palpites, quiz e bingo.
 * Tudo sai do banco que o bot já tem; o uso de comandos passa a ser gravado em `bot_uso`
 * (registrarUso, chamado no interactionCreate). Nomes e avatares vêm do Discord, com cache.
 * Não expõe IDs: cada pessoa aparece só com nome de exibição e avatar.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.registrarUso = registrarUso;
exports.montarEstatisticas = montarEstatisticas;
exports.limparCacheEstatisticas = limparCacheEstatisticas;
exports.resolverPessoas = resolverPessoas;
exports.nomeReserva = nomeReserva;
const config_1 = require("../config");
const database_1 = require("../db/database");
const discord_client_1 = require("../http/discord-client");
const store_1 = require("../modules/quiz/store");
const logger_1 = require("../utils/logger");

let tabelaPronta = false;
function garantirTabela(db) {
    if (tabelaPronta)
        return;
    db.exec(`
    CREATE TABLE IF NOT EXISTS bot_uso (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      tipo TEXT NOT NULL,
      nome TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_bot_uso_data ON bot_uso (created_at);
    CREATE INDEX IF NOT EXISTS idx_bot_uso_user ON bot_uso (user_id);
  `);
    tabelaPronta = true;
}

/** Grava um uso do bot. Nunca lança: estatística não pode derrubar um comando. */
function registrarUso(interaction) {
    try {
        let tipo;
        let nome;
        if (interaction.isChatInputCommand()) {
            tipo = 'comando';
            const grupo = interaction.options.getSubcommandGroup(false);
            const sub = interaction.options.getSubcommand(false);
            nome = [interaction.commandName, grupo, sub].filter(Boolean).join(' ');
        }
        else if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
            tipo = interaction.isModalSubmit() ? 'formulario' : 'botao';
            // Só o prefixo do customId (ex.: "palpite:abrir:123" → "palpite"), sem IDs.
            nome = String(interaction.customId ?? '?').split(/[:_|-]/)[0].slice(0, 40) || '?';
        }
        else {
            return;
        }
        const db = (0, database_1.getDb)();
        garantirTabela(db);
        db.prepare(`INSERT INTO bot_uso (user_id, tipo, nome) VALUES (?, ?, ?)`).run(interaction.user.id, tipo, nome.slice(0, 60));
        // Aproveita para guardar o nome e a foto atuais de quem usou o bot (rankings do site).
        const membro = interaction.member;
        if (!nomes.has(interaction.user.id) || nomes.get(interaction.user.id).exp < Date.now())
            guardarPessoa(interaction.user.id, membro?.displayName ?? interaction.user.globalName ?? interaction.user.username, membro?.displayAvatarURL ? fotoDe(membro) : fotoDe(interaction.user));
    }
    catch (e) {
        logger_1.log.warn('Falha ao registrar uso do bot:', e);
    }
}

/* ------------------------------------------------------------------ nomes */
const nomes = new Map(); // id -> { nome, avatar, exp }
/** Último nome e foto vistos de cada pessoa, guardados no banco: a foto aparece mesmo se o Discord não responder. */
function cacheDb() {
    const d = (0, database_1.getDb)();
    d.exec(`CREATE TABLE IF NOT EXISTS pessoas_cache (user_id TEXT PRIMARY KEY, nome TEXT, avatar TEXT, atualizado_em TEXT NOT NULL DEFAULT (datetime('now')))`);
    return d;
}
function guardarPessoa(id, nome, avatar) {
    nomes.set(id, { nome, avatar, exp: Date.now() + 30 * 60 * 1000 });
    try {
        cacheDb().prepare(`INSERT INTO pessoas_cache (user_id, nome, avatar) VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET nome = excluded.nome, avatar = excluded.avatar, atualizado_em = datetime('now')`).run(id, nome, avatar);
    }
    catch { /* cache é extra */ }
}
const fotoDe = (x) => x.displayAvatarURL({ size: 64, extension: 'png', forceStatic: false });
async function resolverPessoas(ids, tamanho = 64) {
    ids = [...new Set(ids.filter(Boolean))];
    const client = (0, discord_client_1.getHttpDiscordClient)();
    const guildId = config_1.env.discordGuildId;
    const guild = client?.isReady?.() && guildId ? client.guilds.cache.get(guildId) ?? (await client.guilds.fetch(guildId).catch(() => null)) : null;
    let faltam = ids.filter((id) => !(nomes.get(id)?.exp > Date.now()));
    if (guild && faltam.length) {
        // Em lotes de 100 (limite do Discord por pedido).
        for (let i = 0; i < faltam.length; i += 100) {
            try {
                const membros = await guild.members.fetch({ user: faltam.slice(i, i + 100), time: 8000 });
                for (const m of membros.values())
                    guardarPessoa(m.id, m.displayName, fotoDe(m));
            }
            catch (e) {
                logger_1.log.warn('Estatísticas: falha ao buscar membros:', e?.message ?? e);
            }
        }
        faltam = faltam.filter((id) => !(nomes.get(id)?.exp > Date.now()));
    }
    // Quem saiu do servidor (ou se o servidor não respondeu): busca o usuário do Discord direto.
    if (client?.isReady?.() && faltam.length) {
        for (const id of faltam.slice(0, 60)) {
            try {
                const u = await client.users.fetch(id);
                guardarPessoa(id, u.globalName ?? u.username, fotoDe(u));
            }
            catch { /* fica com o que estiver guardado */ }
        }
    }
    // O que o Discord não respondeu vem do último registro guardado no banco.
    let guardados = new Map();
    try {
        const sem = ids.filter((id) => !(nomes.get(id)?.exp > Date.now()));
        if (sem.length) {
            const ph = sem.map(() => '?').join(',');
            guardados = new Map(cacheDb().prepare(`SELECT user_id, nome, avatar FROM pessoas_cache WHERE user_id IN (${ph})`).all(...sem).map((r) => [r.user_id, r]));
        }
    }
    catch { /* sem cache */ }
    // Quem deixou o perfil público ganha link no site (slug); os outros aparecem só com nome e avatar.
    let slugs = new Map();
    try {
        slugs = new Map((0, database_1.getDb)().prepare(`SELECT user_id, slug FROM membro_prefs WHERE perfil_publico = 1 AND slug IS NOT NULL`).all().map((r) => [r.user_id, r.slug]));
    }
    catch { /* tabela ainda não existe */ }
    return (id, reserva) => {
        const n = nomes.get(id) ?? guardados.get(id);
        const avatar = n?.avatar ? (tamanho === 64 ? n.avatar : n.avatar.replace(/size=\d+/, `size=${tamanho}`)) : null;
        const p = { nome: n?.nome ?? reserva ?? 'Membro', avatar };
        if (slugs.has(id))
            p.slug = slugs.get(id);
        return p;
    };
}
/** Último nome que o bot guardou de alguém (quando o Discord não responde). */
function nomeReserva(id) {
    try {
        const r = (0, database_1.getDb)().prepare(`SELECT n FROM (
            SELECT discord_username AS n, 1 AS o FROM palpites WHERE discord_user_id = ? AND discord_username IS NOT NULL
            UNION ALL SELECT discord_username, 2 FROM registered_wallets WHERE discord_user_id = ? AND discord_username IS NOT NULL
            UNION ALL SELECT username, 3 FROM bingo_tickets WHERE user_id = ? AND username IS NOT NULL) ORDER BY o LIMIT 1`).get(id, id, id);
        return r?.n ?? undefined;
    }
    catch {
        return undefined;
    }
}

/* ------------------------------------------------------------------ consultas */
const DIAS_ATIVOS = 30;
function num(v) {
    return Number(v ?? 0) || 0;
}
function mesesRecentes(qtd) {
    const out = [];
    const d = new Date();
    d.setUTCDate(1);
    for (let i = qtd - 1; i >= 0; i--) {
        const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
        out.push(x.toISOString().slice(0, 7));
    }
    return out;
}
function consultar() {
    const db = (0, database_1.getDb)();
    garantirTabela(db);
    const guildId = config_1.env.discordGuildId;
    const um = (sql, ...p) => db.prepare(sql).get(...p) ?? {};
    const varios = (sql, ...p) => db.prepare(sql).all(...p);
    const desde = `date('now', '-${DIAS_ATIVOS} days')`;

    const quizzes = store_1.quizStore.getQuizzes();
    const pontos = um(`SELECT COUNT(*) AS membros, COALESCE(SUM(saldo),0) AS total FROM community_users WHERE saldo > 0`);
    const eventos = um(`SELECT COUNT(*) AS n FROM events WHERE guild_id = ? AND status = 'ended'`, guildId);
    const participacoes = um(`SELECT COUNT(*) AS n, COUNT(DISTINCT ep.user_id) AS pessoas, COALESCE(SUM(ep.message_count),0) AS mensagens
      FROM event_participants ep JOIN events e ON e.id = ep.event_id WHERE e.guild_id = ?`, guildId);
    const palpites = um(`SELECT COUNT(*) AS n, COUNT(DISTINCT discord_user_id) AS pessoas FROM palpites`);
    const rodadas = um(`SELECT COUNT(*) AS n FROM rodadas WHERE guild_id = ?`, guildId);
    const bingo = um(`SELECT (SELECT COUNT(*) FROM bingos WHERE guild_id = ?) AS jogos, (SELECT COUNT(*) FROM bingo_tickets) AS fichas`, guildId);
    const quizJogos = um(`SELECT COUNT(DISTINCT reference) AS n FROM points_ledger WHERE source IN ('quiz_participacao','quiz_top3')`);
    const carteiras = um(`SELECT COUNT(DISTINCT discord_user_id) AS n FROM registered_wallets`);
    const uso = um(`SELECT COUNT(*) AS total, COALESCE(SUM(created_at >= ${desde}),0) AS recentes, MIN(created_at) AS desde FROM bot_uso`);
    const temporada = um(`SELECT number, started_at, ends_at FROM point_seasons WHERE status = 'active' ORDER BY id DESC LIMIT 1`);

    // Ações de cada pessoa nos últimos 30 dias (palpite, evento, quiz, bingo, comando/botão).
    const acoes = `
      SELECT discord_user_id AS u, substr(criado_em,1,10) AS d FROM palpites WHERE criado_em >= ${desde}
      UNION ALL SELECT ep.user_id, substr(COALESCE(ep.clicked_button_at, ep.first_message_at, ep.created_at),1,10)
        FROM event_participants ep WHERE COALESCE(ep.clicked_button_at, ep.first_message_at, ep.created_at) >= ${desde}
      UNION ALL SELECT user_id, substr(created_at,1,10) FROM points_ledger
        WHERE source IN ('quiz_participacao','quiz_top3','bingo_ficha','aposta_palpite') AND created_at >= ${desde}
      UNION ALL SELECT user_id, substr(created_at,1,10) FROM bot_uso WHERE created_at >= ${desde}`;
    const maisAtivos = varios(`SELECT u AS id, COUNT(*) AS acoes, COUNT(DISTINCT d) AS dias FROM (${acoes})
      WHERE u IS NOT NULL GROUP BY u ORDER BY dias DESC, acoes DESC LIMIT 10`);
    const ativos30 = um(`SELECT COUNT(DISTINCT u) AS n FROM (${acoes})`);

    const topPontos = varios(`SELECT user_id AS id, saldo AS pontos FROM community_users WHERE saldo > 0 ORDER BY saldo DESC LIMIT 10`);
    const topEventos = varios(`SELECT ep.user_id AS id, COUNT(DISTINCT ep.event_id) AS eventos, COALESCE(SUM(ep.message_count),0) AS mensagens
      FROM event_participants ep JOIN events e ON e.id = ep.event_id WHERE e.guild_id = ?
      GROUP BY ep.user_id ORDER BY eventos DESC, mensagens DESC LIMIT 10`, guildId);
    const topPalpites = varios(`SELECT p.discord_user_id AS id, MAX(p.discord_username) AS reserva, COUNT(*) AS palpites,
        COALESCE(SUM(p.pontos),0) AS pontos,
        COALESCE(SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante),0) AS exatos
      FROM palpites p
      LEFT JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      GROUP BY p.discord_user_id ORDER BY pontos DESC, exatos DESC, palpites DESC LIMIT 10`);
    const topQuiz = varios(`SELECT user_id AS id, SUM(source = 'quiz_participacao') AS participacoes, SUM(source = 'quiz_top3') AS podios,
        COALESCE(SUM(delta),0) AS pontos
      FROM points_ledger WHERE source IN ('quiz_participacao','quiz_top3')
      GROUP BY user_id ORDER BY podios DESC, participacoes DESC LIMIT 10`);

    const meses = mesesRecentes(6);
    const porMes = (sql, ...p) => new Map(varios(sql, ...p).map((r) => [r.m, num(r.n)]));
    const mPalpites = porMes(`SELECT substr(criado_em,1,7) AS m, COUNT(*) AS n FROM palpites GROUP BY m`);
    const mEventos = porMes(`SELECT substr(started_at,1,7) AS m, COUNT(*) AS n FROM events WHERE guild_id = ? AND status = 'ended' GROUP BY m`, guildId);
    const mPart = porMes(`SELECT substr(e.started_at,1,7) AS m, COUNT(*) AS n FROM event_participants ep JOIN events e ON e.id = ep.event_id
      WHERE e.guild_id = ? GROUP BY m`, guildId);
    const mUso = porMes(`SELECT substr(created_at,1,7) AS m, COUNT(*) AS n FROM bot_uso GROUP BY m`);
    const mAtivos = porMes(`SELECT m, COUNT(DISTINCT u) AS n FROM (
        SELECT substr(criado_em,1,7) AS m, discord_user_id AS u FROM palpites
        UNION ALL SELECT substr(e.started_at,1,7), ep.user_id FROM event_participants ep JOIN events e ON e.id = ep.event_id
        UNION ALL SELECT substr(created_at,1,7), user_id FROM points_ledger WHERE source IN ('quiz_participacao','bingo_ficha')
        UNION ALL SELECT substr(created_at,1,7), user_id FROM bot_uso
      ) GROUP BY m`);
    const mensal = meses.map((m) => ({
        mes: m,
        palpites: mPalpites.get(m) ?? 0,
        eventos: mEventos.get(m) ?? 0,
        participacoes: mPart.get(m) ?? 0,
        usos: mUso.get(m) ?? 0,
        ativos: mAtivos.get(m) ?? 0,
    }));

    const comandos = varios(`SELECT nome, COUNT(*) AS n FROM bot_uso WHERE tipo = 'comando' AND created_at >= ${desde}
      GROUP BY nome ORDER BY n DESC LIMIT 10`).map((r) => ({ nome: r.nome, usos: num(r.n) }));
    const diasUso = varios(`SELECT substr(created_at,1,10) AS d, COUNT(*) AS n FROM bot_uso WHERE created_at >= date('now','-13 days') GROUP BY d`);
    const mapaDias = new Map(diasUso.map((r) => [r.d, num(r.n)]));
    const ultimosDias = [];
    for (let i = 13; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
        ultimosDias.push({ dia: d, usos: mapaDias.get(d) ?? 0 });
    }
    // Hora do dia em que mais se usa o bot (horário de Brasília, UTC-3).
    const horas = varios(`SELECT CAST(strftime('%H', created_at, '-3 hours') AS INTEGER) AS h, COUNT(*) AS n FROM bot_uso
      WHERE created_at >= ${desde} GROUP BY h`);
    const porHora = Array.from({ length: 24 }, (_, h) => num(horas.find((r) => r.h === h)?.n));

    return {
        totais: {
            membrosComPontos: num(pontos.membros),
            pontosEmJogo: num(pontos.total),
            ativos30: num(ativos30.n),
            eventos: num(eventos.n),
            participacoes: num(participacoes.n),
            pessoasEmEventos: num(participacoes.pessoas),
            mensagensEmEventos: num(participacoes.mensagens),
            palpites: num(palpites.n),
            palpiteiros: num(palpites.pessoas),
            rodadas: num(rodadas.n),
            quizzes: quizzes.length,
            perguntas: quizzes.reduce((s, q) => s + (q.perguntas?.length ?? 0), 0),
            quizzesJogados: num(quizJogos.n),
            bingos: num(bingo.jogos),
            fichasBingo: num(bingo.fichas),
            carteiras: num(carteiras.n),
            usos: num(uso.total),
            usos30: num(uso.recentes),
            usoDesde: uso.desde ?? null,
        },
        temporada: temporada.number ? { numero: temporada.number, inicio: temporada.started_at, fim: temporada.ends_at } : null,
        brutos: { maisAtivos, topPontos, topEventos, topPalpites, topQuiz },
        mensal,
        comandos,
        ultimosDias,
        porHora,
    };
}

let cache = null;
function limparCacheEstatisticas() {
    cache = null;
}
/** Monta o pacote completo (cache de 5 minutos). */
async function montarEstatisticas() {
    if (cache && cache.exp > Date.now())
        return cache.dados;
    const c = consultar();
    const ids = [...new Set(Object.values(c.brutos).flat().map((r) => r.id))];
    const pessoa = await resolverPessoas(ids);
    // Reserva quando o Discord não responde: último nome que o bot guardou dessa pessoa.
    const reservas = new Map();
    try {
        const db = (0, database_1.getDb)();
        for (const r of db.prepare(`SELECT discord_user_id AS id, discord_username AS n FROM registered_wallets WHERE discord_username IS NOT NULL
            UNION ALL SELECT user_id, username FROM bingo_tickets WHERE username IS NOT NULL
            UNION ALL SELECT discord_user_id, discord_username FROM palpites WHERE discord_username IS NOT NULL`).all())
            reservas.set(r.id, r.n);
    }
    catch { /* sem reserva */ }
    const comPessoa = (lista, campos) => lista.map((r) => ({ ...pessoa(r.id, r.reserva ?? reservas.get(r.id)),...Object.fromEntries(campos.map((k) => [k, num(r[k])])) }));
    const dados = {
        ok: true,
        geradoEm: new Date().toISOString(),
        diasAtivos: DIAS_ATIVOS,
        totais: c.totais,
        temporada: c.temporada,
        maisAtivos: comPessoa(c.brutos.maisAtivos, ['dias', 'acoes']),
        topPontos: comPessoa(c.brutos.topPontos, ['pontos']),
        topEventos: comPessoa(c.brutos.topEventos, ['eventos', 'mensagens']),
        topPalpites: comPessoa(c.brutos.topPalpites, ['pontos', 'exatos', 'palpites']),
        topQuiz: comPessoa(c.brutos.topQuiz, ['podios', 'participacoes', 'pontos']),
        mensal: c.mensal,
        comandos: c.comandos,
        ultimosDias: c.ultimosDias,
        porHora: c.porHora,
    };
    cache = { dados, exp: Date.now() + 5 * 60 * 1000 };
    return dados;
}
