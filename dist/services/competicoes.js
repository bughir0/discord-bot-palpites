"use strict";
/**
 * Divisões mensais (Série A, B e C com acesso e rebaixamento) e Copa do servidor (mata-mata decidido
 * pelos pontos de palpite de cada rodada). Só dados e regras; mensagens ficam em modules/temporada.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const node_crypto_1 = require("node:crypto");
const config_1 = require("../config");
const C = require("./comunidade");
const V = require("./visuais");
const store_1 = require("../modules/points/store");

const num = (v) => Number(v ?? 0) || 0;
let pronto = false;
function db() {
    const d = V.db();
    if (!pronto) {
        d.exec(`
      CREATE TABLE IF NOT EXISTS divisoes (mes TEXT NOT NULL, user_id TEXT NOT NULL, divisao INTEGER NOT NULL, PRIMARY KEY (mes, user_id));
      CREATE TABLE IF NOT EXISTS divisoes_fechamento (mes TEXT PRIMARY KEY, fechado_em TEXT NOT NULL DEFAULT (datetime('now')), resultado TEXT);
      CREATE TABLE IF NOT EXISTS copas (
        id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'inscricoes',
        vagas INTEGER NOT NULL, premio INTEGER NOT NULL DEFAULT 0, campeao_id TEXT, vice_id TEXT,
        criado_em TEXT NOT NULL DEFAULT (datetime('now')), encerrada_em TEXT);
      CREATE TABLE IF NOT EXISTS copa_inscritos (copa_id INTEGER NOT NULL, user_id TEXT NOT NULL, semente INTEGER,
        inscrito_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (copa_id, user_id));
      CREATE TABLE IF NOT EXISTS copa_jogos (
        copa_id INTEGER NOT NULL, fase INTEGER NOT NULL, posicao INTEGER NOT NULL, a_id TEXT, b_id TEXT, rodada_id INTEGER,
        pontos_a INTEGER, pontos_b INTEGER, exatos_a INTEGER, exatos_b INTEGER, vencedor_id TEXT,
        PRIMARY KEY (copa_id, fase, posicao));
    `);
        pronto = true;
    }
    return d;
}
exports.db = db;
const g = () => config_1.env.discordGuildId;

/* ================================================================ divisões */
const NOMES_DIV = { 1: 'Série A', 2: 'Série B', 3: 'Série C' };
const SOBEM = 3;
const CAEM = 3;
function mesBR(ms = Date.now()) {
    return new Date(ms - 3 * 3600_000).toISOString().slice(0, 7);
}
function mesAnterior(ym) {
    const [a, m] = ym.split('-').map(Number);
    return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}
