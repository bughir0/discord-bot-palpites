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
/* Escolhas do dono do bot (/dono), guardadas no banco. Cache em memória: lido muitas vezes por segundo. */
let cacheDefs = null;
function defs() {
    if (cacheDefs)
        return cacheDefs;
    const d = (0, database_1.getDb)();
    d.exec(`CREATE TABLE IF NOT EXISTS liga_definicoes (k TEXT PRIMARY KEY, v TEXT)`);
    cacheDefs = Object.fromEntries(d.prepare(`SELECT k, v FROM liga_definicoes`).all().map((r) => [r.k, r.v]));
    return cacheDefs;
}
function definir(k, v) {
    const d = (0, database_1.getDb)();
    defs();
    if (v == null)
        d.prepare(`DELETE FROM liga_definicoes WHERE k = ?`).run(k);
    else
        d.prepare(`INSERT INTO liga_definicoes (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run(k, String(v));
    cacheDefs = null;
}
const oficialSalvo = () => defs().oficial ?? null;
/** Servidor onde o CHZ/Fan Token funciona (só um). Padrão: CHZ_GUILD_ID ou o servidor oficial. */
const chzId = () => defs().chz ?? process.env.CHZ_GUILD_ID ?? ligaId();
const ehChz = (guildId) => !!guildId && guildId === chzId();
/** O CHZ aparece no Discord deste servidor? (servidor do CHZ e CHZ não é "só no site") */
const chzNoDiscord = (guildId) => ehChz(guildId) && !require("./chzSite").soNoSite();
Object.assign(exports, { ligaId, ehOficial, oficialSalvo, chzId, ehChz, chzNoDiscord, definir, defs });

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
/** Comandos de CHZ/carteira: registrados e liberados só no servidor do CHZ. */
const COMANDOS_DO_CHZ = new Set(['chz', 'setup-wallets', 'admin-wallets']);
exports.COMANDOS_DO_CHZ = COMANDOS_DO_CHZ;
const SO_OFICIAL = new Set(['abrir-rodada', 'reenviar-rodada', 'fechar-rodada', 'reabrir-rodada', 'resultado', 'adicionar-pontos', 'remover-pontos',
    'adicionar-pontos-multiplos', 'adicionar-pontos-cargo', 'season-resetar', 'economia',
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
const MSG_OFICIAL = `Isso vale para a liga inteira do Palpito, então só a equipe do **[servidor oficial](${config_1.env.servidorOficialUrl})** pode fazer.`;
const MSG_CHZ = 'As apostas em **CHZ/Fan Token** funcionam só no servidor do CHZ do Palpito. Aqui você joga no Grátis e no Pimentinhas.';
const MSG_PARCEIRO = `Este servidor ainda não é **parceiro** do Palpito, então relâmpagos e bingos com prêmio não podem dar pontos da liga daqui. Peça a parceria no **[servidor oficial](${config_1.env.servidorOficialUrl})**.`;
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
        if (COMANDOS_DO_CHZ.has(nome) && !ehChz(g))
            return MSG_CHZ;
        // CHZ só no site: no Discord ficam só as ferramentas da equipe (/chz admin e /chz painel).
        if (nome === 'chz' && require("./chzSite").soNoSite()) {
            let grupo = null;
            try {
                grupo = i.options.getSubcommandGroup?.(false) ?? null;
            }
            catch { /* sem grupo */ }
            if (grupo !== 'admin' && sub !== 'painel')
                return require("./chzSite").MSG();
        }
        if (!ehOficial(g)) {
            if (SO_OFICIAL.has(nome) || (sub && SUB_SO_OFICIAL[nome]?.has(sub)))
                return MSG_OFICIAL;
            if (!autorizadoPontos(g) && (PRECISA_PARCEIRO.has(nome) || (sub && SUB_PRECISA_PARCEIRO[nome]?.has(sub))))
                return MSG_PARCEIRO;
        }
        return null;
    }
    const id = typeof i.customId === 'string' ? i.customId : '';
    if (!ehChz(g) && /^(apostar-chz|select-aposta-chz|modal-aposta-chz|chz):/.test(id))
        return MSG_CHZ;
    // CHZ só no site: botões e formulários de membro levam para o site; pagar/recusar saque (equipe) seguem.
    if (/^(apostar-chz|select-aposta-chz|modal-aposta-chz):/.test(id) || /^chz:(deposit|confirm|balance|bet|withdraw|history|confirm-modal|withdraw-modal)$/.test(id)) {
        if (require("./chzSite").soNoSite())
            return require("./chzSite").MSG();
    }
    return null;
}
Object.assign(exports, { bloqueio, MSG_OFICIAL, MSG_CHZ, MSG_PARCEIRO });

/* ---------------------------------------------------------------- trocar o servidor oficial */
/**
 * O que muda ao trocar o servidor oficial (prévia para a tela de confirmação).
 */
function previaMudanca(para) {
    const de = ligaId();
    const d = db();
    const rodadas = Number(d.prepare(`SELECT COUNT(*) AS n FROM rodadas WHERE guild_id = ?`).get(de ?? '')?.n ?? 0);
    const aberta = d.prepare(`SELECT numero_rodada FROM rodadas WHERE guild_id = ? AND status = 'aberta' ORDER BY id DESC LIMIT 1`).get(de ?? '');
    return { de, para, rodadas, rodadaAberta: aberta?.numero_rodada ?? null, chzFica: chzId() };
}
/**
 * Leva a liga para outro servidor: rodadas, regras de pontuação e configurações da liga. O servidor
 * antigo vira parceiro e continua jogando (a mensagem da rodada aberta dele passa a ser uma publicação
 * comum). O CHZ fica no servidor onde estava, a não ser que o dono escolha outro com /dono chz.
 * Canais e cargos do servidor antigo não vão junto: o novo oficial configura os seus.
 */
function moverLiga(para) {
    const de = ligaId();
    if (!para || de === para)
        throw new Error('Esse já é o servidor oficial.');
    const d = db();
    const { CAMPOS_LIGA } = require("./configService");
    const cs = require("./configService").configService;
    d.transaction(() => {
        // CHZ fica onde estava (se o dono ainda não escolheu um servidor do CHZ, fixa no oficial antigo).
        if (!defs().chz && de)
            definir('chz', de);
        if (de) {
            // Regras da liga vão para o novo oficial.
            const velho = cs.getOrCreateProprio(de);
            cs.getOrCreateProprio(para);
            for (const c of CAMPOS_LIGA)
                d.prepare(`UPDATE guild_config SET ${c} = ? WHERE guild_id = ?`).run(velho[c], para);
            // A mensagem da rodada aberta no oficial antigo vira publicação comum dele.
            for (const r of d.prepare(`SELECT * FROM rodadas WHERE guild_id = ? AND status = 'aberta' AND message_id IS NOT NULL`).all(de)) {
                d.prepare(`INSERT OR IGNORE INTO rodada_publicacoes (rodada_id, guild_id, channel_id, message_id) VALUES (?, ?, ?, ?)`).run(r.id, de, r.channel_id, r.message_id);
                d.prepare(`UPDATE rodadas SET message_id = NULL WHERE id = ?`).run(r.id);
            }
            d.prepare(`UPDATE rodadas SET guild_id = ? WHERE guild_id = ?`).run(para, de);
            // Configurações da liga (prêmios, missões, coringa, zebra...) vão junto; canais ficam com o antigo.
            try {
                const cols = d.prepare(`PRAGMA table_info(comunidade_config)`).all().map((c) => c.name).filter((c) => c !== 'guild_id');
                const linha = d.prepare(`SELECT * FROM comunidade_config WHERE guild_id = ?`).get(de);
                if (linha) {
                    const canais = new Set(['canal_resumo_id', 'canal_equipe_id', 'canal_backup_id', 'canal_ao_vivo_id']);
                    d.prepare(`INSERT OR IGNORE INTO comunidade_config (guild_id) VALUES (?)`).run(para);
                    for (const c of cols.filter((x) => !canais.has(x)))
                        d.prepare(`UPDATE comunidade_config SET ${c} = ? WHERE guild_id = ?`).run(linha[c], para);
                    // O antigo segue recebendo anúncios e gols nos mesmos canais.
                    setServidor(de, { canal_anuncios_id: linha.canal_resumo_id ?? undefined, canal_ao_vivo_id: linha.canal_ao_vivo_id ?? undefined });
                }
            }
            catch { /* sem comunidade_config */ }
            // Cargos ligados ao servidor antigo: cores ficam marcadas como dele; o cargo do rei vira o dele.
            try {
                d.prepare(`UPDATE visuais_cores SET guild_id = ? WHERE guild_id IS NULL`).run(de);
                const rei = d.prepare(`SELECT v FROM jogos_config WHERE k = 'rei_cargo_id'`).get()?.v;
                if (rei) {
                    setServidor(de, { cargo_rei_id: rei });
                    d.prepare(`UPDATE jogos_config SET v = '' WHERE k = 'rei_cargo_id'`).run();
                }
            }
            catch { /* tabelas ainda não criadas */ }
            setServidor(de, { parceiro: 1 });
        }
        definir('oficial', para);
    })();
    return { de, para };
}
function definirChz(guildId) {
    definir('chz', guildId);
}
Object.assign(exports, { previaMudanca, moverLiga, definirChz });
