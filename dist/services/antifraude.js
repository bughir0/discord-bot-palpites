"use strict";
/**
 * Proteção contra contas falsas e passagem de pontos: regras para duelos e indicações e alertas para
 * a equipe (transferências grandes entre as mesmas pessoas, duelos sempre ganhos pelo mesmo lado,
 * muitas indicações de uma vez). Não bloqueia transferências: só avisa.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const C = require("./comunidade");
const V = require("./visuais");

const num = (v) => Number(v ?? 0) || 0;
const fmt = (n) => Number(n ?? 0).toLocaleString('pt-BR');
/** Quando a conta do Discord foi criada (pelo próprio ID). */
function criadaEm(userId) {
    try {
        return Number((BigInt(userId) >> 22n) + 1420070400000n);
    }
    catch {
        return Date.now();
    }
}
function idadeDias(userId) {
    return (Date.now() - criadaEm(userId)) / 86400_000;
}
/** Regras extras do duelo. Devolve a mensagem de erro ou null. */
function checarDuelo(desafiante, desafiado) {
    const min = V.opcaoNum('duelo_idade_conta_dias');
    if (min > 0 && (idadeDias(desafiante) < min || idadeDias(desafiado) < min))
        return `Duelos só valem entre contas do Discord com mais de ${min} dias.`;
    const max = V.opcaoNum('duelo_max_dupla');
    if (max > 0) {
        const n = num(C.db().prepare(`SELECT COUNT(*) AS n FROM duelos WHERE status IN ('pendente','aceito','finalizado') AND criado_em >= datetime('now','-30 days')
          AND ((desafiante_id = ? AND desafiado_id = ?) OR (desafiante_id = ? AND desafiado_id = ?))`).get(desafiante, desafiado, desafiado, desafiante)?.n);
        if (n >= max)
            return `Vocês dois já fizeram ${n} duelos nos últimos 30 dias (limite: ${max}). Desafie outra pessoa.`;
    }
    return null;
}
/** Regra extra da indicação: quem indica também precisa de conta antiga e de já ter palpitado. */
function checarIndicacao(padrinho) {
    if (idadeDias(padrinho) < 30)
        return 'A conta de quem te convidou precisa ter pelo menos 30 dias.';
    if (!C.db().prepare(`SELECT 1 FROM palpites WHERE discord_user_id = ? LIMIT 1`).get(padrinho))
        return 'Quem te convidou ainda não palpitou no Palpito. A indicação vale quando a pessoa já joga.';
    return null;
}
/**
 * Alertas novos para a equipe. `primeiraVez(chave)` evita repetir o mesmo alerta.
 */
function verificarSuspeitas(primeiraVez) {
    const d = C.db();
    const alertas = [];
    const limite = V.opcaoNum('alerta_transferencia');
    const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    if (limite > 0) {
        const pares = d.prepare(`SELECT user_id AS para, reference AS de, SUM(delta) AS total, COUNT(*) AS vezes FROM points_ledger
          WHERE source = 'transferencia' AND delta > 0 AND created_at >= datetime('now','-1 day') GROUP BY 1, 2 HAVING total >= ?`).all(limite);
        for (const p of pares) {
            if (primeiraVez(`af:transf:${p.de}:${p.para}:${hoje}`))
                alertas.push(`💸 **Transferências altas:** <@${p.de}> mandou **${fmt(p.total)} pts** para <@${p.para}> em ${p.vezes} envio(s) nas últimas 24h.${idadeDias(p.para) < 30 ? ' A conta que recebeu tem menos de 30 dias.' : ''}`);
        }
        const funil = d.prepare(`SELECT user_id AS para, COUNT(DISTINCT reference) AS fontes, SUM(delta) AS total FROM points_ledger
          WHERE source = 'transferencia' AND delta > 0 AND created_at >= datetime('now','-1 day') GROUP BY 1 HAVING fontes >= 4`).all();
        for (const f of funil) {
            if (primeiraVez(`af:funil:${f.para}:${hoje}`))
                alertas.push(`🧲 **Muitas fontes:** <@${f.para}> recebeu pontos de ${f.fontes} pessoas diferentes em 24h (${fmt(f.total)} pts no total).`);
        }
    }
    const duelos = d.prepare(`SELECT MIN(desafiante_id, desafiado_id) AS x, MAX(desafiante_id, desafiado_id) AS y, COUNT(*) AS n,
        COUNT(DISTINCT vencedor_id) AS lados, MAX(vencedor_id) AS v, SUM(valor) AS total
      FROM duelos WHERE status = 'finalizado' AND criado_em >= datetime('now','-30 days') GROUP BY 1, 2 HAVING n >= 3 AND lados = 1`).all();
    for (const p of duelos) {
        if (primeiraVez(`af:duelo:${p.x}:${p.y}:${p.n}`))
            alertas.push(`⚔️ **Duelos de um lado só:** <@${p.x}> e <@${p.y}> fizeram ${p.n} duelos em 30 dias e <@${p.v}> ganhou todos (${fmt(p.total)} pts em jogo).`);
    }
    try {
        const ind = d.prepare(`SELECT padrinho_id AS p, COUNT(*) AS n FROM indicacoes WHERE criado_em >= datetime('now','-1 day') GROUP BY 1 HAVING n >= 5`).all();
        for (const i of ind) {
            if (primeiraVez(`af:indic:${i.p}:${hoje}`))
                alertas.push(`🎁 **Indicações em massa:** <@${i.p}> foi indicado por ${i.n} contas nas últimas 24h. Confira se não são contas da mesma pessoa.`);
        }
    }
    catch { /* sem tabela de indicações */ }
    return alertas;
}
Object.assign(exports, { criadaEm, idadeDias, checarDuelo, checarIndicacao, verificarSuspeitas });