function nomeMes(ym) {
    const [a, m] = ym.split('-').map(Number);
    return `${['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][m - 1]} de ${a}`;
}
/** Pontos de palpite de cada pessoa em jogos conferidos do mês (horário de Brasília). */
function pontosDoMes(ym) {
    const linhas = db().prepare(`SELECT p.discord_user_id AS u, p.pontos, pr.data_realizacao_iso AS d,
        (pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante) AS exato
      FROM palpites p JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      JOIN rodadas r ON r.id = p.rodada_id
      WHERE r.guild_id = ? AND pr.processada = 1 AND pr.data_realizacao_iso IS NOT NULL`).all(g());
    const m = new Map();
    for (const l of linhas) {
        const t = Date.parse(l.d);
        if (!Number.isFinite(t) || mesBR(t) !== ym)
            continue;
        const x = m.get(l.u) ?? { pontos: 0, exatos: 0, palpites: 0 };
        x.pontos += num(l.pontos);
        x.exatos += num(l.exato);
        x.palpites += 1;
        m.set(l.u, x);
    }
    return m;
}
/** Quem palpitou no mês (jogos de qualquer status), para colocar novatos na Série C. */
function palpiteirosDoMes(ym) {
    const linhas = db().prepare(`SELECT DISTINCT p.discord_user_id AS u, p.criado_em AS c FROM palpites p JOIN rodadas r ON r.id = p.rodada_id WHERE r.guild_id = ? AND p.criado_em >= ?`)
        .all(g(), new Date(Date.parse(`${ym}-01T03:00:00Z`) - 86400_000).toISOString());
    return new Set(linhas.filter((l) => mesBR(Date.parse(l.c)) === ym).map((l) => l.u));
}
/** Garante as divisões do mês: usa o fechamento do mês anterior ou, na primeira vez, monta pelos pontos recentes. */
function garantirMes(ym = mesBR()) {
    const d = db();
    const tam = Math.max(4, V.opcaoNum('div_tamanho'));
    const ja = num(d.prepare(`SELECT COUNT(*) AS n FROM divisoes WHERE mes = ?`).get(ym)?.n);
    const ins = d.prepare(`INSERT OR IGNORE INTO divisoes (mes, user_id, divisao) VALUES (?, ?, ?)`);
    if (!ja) {
        // Primeira vez: ordena pelos pontos dos últimos 60 dias de quem palpitou.
        const desde = new Date(Date.now() - 60 * 86400_000).toISOString();
        const base = d.prepare(`SELECT p.discord_user_id AS u, COALESCE(SUM(p.pontos),0) AS pts FROM palpites p JOIN rodadas r ON r.id = p.rodada_id
          WHERE r.guild_id = ? AND p.criado_em >= ? GROUP BY 1 ORDER BY pts DESC`).all(g(), desde);
        // Comunidade pequena: divide em três partes iguais em vez de lotar a Série A.
        const t = Math.min(tam, Math.ceil(base.length / 3));
        d.transaction(() => base.forEach((b, i) => ins.run(ym, b.u, i < t ? 1 : i < t * 2 ? 2 : 3)))();
    }
    // Novatos do mês entram na Série C.
    const novos = [...palpiteirosDoMes(ym)];
    d.transaction(() => novos.forEach((u) => ins.run(ym, u, 3)))();
}
function divisaoDe(userId, ym = mesBR()) {
    garantirMes(ym);
    return num(db().prepare(`SELECT divisao FROM divisoes WHERE mes = ? AND user_id = ?`).get(ym, userId)?.divisao) || null;
}
/** Tabela de uma divisão no mês, com zona de acesso e rebaixamento. */
function tabela(div, ym = mesBR(), pontos = pontosDoMes(ym)) {
    garantirMes(ym);
    const membros = db().prepare(`SELECT user_id FROM divisoes WHERE mes = ? AND divisao = ?`).all(ym, div).map((r) => r.user_id);
    const linhas = membros.map((u) => ({ userId: u, ...(pontos.get(u) ?? { pontos: 0, exatos: 0, palpites: 0 }) }))
        .sort((a, b) => b.pontos - a.pontos || b.exatos - a.exatos || b.palpites - a.palpites || a.userId.localeCompare(b.userId));
    const n = linhas.length;
    return linhas.map((l, i) => ({
        ...l,
        posicao: i + 1,
        zona: div > 1 && i < SOBEM && n > SOBEM ? 'sobe' : div < 3 && i >= n - CAEM && n > CAEM ? 'cai' : null,
    }));
}
function resumoDivisoes(ym = mesBR()) {
    const pontos = pontosDoMes(ym);
    return { mes: ym, nomeMes: nomeMes(ym), divisoes: [1, 2, 3].map((div) => ({ divisao: div, nome: NOMES_DIV[div], tabela: tabela(div, ym, pontos), premio: V.opcaoNum(`div_premio_${div}`) })) };
}
/**
 * Fecha o mês: campeões de cada série ganham o prêmio, 3 sobem e 3 caem, e monta o mês seguinte.
 * Quem não palpitou nada no mês sai da Série C (volta quando palpitar). Idempotente.
 */
