"use strict";
/**
 * Análises de palpite: números por time, comparação entre dois membros e retrospectiva da temporada.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const C = require("./comunidade");

const num = (v) => Number(v ?? 0) || 0;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const sinal = (a, b) => Math.sign(num(a) - num(b));

/** Palpites conferidos de uma pessoa, com o resultado do jogo. */
function palpitesConferidos(userId, desde) {
    return C.db().prepare(`SELECT p.rodada_id, p.partida_id, p.palpite_mandante AS pm, p.palpite_visitante AS pv, p.pontos, p.criado_em,
        pr.time_mandante AS tm, pr.time_visitante AS tv, pr.placar_mandante AS rm, pr.placar_visitante AS rv, r.numero_rodada AS numero
      FROM palpites p JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      JOIN rodadas r ON r.id = p.rodada_id
      WHERE p.discord_user_id = ? AND r.guild_id = ? AND pr.processada = 1 AND pr.placar_mandante IS NOT NULL ${desde ? 'AND p.criado_em >= ?' : ''}`)
        .all(userId, config_1.env.discordGuildId, ...(desde ? [desde] : []));
}
/** Como a pessoa se sai nos jogos de cada time (acerto de resultado, placares exatos, pontos). */
function numerosPorTime(userId) {
    const times = new Map();
    for (const p of palpitesConferidos(userId)) {
        const acertou = sinal(p.pm, p.pv) === sinal(p.rm, p.rv);
        const exato = num(p.pm) === num(p.rm) && num(p.pv) === num(p.rv);
        for (const t of [p.tm, p.tv]) {
            const x = times.get(t) ?? { time: t, jogos: 0, acertos: 0, exatos: 0, pontos: 0 };
            x.jogos++;
            x.acertos += acertou ? 1 : 0;
            x.exatos += exato ? 1 : 0;
            x.pontos += num(p.pontos);
            times.set(t, x);
        }
    }
    const lista = [...times.values()].map((x) => ({ ...x, aproveitamento: pct(x.acertos, x.jogos) }))
        .sort((a, b) => b.jogos - a.jogos || b.aproveitamento - a.aproveitamento);
    const validos = lista.filter((x) => x.jogos >= 3);
    const porApr = [...validos].sort((a, b) => b.aproveitamento - a.aproveitamento || b.jogos - a.jogos);
    return {
        total: lista.reduce((s, x) => s + x.jogos, 0) / 2,
        times: lista,
        melhor: porApr[0] ?? null,
        pior: porApr.length > 1 ? porApr[porApr.length - 1] : null,
    };
}
/** Cara a cara entre duas pessoas: rodadas que os dois jogaram, palpites iguais e duelos entre eles. */
function comparar(a, b) {
    const d = C.db();
    const porRodada = (u) => new Map(d.prepare(`SELECT p.rodada_id AS r, r.numero_rodada AS n, COALESCE(SUM(p.pontos),0) AS pts
      FROM palpites p JOIN rodadas r ON r.id = p.rodada_id WHERE p.discord_user_id = ? AND r.guild_id = ? AND r.status = 'finalizada' GROUP BY 1`)
        .all(u, config_1.env.discordGuildId).map((x) => [x.r, { numero: num(x.n), pontos: num(x.pts) }]));
    const ra = porRodada(a);
    const rb = porRodada(b);
    const rodadas = [...ra.keys()].filter((r) => rb.has(r)).sort((x, y) => x - y)
        .map((r) => ({ numero: ra.get(r).numero, a: ra.get(r).pontos, b: rb.get(r).pontos }));
    const placar = { a: rodadas.filter((r) => r.a > r.b).length, b: rodadas.filter((r) => r.b > r.a).length, empates: rodadas.filter((r) => r.a === r.b).length };
    const iguais = num(d.prepare(`SELECT COUNT(*) AS n FROM palpites x JOIN palpites y ON y.rodada_id = x.rodada_id AND y.partida_id = x.partida_id
      WHERE x.discord_user_id = ? AND y.discord_user_id = ? AND x.palpite_mandante = y.palpite_mandante AND x.palpite_visitante = y.palpite_visitante`).get(a, b)?.n);
    const emComum = num(d.prepare(`SELECT COUNT(*) AS n FROM palpites x JOIN palpites y ON y.rodada_id = x.rodada_id AND y.partida_id = x.partida_id
      WHERE x.discord_user_id = ? AND y.discord_user_id = ?`).get(a, b)?.n);
    const duelos = d.prepare(`SELECT vencedor_id, valor FROM duelos WHERE status = 'finalizado'
      AND ((desafiante_id = ? AND desafiado_id = ?) OR (desafiante_id = ? AND desafiado_id = ?))`).all(a, b, b, a);
    const ma = C.metricas(a);
    const mb = C.metricas(b);
    const lado = (m) => ({ pontosPalpites: m.pontosPalpites, palpites: m.palpites, exatos: m.exatos, posicao: m.posicao ?? null, aproveitamento: pct(m.exatos, m.palpites) });
    return {
        rodadas: rodadas.slice(-12),
        totalRodadas: rodadas.length,
        placar,
        pontosJuntos: { a: rodadas.reduce((s, r) => s + r.a, 0), b: rodadas.reduce((s, r) => s + r.b, 0) },
        palpitesIguais: iguais,
        jogosEmComum: emComum,
        duelos: { total: duelos.length, a: duelos.filter((x) => x.vencedor_id === a).length, b: duelos.filter((x) => x.vencedor_id === b).length },
        a: lado(ma),
        b: lado(mb),
    };
}
/** Retrospectiva da temporada ativa (ou de todo o histórico, se não houver temporada). */
function retrospectiva(userId) {
    const d = C.db();
    const t = d.prepare(`SELECT id, number, started_at, ends_at FROM point_seasons WHERE status = 'active' ORDER BY id DESC LIMIT 1`).get();
    const desde = t?.started_at ?? null;
    const lista = palpitesConferidos(userId, desde);
    if (!lista.length)
        return { temporada: t ? num(t.number) : null, vazio: true };
    const contar = (f) => {
        const m = new Map();
        for (const x of lista) {
            for (const k of [].concat(f(x))) m.set(k, (m.get(k) ?? 0) + 1);
        }
        return [...m].sort((a, b) => b[1] - a[1]);
    };
    const exatos = lista.filter((p) => num(p.pm) === num(p.rm) && num(p.pv) === num(p.rv));
    const acertos = lista.filter((p) => sinal(p.pm, p.pv) === sinal(p.rm, p.rv));
    const porRodada = new Map();
    for (const p of lista)
        porRodada.set(p.numero, (porRodada.get(p.numero) ?? 0) + num(p.pontos));
    const melhorRodada = [...porRodada].sort((a, b) => b[1] - a[1])[0];
    const placarFav = contar((p) => `${p.pm}x${p.pv}`)[0];
    const timeFav = contar((p) => [p.tm, p.tv])[0];
    // Zebra: placar exato num jogo em que pouca gente acertou o resultado.
    let zebra = null;
    for (const p of exatos) {
        const tot = d.prepare(`SELECT COUNT(*) AS n, SUM((palpite_mandante > palpite_visitante) - (palpite_mandante < palpite_visitante) = ?) AS ok FROM palpites WHERE rodada_id = ? AND partida_id = ?`)
            .get(sinal(p.rm, p.rv), p.rodada_id, p.partida_id);
        const share = pct(num(tot?.ok), num(tot?.n));
        if (num(tot?.n) >= 5 && (!zebra || share < zebra.pct))
            zebra = { jogo: `${p.tm} ${p.rm} x ${p.rv} ${p.tv}`, pct: share, rodada: num(p.numero) };
    }
    // Média da comunidade por palpite, para comparar.
    const media = d.prepare(`SELECT AVG(p.pontos) AS m FROM palpites p JOIN partidas_rodada pr ON pr.rodada_id = p.rodada_id AND pr.partida_id = p.partida_id
      WHERE pr.processada = 1 ${desde ? 'AND p.criado_em >= ?' : ''}`).get(...(desde ? [desde] : []));
    const minhaMedia = lista.reduce((s, p) => s + num(p.pontos), 0) / lista.length;
    const conquistas = num(d.prepare(`SELECT COUNT(*) AS n FROM conquistas_membro WHERE user_id = ? ${desde ? 'AND obtida_em >= ?' : ''}`).get(userId, ...(desde ? [desde.replace('T', ' ').slice(0, 19)] : []))?.n);
    let reis = 0;
    try {
        reis = num(d.prepare(`SELECT COUNT(*) AS n FROM reis_rodada WHERE user_id = ? ${desde ? 'AND coroado_em >= ?' : ''}`).get(userId, ...(desde ? [desde.replace('T', ' ').slice(0, 19)] : []))?.n);
    }
    catch { /* sem tabela ainda */ }
    const duelos = d.prepare(`SELECT SUM(status = 'finalizado') AS j, SUM(vencedor_id = ?) AS v FROM duelos WHERE (desafiante_id = ? OR desafiado_id = ?) ${desde ? 'AND criado_em >= ?' : ''}`)
        .get(userId, userId, userId, ...(desde ? [desde.replace('T', ' ').slice(0, 19)] : []));
    const m = C.metricas(userId);
    return {
        temporada: t ? num(t.number) : null,
        inicio: desde,
        palpites: lista.length,
        rodadas: porRodada.size,
        pontos: lista.reduce((s, p) => s + num(p.pontos), 0),
        exatos: exatos.length,
        aproveitamento: pct(acertos.length, lista.length),
        melhorRodada: melhorRodada ? { numero: num(melhorRodada[0]), pontos: melhorRodada[1] } : null,
        placarFavorito: placarFav ? { placar: placarFav[0], vezes: placarFav[1] } : null,
        timeMaisPalpitado: timeFav ? { time: timeFav[0], vezes: timeFav[1] } : null,
        zebra,
        mediaPorPalpite: Math.round(minhaMedia * 10) / 10,
        mediaComunidade: Math.round(num(media?.m) * 10) / 10,
        conquistas,
        vezesRei: reis,
        duelos: { jogados: num(duelos?.j), vencidos: num(duelos?.v) },
        posicao: m.posicao ?? null,
        sequencia: m.melhorSequencia,
    };
}
Object.assign(exports, { numerosPorTime, comparar, retrospectiva });
