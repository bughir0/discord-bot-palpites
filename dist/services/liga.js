"use strict";
/**
 * Palpito público: uma liga global jogada em vários servidores.
 *
 * - O servidor oficial (DISCORD_GUILD_ID) é o "dono" da liga: as rodadas, os palpites, os rankings,
 *   as regras de pontuação, CHZ e a configuração dos prêmios ficam nele.
 * - Os outros servidores recebem a mensagem da rodada no canal deles e jogam a mesma liga. Cada um
 *   configura os próprios canais e cargos (/servidor) e usa eventos, quiz, bingo, loja e tickets.
 * - Pontos criados pela equipe de um servidor (eventos, quiz, relâmpago, prêmio de bingo) só valem na
 *   liga se o servidor for PARCEIRO (aprovado pela equipe oficial com /parceiros). Assim ninguém cria
 *   pontos à vontade adicionando o bot no próprio servidor.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const node_async_hooks_1 = require("node:async_hooks");
const config_1 = require("../config");
const database_1 = require("../db/database");
const logger_1 = require("../utils/logger");

const ligaId = () => config_1.env.discordGuildId;
const ehOficial = (guildId) => !!guildId && guildId === ligaId();
Object.assign(exports, { ligaId, ehOficial });

let pronto = false;
function db() {
    const d = (0, database_1.getDb)();
    if (!pronto) {
        d.exec(`
      CREATE TABLE IF NOT EXISTS servidores (
        guild_id TEXT PRIMARY KEY, nome TEXT, parceiro INTEGER NOT NULL DEFAULT 0,
        canal_anuncios_id TEXT, canal_ao_vivo_id TEXT, cargo_rei_id TEXT,
        ativo INTEGER NOT NULL DEFAULT 1, membros INTEGER, entrou_em TEXT NOT NULL DEFAULT (datetime('now')), saiu_em TEXT);
      CREATE TABLE IF NOT EXISTS rodada_publicacoes (
        rodada_id INTEGER NOT NULL, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL, message_id TEXT NOT NULL,
        fechada INTEGER NOT NULL DEFAULT 0, publicada_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (rodada_id, guild_id));
      CREATE TABLE IF NOT EXISTS resultado_publicacoes (
        rodada_id INTEGER NOT NULL, guild_id TEXT NOT NULL, publicada_em TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (rodada_id, guild_id));
    `);
        pronto = true;
    }
    return d;
}
exports.db = db;

/* ---------------------------------------------------------------- servidores */
function registrarServidor(guild) {
    db().prepare(`INSERT INTO servidores (guild_id, nome, membros) VALUES (?, ?, ?)
      ON CONFLICT(guild_id) DO UPDATE SET nome = excluded.nome, membros = excluded.membros, ativo = 1, saiu_em = NULL`)
        .run(guild.id, String(guild.name ?? '').slice(0, 100), guild.memberCount ?? null);
}
function sairServidor(guildId) {
    db().prepare(`UPDATE servidores SET ativo = 0, saiu_em = datetime('now') WHERE guild_id = ?`).run(guildId);
}
function getServidor(guildId) {
    return db().prepare(`SELECT * FROM servidores WHERE guild_id = ?`).get(guildId) ?? { guild_id: guildId, parceiro: 0, ativo: 1 };
}
const CAMPOS_SERVIDOR = new Set(['canal_anuncios_id', 'canal_ao_vivo_id', 'cargo_rei_id', 'parceiro', 'nome']);
function setServidor(guildId, campos) {
    db().prepare(`INSERT OR IGNORE INTO servidores (guild_id) VALUES (?)`).run(guildId);
    for (const [k, v] of Object.entries(campos))
        if (CAMPOS_SERVIDOR.has(k) && v !== undefined)
            db().prepare(`UPDATE servidores SET ${k} = ? WHERE guild_id = ?`).run(v, guildId);
    return getServidor(guildId);
}
function servidoresAtivos() {
    return db().prepare(`SELECT * FROM servidores WHERE ativo = 1 ORDER BY entrou_em`).all();
}
/** Pontos dados pela equipe deste servidor valem na liga? */
function autorizadoPontos(guildId) {
    if (!guildId)
        return true;
    return ehOficial(guildId) || Number(getServidor(guildId).parceiro) === 1;
}
/**
 * Canais onde sair os anúncios da liga (rei da rodada, divisões, copa, resumo semanal):
 * o canal do resumo do servidor oficial e o canal de anúncios de cada outro servidor ativo.
 */
function canaisAnuncio() {
    const lista = [];
    try {
        const c = db().prepare(`SELECT canal_resumo_id FROM comunidade_config WHERE guild_id = ?`).get(ligaId());
        if (c?.canal_resumo_id)
            lista.push({ guildId: ligaId(), canal: c.canal_resumo_id });
    }
    catch { /* sem tabela ainda */ }
    for (const s of servidoresAtivos())
        if (!ehOficial(s.guild_id) && s.canal_anuncios_id)
            lista.push({ guildId: s.guild_id, canal: s.canal_anuncios_id });
    return lista;
}
function canaisAoVivo(canalOficial) {
    const lista = canalOficial ? [canalOficial] : [];
    for (const s of servidoresAtivos())
        if (!ehOficial(s.guild_id) && s.canal_ao_vivo_id)
            lista.push(s.canal_ao_vivo_id);
    return lista;
}
/** Manda o mesmo conteúdo em vários canais; falha num canal não para os outros. */
async function enviarEmTodos(client, canais, payload) {
    let ok = 0;
    for (const id of [...new Set(canais)]) {
        try {
            const ch = await client.channels.fetch(id);
            if (ch?.isSendable?.()) {
                await ch.send(payload);
                ok++;
            }
        }
        catch (e) {
            logger_1.log.warn(`liga: não consegui mandar no canal ${id}:`, e?.message ?? e);
        }
    }
    return ok;
}
/** Quais desses usuários são membros do servidor (consulta em lotes de 100). */
async function membrosPresentes(guild, ids) {
    const presentes = new Set();
    if (!guild)
        return presentes;
    const unicos = [...new Set(ids.filter(Boolean))];
    for (let i = 0; i < unicos.length; i += 100) {
        try {
            const lote = await guild.members.fetch({ user: unicos.slice(i, i + 100), time: 10_000 });
            for (const id of lote.keys())
                presentes.add(id);
        }
        catch (e) {
            logger_1.log.warn('liga: não consegui buscar membros:', e?.message ?? e);
        }
    }
    return presentes;
}
Object.assign(exports, { membrosPresentes, registrarServidor, sairServidor, getServidor, setServidor, servidoresAtivos, autorizadoPontos, canaisAnuncio, canaisAoVivo, enviarEmTodos });