function fecharMes(ym) {
    const d = db();
    if (d.prepare(`SELECT 1 FROM divisoes_fechamento WHERE mes = ?`).get(ym))
        return null;
    if (!num(d.prepare(`SELECT COUNT(*) AS n FROM divisoes WHERE mes = ?`).get(ym)?.n))
        return null;
    const pontos = pontosDoMes(ym);
    const tabs = { 1: tabela(1, ym, pontos), 2: tabela(2, ym, pontos), 3: tabela(3, ym, pontos) };
    const proximo = new Map();
    for (const div of [1, 2, 3]) {
        for (const l of tabs[div]) {
            let nova = div;
            if (l.zona === 'sobe')
                nova = div - 1;
            else if (l.zona === 'cai' || (l.palpites === 0 && div < 3))
                nova = div + 1;
            if (div === 3 && l.palpites === 0)
                continue;
            proximo.set(l.userId, Math.min(3, Math.max(1, nova)));
        }
    }
    const [a, m] = ym.split('-').map(Number);
    const seguinte = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
    const campeoes = [];
    d.transaction(() => {
        d.prepare(`INSERT INTO divisoes_fechamento (mes, resultado) VALUES (?, ?)`).run(ym, JSON.stringify({ campeoes: [1, 2, 3].map((div) => tabs[div][0]?.userId ?? null) }));
        d.prepare(`DELETE FROM divisoes WHERE mes = ?`).run(seguinte);
        const ins = d.prepare(`INSERT INTO divisoes (mes, user_id, divisao) VALUES (?, ?, ?)`);
        for (const [u, div] of proximo)
            ins.run(seguinte, u, div);
        for (const div of [1, 2, 3]) {
            const c = tabs[div][0];
            const premio = V.opcaoNum(`div_premio_${div}`);
            if (c && c.pontos > 0) {
                campeoes.push({ divisao: div, nome: NOMES_DIV[div], userId: c.userId, pontos: c.pontos, premio });
                if (premio > 0)
                    (0, store_1.addSaldo)(c.userId, premio, 'divisao', `divisao:${ym}:${div}`);
            }
        }
    })();
    const subiram = [...proximo].filter(([u, div]) => { const t = [1, 2, 3].find((x) => tabs[x].some((l) => l.userId === u)); return t && div < t; }).map(([u, div]) => ({ userId: u, para: NOMES_DIV[div] }));
    return { mes: ym, nomeMes: nomeMes(ym), campeoes, subiram };
}
Object.assign(exports, { NOMES_DIV, mesBR, mesAnterior, nomeMes, pontosDoMes, garantirMes, divisaoDe, tabela, resumoDivisoes, fecharMes });

/* ================================================================ Copa do servidor */
function copaAtiva() {
    return db().prepare(`SELECT * FROM copas WHERE status IN ('inscricoes','andamento') ORDER BY id DESC LIMIT 1`).get() ?? null;
}
function ultimaCopa() {
    return db().prepare(`SELECT * FROM copas WHERE status <> 'cancelada' ORDER BY id DESC LIMIT 1`).get() ?? null;
}
function inscritos(copaId) {
    return db().prepare(`SELECT * FROM copa_inscritos WHERE copa_id = ? ORDER BY inscrito_em`).all(copaId);
}
function criarCopa(nome, vagas, premio) {
    if (copaAtiva())
        throw new Error('Já existe uma copa em andamento. Encerre ou cancele antes de criar outra.');
    if (![8, 16, 32, 64].includes(vagas))
        throw new Error('As vagas precisam ser 8, 16, 32 ou 64.');
    const r = db().prepare(`INSERT INTO copas (nome, vagas, premio) VALUES (?, ?, ?)`).run(String(nome).slice(0, 60), vagas, Math.max(0, premio));
    return db().prepare(`SELECT * FROM copas WHERE id = ?`).get(r.lastInsertRowid);
}
function inscrever(userId) {
    const c = copaAtiva();
    if (!c || c.status !== 'inscricoes')
        throw new Error('Não há copa com inscrições abertas agora.');
    const n = inscritos(c.id).length;
    if (db().prepare(`SELECT 1 FROM copa_inscritos WHERE copa_id = ? AND user_id = ?`).get(c.id, userId))
        throw new Error('Você já está inscrito.');
    if (n >= c.vagas)
        throw new Error('As vagas acabaram.');
    db().prepare(`INSERT INTO copa_inscritos (copa_id, user_id) VALUES (?, ?)`).run(c.id, userId);
    return { copa: c, inscritos: n + 1 };
}
function desinscrever(userId) {
    const c = copaAtiva();
    if (!c || c.status !== 'inscricoes')
        throw new Error('As inscrições já fecharam: a copa começou.');
    if (!db().prepare(`DELETE FROM copa_inscritos WHERE copa_id = ? AND user_id = ?`).run(c.id, userId).changes)
        throw new Error('Você não estava inscrito.');
}
const NOME_FASE = (jogos) => ({ 1: 'Final', 2: 'Semifinal', 4: 'Quartas de final', 8: 'Oitavas de final', 16: '16 avos de final', 32: '32 avos de final' }[jogos] ?? `Fase de ${jogos * 2}`);
/** Sorteia o chaveamento (posições aleatórias, folgas para completar a chave) e começa a copa. */
function iniciarCopa() {
    const d = db();
    const c = copaAtiva();
    if (!c || c.status !== 'inscricoes')
        throw new Error('Não há copa com inscrições abertas.');
    const lista = inscritos(c.id).map((i) => i.user_id);
    if (lista.length < 4)
        throw new Error(`São precisos pelo menos 4 inscritos (agora: ${lista.length}).`);
    let tam = 4;
    while (tam < lista.length)
        tam *= 2;
    for (let i = lista.length - 1; i > 0; i--) {
        const j = (0, node_crypto_1.randomInt)(i + 1);
        [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    // Folgas vão para quem está nas primeiras posições (cada jogo tem no máximo uma folga).
    const folgas = tam - lista.length;
    const jogos = [];
    let k = 0;
    for (let p = 0; p < tam / 2; p++) {
        const a = lista[k++];
        const b = p < folgas ? null : lista[k++];
        jogos.push({ a, b });
    }
    d.transaction(() => {
        lista.forEach((u, i) => d.prepare(`UPDATE copa_inscritos SET semente = ? WHERE copa_id = ? AND user_id = ?`).run(i + 1, c.id, u));
        const ins = d.prepare(`INSERT INTO copa_jogos (copa_id, fase, posicao, a_id, b_id, vencedor_id) VALUES (?, 1, ?, ?, ?, ?)`);
        jogos.forEach((j, p) => ins.run(c.id, p, j.a, j.b, j.b ? null : j.a));
        d.prepare(`UPDATE copas SET status = 'andamento' WHERE id = ?`).run(c.id);
    })();
    atribuirRodada(c.id);
    return { copa: c, participantes: lista.length, tamanho: tam, folgas };
}
function cancelarCopa() {
    const c = copaAtiva();
    if (!c)
        throw new Error('Não há copa ativa.');
    db().prepare(`UPDATE copas SET status = 'cancelada', encerrada_em = datetime('now') WHERE id = ?`).run(c.id);
    return c;
}
function faseAtual(copaId) {
    return num(db().prepare(`SELECT MAX(fase) AS f FROM copa_jogos WHERE copa_id = ?`).get(copaId)?.f);
}
/** A fase sem rodada pega a rodada aberta seguinte à usada na fase anterior (se ainda aceita palpites). */
function atribuirRodada(copaId) {
    const d = db();
    const f = faseAtual(copaId);
    if (!f)
        return null;
    const semRodada = d.prepare(`SELECT 1 FROM copa_jogos WHERE copa_id = ? AND fase = ? AND rodada_id IS NULL AND b_id IS NOT NULL`).get(copaId, f);
    if (!semRodada)
        return null;
    const usada = num(d.prepare(`SELECT MAX(rodada_id) AS r FROM copa_jogos WHERE copa_id = ?`).get(copaId)?.r);
    const r = d.prepare(`SELECT * FROM rodadas WHERE guild_id = ? AND status = 'aberta' AND id > ? ORDER BY id LIMIT 1`).get(g(), usada);
    if (!r)
        return null;
    // Só vale se ainda tiver jogo sem começar, senão espera a próxima.
    const futuro = d.prepare(`SELECT 1 FROM partidas_rodada WHERE rodada_id = ? AND processada = 0`).all(r.id).length
        && d.prepare(`SELECT data_realizacao_iso AS d FROM partidas_rodada WHERE rodada_id = ?`).all(r.id).some((p) => Date.parse(p.d) > Date.now());
    if (!futuro)
        return null;
    d.prepare(`UPDATE copa_jogos SET rodada_id = ? WHERE copa_id = ? AND fase = ? AND b_id IS NOT NULL`).run(r.id, copaId, f);
    return { fase: f, rodada: r };
}
function pontosNaRodada(rodadaId, userId) {
    const r = db().prepare(`SELECT COALESCE(SUM(p.pontos),0) AS pts,
        COALESCE(SUM(pr.processada = 1 AND pr.placar_mandante = p.palpite_mandante AND pr.placar_visitante = p.palpite_visitante),0) AS ex
      FROM palpites p JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE p.rodada_id = ? AND p.discord_user_id = ?`).get(rodadaId, userId);
    return { pontos: num(r?.pts), exatos: num(r?.ex) };
}
/**
 * Avança a copa: atribui rodada à fase, decide os jogos quando a rodada termina (pontos, depois placares
 * exatos, depois a melhor semente), monta a próxima fase e paga o campeão. Devolve eventos para anunciar.
 */
function avancarCopa() {
    const d = db();
    const c = copaAtiva();
    if (!c || c.status !== 'andamento')
        return [];
    const eventos = [];
    const at = atribuirRodada(c.id);
    if (at)
        eventos.push({ tipo: 'fase_rodada', copa: c, fase: NOME_FASE(d.prepare(`SELECT COUNT(*) AS n FROM copa_jogos WHERE copa_id = ? AND fase = ?`).get(c.id, at.fase).n), rodada: at.rodada.numero_rodada });
    const f = faseAtual(c.id);
    const jogos = d.prepare(`SELECT * FROM copa_jogos WHERE copa_id = ? AND fase = ? ORDER BY posicao`).all(c.id, f);
    const rodadaId = jogos.find((j) => j.rodada_id)?.rodada_id;
    const pendentes = jogos.filter((j) => !j.vencedor_id);
    if (pendentes.length) {
        if (!rodadaId)
            return eventos;
        const r = d.prepare(`SELECT * FROM rodadas WHERE id = ?`).get(rodadaId);
        if (r?.status !== 'finalizada')
            return eventos;
        const sem = new Map(inscritos(c.id).map((i) => [i.user_id, num(i.semente)]));
        d.transaction(() => {
            for (const j of pendentes) {
                const A = pontosNaRodada(rodadaId, j.a_id);
                const B = pontosNaRodada(rodadaId, j.b_id);
                const venceA = A.pontos !== B.pontos ? A.pontos > B.pontos : A.exatos !== B.exatos ? A.exatos > B.exatos : (sem.get(j.a_id) ?? 99) <= (sem.get(j.b_id) ?? 99);
                d.prepare(`UPDATE copa_jogos SET pontos_a = ?, pontos_b = ?, exatos_a = ?, exatos_b = ?, vencedor_id = ? WHERE copa_id = ? AND fase = ? AND posicao = ?`)
                    .run(A.pontos, B.pontos, A.exatos, B.exatos, venceA ? j.a_id : j.b_id, c.id, f, j.posicao);
            }
        })();
        eventos.push({ tipo: 'fase_decidida', copa: c, fase: NOME_FASE(jogos.length), rodada: r.numero_rodada, jogos: d.prepare(`SELECT * FROM copa_jogos WHERE copa_id = ? AND fase = ? ORDER BY posicao`).all(c.id, f) });
    }
    const decididos = d.prepare(`SELECT * FROM copa_jogos WHERE copa_id = ? AND fase = ? ORDER BY posicao`).all(c.id, f);
    if (decididos.some((j) => !j.vencedor_id))
        return eventos;
    if (decididos.length === 1) {
        const j = decididos[0];
        const vice = j.vencedor_id === j.a_id ? j.b_id : j.a_id;
        d.transaction(() => {
            if (d.prepare(`UPDATE copas SET status = 'encerrada', campeao_id = ?, vice_id = ?, encerrada_em = datetime('now') WHERE id = ? AND status = 'andamento'`).run(j.vencedor_id, vice, c.id).changes && c.premio > 0)
                (0, store_1.addSaldo)(j.vencedor_id, c.premio, 'copa', `copa:${c.id}`);
        })();
        eventos.push({ tipo: 'campeao', copa: c, campeao: j.vencedor_id, vice, premio: c.premio });
        return eventos;
    }
    d.transaction(() => {
        const ins = d.prepare(`INSERT OR IGNORE INTO copa_jogos (copa_id, fase, posicao, a_id, b_id) VALUES (?, ?, ?, ?, ?)`);
        for (let p = 0; p < decididos.length / 2; p++)
            ins.run(c.id, f + 1, p, decididos[2 * p].vencedor_id, decididos[2 * p + 1].vencedor_id);
    })();
    const nova = atribuirRodada(c.id);
    eventos.push({ tipo: 'nova_fase', copa: c, fase: NOME_FASE(decididos.length / 2), rodada: nova?.rodada?.numero_rodada ?? null });
    return eventos;
}
/** Chaveamento completo para o Discord e o site. */
function chaveamento(copaId) {
    const d = db();
    const c = copaId ? d.prepare(`SELECT * FROM copas WHERE id = ?`).get(copaId) : (copaAtiva() ?? ultimaCopa());
    if (!c)
        return null;
    const jogos = d.prepare(`SELECT j.*, r.numero_rodada FROM copa_jogos j LEFT JOIN rodadas r ON r.id = j.rodada_id WHERE j.copa_id = ? ORDER BY fase, posicao`).all(c.id);
    const fases = [];
    for (const j of jogos) {
        let f = fases.find((x) => x.fase === j.fase);
        if (!f) {
            f = { fase: j.fase, jogos: [] };
            fases.push(f);
        }
        f.jogos.push(j);
    }
    for (const f of fases)
        f.nome = NOME_FASE(f.jogos.length);
    // Parciais da fase em andamento (rodada aberta ou fechada, ainda não decidida).
    for (const f of fases) {
        for (const j of f.jogos) {
            if (!j.vencedor_id && j.rodada_id) {
                j.parcialA = pontosNaRodada(j.rodada_id, j.a_id).pontos;
                j.parcialB = j.b_id ? pontosNaRodada(j.rodada_id, j.b_id).pontos : null;
            }
        }
    }
    return { copa: c, inscritos: inscritos(c.id).map((i) => i.user_id), fases };
}
function jogoAtualDe(userId) {
    const c = copaAtiva();
    if (!c || c.status !== 'andamento')
        return null;
    const f = faseAtual(c.id);
    return db().prepare(`SELECT * FROM copa_jogos WHERE copa_id = ? AND fase = ? AND (a_id = ? OR b_id = ?)`).get(c.id, f, userId, userId) ?? null;
}
Object.assign(exports, { copaAtiva, ultimaCopa, inscritos, criarCopa, inscrever, desinscrever, iniciarCopa, cancelarCopa, avancarCopa, chaveamento, jogoAtualDe, NOME_FASE, pontosNaRodada });