/* ---------------------------------------------------------------- contexto da interação */
/** Guarda o servidor da interação em andamento (para a trava de pontos em addSaldo). */
const contexto = new node_async_hooks_1.AsyncLocalStorage();
function comContexto(guildId, fn) {
    return contexto.run({ guildId: guildId ?? null }, fn);
}
function guildDoContexto() {
    return contexto.getStore()?.guildId ?? null;
}
/** Origens de pontos criadas pela equipe de um servidor (precisam de servidor parceiro). */
const FONTES_DA_EQUIPE = new Set(['admin', 'admin_evento', 'evento', 'quiz_participacao', 'quiz_top3', 'relampago', 'bingo_premio', 'bonus_admin', 'admin_multiplo']);
/** true se o crédito pode acontecer; false se deve ser ignorado (servidor não parceiro). */
function creditoPermitido(source) {
    const g = guildDoContexto();
    if (!g || !FONTES_DA_EQUIPE.has(String(source)) || autorizadoPontos(g))
        return true;
    logger_1.log.once(`liga-credito-${g}`, 3600_000, 'warn', `Servidor ${g} não é parceiro: crédito de pontos (${source}) ignorado.`);
    return false;
}
Object.assign(exports, { comContexto, guildDoContexto, creditoPermitido, FONTES_DA_EQUIPE });

/* ---------------------------------------------------------------- travas por comando */
const SO_OFICIAL = new Set(['abrir-rodada', 'reenviar-rodada', 'fechar-rodada', 'reabrir-rodada', 'resultado', 'adicionar-pontos', 'remover-pontos',
    'adicionar-pontos-multiplos', 'adicionar-pontos-cargo', 'setup-wallets', 'admin-wallets', 'chz', 'season-resetar', 'economia',
    'relatorio-mes', 'equipe', 'config-jogos', 'parceiros']);
/** Comandos registrados só no servidor oficial (os outros servidores não veem). */
const COMANDOS_DO_OFICIAL = new Set([...SO_OFICIAL]);
exports.COMANDOS_DO_OFICIAL = COMANDOS_DO_OFICIAL;
const SUB_SO_OFICIAL = {
    config: new Set(['pontuacao', 'auto-verificar', 'auto-abrir-rodada', 'season', 'pimentinhas']),
    copa: new Set(['criar', 'iniciar', 'cancelar']),
    'bolao-temporada': new Set(['abrir', 'fechar', 'resultado', 'premios']),
    'comunidade-config': new Set(['bonus-sequencia']),
};
const PRECISA_PARCEIRO = new Set(['relampago']);
const SUB_PRECISA_PARCEIRO = { bingo: new Set(['iniciar']) };
const MSG_OFICIAL = 'Isso vale para a liga inteira do Palpito, então só a equipe do **servidor oficial** pode fazer.';
const MSG_CHZ = 'As apostas em **CHZ/Fan Token** funcionam só no servidor oficial do Palpito. Aqui você joga no Grátis e no Pimentinhas.';
const MSG_PARCEIRO = 'Este servidor ainda não é **parceiro** do Palpito, então relâmpagos e bingos com prêmio não podem dar pontos da liga daqui. A equipe do Palpito aprova parceiros pelo servidor oficial.';
/** Mensagem de bloqueio para a interação, ou null se pode seguir. */
function bloqueio(i) {
    const g = i.guildId;
    if (!g)
        return null;
    if (i.isChatInputCommand?.()) {
        const nome = i.commandName;
        let sub = null;
        try {
            sub = i.options.getSubcommand(false);
        }
        catch { /* sem subcomando */ }
        if (!ehOficial(g)) {
            if (nome === 'chz' || nome === 'setup-wallets' || nome === 'admin-wallets')
                return MSG_CHZ;
            if (SO_OFICIAL.has(nome) || (sub && SUB_SO_OFICIAL[nome]?.has(sub)))
                return MSG_OFICIAL;
            if (!autorizadoPontos(g) && (PRECISA_PARCEIRO.has(nome) || (sub && SUB_PRECISA_PARCEIRO[nome]?.has(sub))))
                return MSG_PARCEIRO;
        }
        return null;
    }
    const id = typeof i.customId === 'string' ? i.customId : '';
    if (!ehOficial(g) && /^(apostar-chz|select-aposta-chz|modal-aposta-chz|chz):/.test(id))
        return MSG_CHZ;
    return null;
}
Object.assign(exports, { bloqueio, MSG_OFICIAL, MSG_CHZ, MSG_PARCEIRO });
