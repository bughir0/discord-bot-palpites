"use strict";
/**
 * Comunidade: /perfil, /conquistas, /preferencias, /liga, /duelo, /tendencia, /relampago e /comunidade-config.
 * Rotinas: lembrete por DM antes dos jogos (só quem ativou), conquistas e bônus de sequência,
 * acerto dos duelos quando a rodada acaba, fechamento do relâmpago e o resumo semanal.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.comunidadeModule = void 0;
const discord_js_1 = require("discord.js");
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../../config");
const C = require("../../services/comunidade");
const estatisticas_1 = require("../../services/estatisticas");
const configService_1 = require("../../services/configService");
const rodadaService_1 = require("../../services/rodadaService");
const pontuacao_1 = require("../../services/pontuacao");
const store_1 = require("../points/store");
const discord_admin_1 = require("../../utils/discord-admin");
const maintenanceMode_1 = require("../../services/maintenanceMode");
const logger_1 = require("../../utils/logger");

const COR = 0xf7b731;
const VERDE = 0x2ecc71;
const CINZA = 0x5c6b63;
const MEDALHAS = ['🥇', '🥈', '🥉'];
const fmt = (n) => Number(n ?? 0).toLocaleString('pt-BR');
const esc = (s) => String(s ?? '').replace(/([*_`~|>\\])/g, '\\$1');
const pl = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`;
const ts = (iso, f = 'f') => `<t:${Math.floor(new Date(iso).getTime() / 1000)}:${f}>`;
const efemero = { flags: discord_js_1.MessageFlags.Ephemeral };
function erro(texto) {
    return { embeds: [new discord_js_1.EmbedBuilder().setColor(0xe74c3c).setDescription(`❌ ${texto}`)], ...efemero };
}
function ehStaff(member) {
    if (!member?.permissions)
        return false;
    return member.permissions.has(discord_js_1.PermissionFlagsBits.ManageEvents) || (0, discord_admin_1.isSiteAdmin)(member);
}
function guildId() {
    return config_1.env.discordGuildId;
}
function rodadaAbertaAtual() {
    const cfg = configService_1.configService.getOrCreate(guildId());
    return rodadaService_1.rodadaService.getRodadaAberta(guildId(), cfg.campeonato_id);
}
function linkRodada(r) {
    return r?.message_id ? `https://discord.com/channels/${r.guild_id}/${r.channel_id}/${r.message_id}` : null;
}
function siteUrl(caminho) {
    return config_1.env.publicSiteUrl ? `${config_1.env.publicSiteUrl}${caminho}` : null;
}

/* ================================================================ perfil e conquistas */
function barra(valor, alvo, largura = 10) {
    const cheio = Math.round((Math.min(valor, alvo) / alvo) * largura);
    return '▰'.repeat(cheio) + '▱'.repeat(largura - cheio);
}
async function embedPerfil(userId) {
    const p = await C.perfil(userId);
    const m = p.metricas;
    const ganhas = p.conquistas.filter((c) => c.obtida);
    const prefs = C.getPrefs(userId);
    let vis = null;
    try {
        vis = require("../../services/visuais").visuaisDe(userId);
    }
    catch { /* sem visuais */ }
    const e = new discord_js_1.EmbedBuilder()
        .setColor(COR)
        .setAuthor({ name: 'Perfil na comunidade' })
        .setTitle(`${vis?.selo ? `${vis.selo} ` : ''}${p.pessoa.nome}`)
        .setDescription([
        vis?.titulo ? `*${esc(vis.titulo)}*${vis.rei ? ' 👑' : ''}` : (vis?.rei ? '👑 *Rei da rodada*' : null),
        `💰 **${fmt(m.saldo)} pts**${m.posicao ? ` · ${m.posicao}º no ranking` : ''}${p.time ? ` · torce pelo **${esc(p.time)}**` : ''}`,
        m.sequencia
            ? `🔥 **${pl(m.sequencia, 'dia seguido', 'dias seguidos')}** participando${m.ativoHoje ? '' : ' · participe hoje para não perder'}`
            : `🔥 Sem sequência agora · melhor: ${pl(m.melhorSequencia, 'dia', 'dias')}`,
    ].filter((x) => x !== null).join('\n'))
        .addFields({
        name: '⚽ Palpites',
        value: m.palpites
            ? `${pl(m.palpites, 'palpite', 'palpites')} · **${fmt(m.pontosPalpites)} pts**\n🎯 ${pl(m.exatos, 'placar exato', 'placares exatos')}` +
                (m.melhorRodada ? `\n⭐ Melhor: ${m.melhorRodada.numero}ª rodada (${m.melhorRodada.pontos} pts)` : '')
            : '_Ainda não palpitou._',
        inline: true,
    }, {
        name: '🎉 Eventos e jogos',
        value: [
            `${pl(m.eventos, 'evento', 'eventos')} · ${pl(m.mensagensEventos, 'mensagem', 'mensagens')}`,
            m.quizzes ? `🧠 ${pl(m.quizzes, 'quiz', 'quizzes')} · ${pl(m.podiosQuiz, 'pódio', 'pódios')}` : null,
            m.fichasBingo ? `🎟️ ${pl(m.fichasBingo, 'ficha', 'fichas')} de bingo${m.bingosGanhos ? ` · ${m.bingosGanhos} vitória(s)` : ''}` : null,
            m.duelosJogados ? `⚔️ ${m.duelosVencidos}/${m.duelosJogados} duelos vencidos` : null,
        ].filter(Boolean).join('\n') || '_Nada ainda._',
        inline: true,
    }, {
        name: `🏅 Conquistas · ${ganhas.length}/${p.conquistas.length}`,
        value: ganhas.length ? ganhas.map((c) => c.emoji).join(' ') + '\n_Veja todas com `/conquistas`_' : '_Nenhuma ainda. Veja como ganhar com `/conquistas`._',
    });
    if (m.temporadas.length) {
        e.addFields({ name: '👑 Temporadas', value: m.temporadas.map((t) => `${t.numero ? `Temporada ${t.numero}` : 'Pré-temporada'}: ${t.posicao}º · ${fmt(t.pontos)} pts`).join('\n') });
    }
    if (p.pessoa.avatar)
        e.setThumbnail(p.pessoa.avatar.replace(/size=\d+/, 'size=256'));
    if (m.desde)
        e.setFooter({ text: `Na comunidade desde ${new Date(m.desde.replace(' ', 'T') + (m.desde.includes('Z') ? '' : 'Z')).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` });
    const comps = [];
    const url = prefs.perfil_publico && prefs.slug ? siteUrl(`/membro/${prefs.slug}`) : null;
    if (url) {
        comps.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setStyle(discord_js_1.ButtonStyle.Link).setLabel('Ver perfil no site').setURL(url)));
    }
    return { embeds: [e], components: comps, publico: !!url };
}
const perfilCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('perfil')
        .setDescription('Seu perfil na comunidade: pontos, sequência, palpites, eventos e conquistas')
        .addUserOption((o) => o.setName('membro').setDescription('Ver o perfil de outra pessoa').setRequired(false)),
    execute: async (interaction) => {
        const alvo = interaction.options.getUser('membro') ?? interaction.user;
        if (alvo.bot)
            return interaction.reply(erro('Bots não têm perfil.'));
        await interaction.deferReply();
        const { embeds, components, publico } = await embedPerfil(alvo.id);
        const dica = alvo.id === interaction.user.id && !publico && config_1.env.publicSiteUrl
            ? 'Quer uma página sua no site, com gráfico e imagem para compartilhar? Use `/preferencias perfil-no-site:True`.'
            : undefined;
        await interaction.editReply({ embeds, components });
        if (dica)
            await interaction.followUp({ content: dica, ...efemero }).catch(() => null);
    },
};
const conquistasCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('conquistas')
        .setDescription('Todas as conquistas, as que você já tem e quanto falta para as outras')
        .addUserOption((o) => o.setName('membro').setDescription('Ver as conquistas de outra pessoa').setRequired(false)),
    execute: async (interaction) => {
        const alvo = interaction.options.getUser('membro') ?? interaction.user;
        await interaction.deferReply(efemero);
        await interaction.editReply({ embeds: [telaConquistas(alvo.id, alvo.id === interaction.user.id ? 'você' : alvo.displayName ?? alvo.username)] });
    },
};
function telaConquistas(userId, quem = 'você') {
    const m = C.metricas(userId);
    C.sincronizarConquistas(userId, m);
    const lista = C.avaliarConquistas(m, userId);
    const ganhas = lista.filter((c) => c.obtida);
    const faltam = lista.filter((c) => !c.obtida).sort((a, b) => b.progresso / b.alvo - a.progresso / a.alvo);
    return new discord_js_1.EmbedBuilder()
        .setColor(COR)
        .setTitle(`🏅 Conquistas de ${quem}`)
        .setDescription(`**${ganhas.length} de ${lista.length}** liberadas.`)
        .addFields({ name: '✅ Liberadas', value: ganhas.map((c) => `${c.emoji} **${c.nome}** · ${c.descricao}`).join('\n').slice(0, 1024) || '_Nenhuma ainda._' }, { name: '🔒 Próximas', value: faltam.slice(0, 10).map((c) => `${c.emoji} **${c.nome}** · ${c.descricao}\n\`${barra(c.progresso, c.alvo)}\` ${fmt(c.progresso)}/${fmt(c.alvo)}`).join('\n').slice(0, 1024) || 'Você liberou todas. 👑' });
}
const preferenciasCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('preferencias')
        .setDescription('Lembretes por DM antes dos jogos e perfil público no site')
        .addBooleanOption((o) => o.setName('lembretes').setDescription('Receber DM quando faltar pouco para um jogo sem palpite seu').setRequired(false))
        .addBooleanOption((o) => o.setName('perfil-no-site').setDescription('Ter uma página pública no site com seu perfil').setRequired(false)),
    execute: async (interaction) => {
        const lembretes = interaction.options.getBoolean('lembretes');
        const publico = interaction.options.getBoolean('perfil-no-site');
        const nome = interaction.member?.displayName ?? interaction.user.globalName ?? interaction.user.username;
        const p = C.setPrefs(interaction.user.id, {
            ...(lembretes !== null ? { lembretes } : {}),
            ...(publico !== null ? { perfil_publico: publico } : {}),
        }, nome);
        await interaction.reply({ embeds: [telaPreferencias(p, !!lembretes)], ...efemero });
    },
};
function telaPreferencias(p, ligouLembrete = false) {
        const url = p.perfil_publico && p.slug ? siteUrl(`/membro/${p.slug}`) : null;
        const e = new discord_js_1.EmbedBuilder()
            .setColor(COR)
            .setTitle('⚙️ Suas preferências')
            .setDescription([
            `🔔 **Lembretes por DM:** ${p.lembretes ? 'ligados. Aviso até 3 horas antes de um jogo que você ainda não palpitou.' : 'desligados.'}`,
            `🌐 **Perfil no site:** ${p.perfil_publico ? (url ? `público em ${url}` : 'público.') : 'privado. Seu nome segue aparecendo nos rankings, mas sem página própria.'}`,
        ].join('\n\n'))
            .setFooter({ text: 'Mude quando quiser com /preferencias' });
        if (p.lembretes && ligouLembrete) {
            e.addFields({ name: 'Importante', value: 'Para receber os lembretes, deixe as mensagens diretas deste servidor liberadas nas configurações de privacidade.' });
        }
        return e;
}

/* ================================================================ ligas */
const ligaCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('liga')
        .setDescription('Ligas privadas: um ranking só seu e dos seus amigos, com os mesmos palpites')
        .addSubcommand((s) => s.setName('criar').setDescription('Cria uma liga e te dá o código para convidar')
        .addStringOption((o) => o.setName('nome').setDescription('Nome da liga').setRequired(true).setMaxLength(40)))
        .addSubcommand((s) => s.setName('entrar').setDescription('Entra numa liga com o código que te passaram')
        .addStringOption((o) => o.setName('codigo').setDescription('Código de 6 letras').setRequired(true).setMaxLength(6)))
        .addSubcommand((s) => s.setName('ranking').setDescription('Ranking de uma liga sua')
        .addStringOption((o) => o.setName('codigo').setDescription('Código da liga (vazio = sua primeira liga)').setRequired(false).setMaxLength(6)))
        .addSubcommand((s) => s.setName('minhas').setDescription('Lista as ligas em que você está'))
        .addSubcommand((s) => s.setName('sair').setDescription('Sai de uma liga')
        .addStringOption((o) => o.setName('codigo').setDescription('Código da liga').setRequired(true).setMaxLength(6)))
        .addSubcommand((s) => s.setName('apagar').setDescription('Apaga uma liga que você criou')
        .addStringOption((o) => o.setName('codigo').setDescription('Código da liga').setRequired(true).setMaxLength(6))),
    execute: async (interaction) => {
        const sub = interaction.options.getSubcommand();
        const uid = interaction.user.id;
        try {
            if (sub === 'criar') {
                const l = C.criarLiga(uid, interaction.options.getString('nome', true).trim());
                return interaction.reply({
                    embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🤝 Liga criada: ${esc(l.nome)}`)
                            .setDescription(`Código para convidar: **\`${l.codigo}\`**\n\nQuem quiser entrar usa \`/liga entrar codigo:${l.codigo}\`.\nO ranking soma os pontos de palpite a partir desta rodada. Ninguém precisa palpitar de novo: valem os mesmos palpites de sempre.`)],
                    ...efemero,
                });
            }
            if (sub === 'entrar') {
                const l = C.entrarLiga(interaction.options.getString('codigo', true), uid);
                return interaction.reply({ embeds: [new discord_js_1.EmbedBuilder().setColor(VERDE).setDescription(`✅ Você entrou na liga **${esc(l.nome)}** (${l.membros} pessoas). Veja com \`/liga ranking codigo:${l.codigo}\`.`)], ...efemero });
            }
            if (sub === 'sair') {
                const l = C.sairLiga(interaction.options.getString('codigo', true), uid);
                return interaction.reply({ embeds: [new discord_js_1.EmbedBuilder().setColor(CINZA).setDescription(`Você saiu da liga **${esc(l.nome)}**.`)], ...efemero });
            }
            if (sub === 'apagar') {
                const l = C.apagarLiga(interaction.options.getString('codigo', true), uid);
                return interaction.reply({ embeds: [new discord_js_1.EmbedBuilder().setColor(CINZA).setDescription(`Liga **${esc(l.nome)}** apagada.`)], ...efemero });
            }
            if (sub === 'minhas') {
                return interaction.reply({ embeds: [telaLigas(uid)], ...efemero });
            }
            if (sub === 'ranking') {
                const codigo = interaction.options.getString('codigo');
                const l = codigo ? C.getLiga(codigo) : C.ligasDe(uid)[0];
                if (!l)
                    return interaction.reply(erro(codigo ? 'Não achei essa liga.' : 'Você não está em nenhuma liga ainda.'));
                await interaction.deferReply();
                return interaction.editReply({ embeds: [await telaRankingLiga(l)] });
            }
        }
        catch (e) {
            if (interaction.deferred)
                return interaction.editReply({ content: `❌ ${e.message}` });
            return interaction.reply(erro(e.message));
        }
    },
};

function telaLigas(uid) {
    const ls = C.ligasDe(uid);
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle('🤝 Suas ligas')
        .setDescription(ls.length ? ls.map((l) => `**${esc(l.nome)}** · código \`${l.codigo}\` · ${pl(l.membros, 'pessoa', 'pessoas')}${l.dono_id === uid ? ' · criada por você' : ''}`).join('\n') : 'Você não está em nenhuma liga ainda. Crie uma ou entre com o código que um amigo te passou.');
}
async function telaRankingLiga(l) {
    const rk = C.rankingLiga(l.id, l.desde_rodada_id);
    const pessoa = await (0, estatisticas_1.resolverPessoas)(rk.map((r) => r.id));
    const linhas = rk.slice(0, 25).map((r, i) => `${MEDALHAS[i] ?? `\`${String(i + 1).padStart(2)}.\``} **${esc(pessoa(r.id, (0, estatisticas_1.nomeReserva)(r.id)).nome)}** · ${fmt(r.pontos)} pts · ${pl(r.exatos, 'exato', 'exatos')}`);
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🤝 ${l.nome}`)
        .setDescription(linhas.join('\n') || '_Ninguém pontuou ainda._')
        .setFooter({ text: `Código ${l.codigo} · ${l.membros} pessoas · pontos de palpite desde a criação` });
}

/* ================================================================ duelos */
function embedDuelo(d, nomes, extra) {
    const titulo = { pendente: '⚔️ Desafio de duelo', aceito: '⚔️ Duelo valendo', recusado: '⚔️ Duelo recusado', expirado: '⚔️ Duelo expirado', cancelado: '⚔️ Duelo cancelado', finalizado: '⚔️ Duelo encerrado' }[d.status];
    const cor = d.status === 'finalizado' ? VERDE : d.status === 'pendente' || d.status === 'aceito' ? COR : CINZA;
    const e = new discord_js_1.EmbedBuilder().setColor(cor).setTitle(titulo)
        .setDescription(`<@${d.desafiante_id}> **x** <@${d.desafiado_id}>\nValendo **${fmt(d.valor)} pts** de cada um · quem fizer mais pontos de palpite na **${nomes.rodada}ª rodada** leva **${fmt(d.valor * 2)} pts**.`);
    if (extra)
        e.addFields({ name: '​', value: extra });
    return e;
}
function botoesDuelo(id) {
    return [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId(`duelo:aceitar:${id}`).setLabel('Aceitar').setStyle(discord_js_1.ButtonStyle.Success), new discord_js_1.ButtonBuilder().setCustomId(`duelo:recusar:${id}`).setLabel('Recusar').setStyle(discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder().setCustomId(`duelo:cancelar:${id}`).setLabel('Cancelar desafio').setStyle(discord_js_1.ButtonStyle.Danger))];
}
function getDuelo(id) {
    return C.db().prepare(`SELECT d.*, r.numero_rodada, r.status AS rodada_status FROM duelos d JOIN rodadas r ON r.id = d.rodada_id WHERE d.id = ?`).get(id);
}
const dueloCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('duelo')
        .setDescription('Duelo 1x1: quem fizer mais pontos de palpite na rodada leva os pontos')
        .addSubcommand((s) => s.setName('desafiar').setDescription('Desafia alguém para a rodada aberta')
        .addUserOption((o) => o.setName('membro').setDescription('Quem você quer desafiar').setRequired(true))
        .addIntegerOption((o) => o.setName('pontos').setDescription('Quanto cada um coloca').setRequired(true).setMinValue(1).setMaxValue(100000)))
        .addSubcommand((s) => s.setName('meus').setDescription('Seus duelos desta rodada e os últimos resultados')),
    execute: async (interaction) => {
        const sub = interaction.options.getSubcommand();
        const uid = interaction.user.id;
        if (sub === 'meus') {
            return interaction.reply({ embeds: [telaMeusDuelos(uid)], ...efemero });
        }
        const alvo = interaction.options.getUser('membro', true);
        const valor = interaction.options.getInteger('pontos', true);
        const prep = prepararDuelo(uid, alvo, valor);
        if (prep.erro)
            return interaction.reply(erro(prep.erro));
        const d = registrarDuelo(prep.rodada, uid, alvo.id, valor, interaction.channelId);
        await interaction.reply(mensagemDuelo(d, prep.rodada));
        const msg = await interaction.fetchReply().catch(() => null);
        if (msg)
            C.db().prepare(`UPDATE duelos SET message_id = ? WHERE id = ?`).run(msg.id, d.id);
    },
};
function telaMeusDuelos(uid) {
    const lista = C.db().prepare(`SELECT d.*, r.numero_rodada FROM duelos d JOIN rodadas r ON r.id = d.rodada_id
      WHERE (desafiante_id = ? OR desafiado_id = ?) ORDER BY d.id DESC LIMIT 10`).all(uid, uid);
    const icone = { pendente: '⏳', aceito: '⚔️', finalizado: '🏁', recusado: '✖️', expirado: '⌛', cancelado: '✖️' };
    const linhas = lista.map((d) => {
        const outro = d.desafiante_id === uid ? d.desafiado_id : d.desafiante_id;
        const res = d.status === 'finalizado' ? (d.vencedor_id === uid ? ' · **venceu**' : d.vencedor_id ? ' · perdeu' : ' · empate') : ` · ${d.status}`;
        return `${icone[d.status] ?? '•'} vs <@${outro}> · ${d.numero_rodada}ª rodada · ${fmt(d.valor)} pts${res}`;
    });
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle('⚔️ Seus duelos').setDescription(linhas.join('\n') || 'Nenhum duelo ainda. Desafie alguém!');
}
/** Confere se dá para desafiar; devolve { erro } ou { rodada }. */
function prepararDuelo(uid, alvo, valor) {
    if (!alvo || alvo.bot || alvo.id === uid)
        return { erro: 'Escolha outra pessoa da comunidade para desafiar.' };
    if (!Number.isInteger(valor) || valor < 1)
        return { erro: 'Valor inválido.' };
    const r = rodadaAbertaAtual();
    if (!r || !rodadaService_1.rodadaService.rodadaAindaAceitaPalpites(r.id))
        return { erro: 'Não há rodada aberta para palpites agora. Duelos valem para a rodada aberta.' };
    const saldo = (0, store_1.getSaldo)(uid);
    if (saldo < valor)
        return { erro: `Você tem ${fmt(saldo)} pts, menos que os ${fmt(valor)} do desafio.` };
    const existe = C.db().prepare(`SELECT 1 FROM duelos WHERE rodada_id = ? AND status IN ('pendente','aceito')
        AND ((desafiante_id = ? AND desafiado_id = ?) OR (desafiante_id = ? AND desafiado_id = ?))`).get(r.id, uid, alvo.id, alvo.id, uid);
    if (existe)
        return { erro: 'Vocês já têm um duelo nesta rodada.' };
    const regra = require("../../services/antifraude").checarDuelo(uid, alvo.id);
    if (regra)
        return { erro: regra };
    return { rodada: r };
}
function registrarDuelo(r, uid, alvoId, valor, channelId) {
    const res = C.db().prepare(`INSERT INTO duelos (rodada_id, desafiante_id, desafiado_id, valor, channel_id) VALUES (?, ?, ?, ?, ?)`)
        .run(r.id, uid, alvoId, valor, channelId);
    return getDuelo(res.lastInsertRowid);
}
function mensagemDuelo(d, r) {
    return {
        content: `<@${d.desafiado_id}>, você foi desafiado!`,
        embeds: [embedDuelo(d, { rodada: r.numero_rodada }, 'Os pontos só saem das carteiras quando o duelo é aceito. Vale a rodada inteira, inclusive os jogos que já começaram. Empate devolve tudo.')],
        components: botoesDuelo(d.id),
        allowedMentions: { users: [d.desafiado_id] },
    };
}
async function botaoDuelo(interaction, acao, id) {
    const d = getDuelo(id);
    if (!d)
        return interaction.reply(erro('Duelo não encontrado.'));
    const uid = interaction.user.id;
    const rodada = { rodada: d.numero_rodada };
    if (d.status !== 'pendente')
        return interaction.reply(erro(`Esse duelo já está ${d.status}.`));
    if (acao === 'cancelar') {
        if (uid !== d.desafiante_id)
            return interaction.reply(erro('Só quem desafiou pode cancelar.'));
        C.db().prepare(`UPDATE duelos SET status = 'cancelado', decidido_em = datetime('now') WHERE id = ?`).run(id);
        return interaction.update({ content: '', embeds: [embedDuelo({ ...d, status: 'cancelado' }, rodada)], components: [] });
    }
    if (uid !== d.desafiado_id)
        return interaction.reply(erro('Esse desafio é para outra pessoa. Crie o seu com `/duelo desafiar`.'));
    if (acao === 'recusar') {
        C.db().prepare(`UPDATE duelos SET status = 'recusado', decidido_em = datetime('now') WHERE id = ?`).run(id);
        return interaction.update({ content: '', embeds: [embedDuelo({ ...d, status: 'recusado' }, rodada)], components: [] });
    }
    // aceitar: tira os pontos dos dois juntos (se um não tiver saldo, nada sai de ninguém).
    if (d.rodada_status !== 'aberta')
        return interaction.reply(erro('A rodada deste duelo já fechou.'));
    try {
        const db = C.db();
        db.transaction(() => {
            (0, store_1.debitSaldo)(d.desafiante_id, d.valor, 'duelo_aposta', `duelo:${id}`);
            (0, store_1.debitSaldo)(d.desafiado_id, d.valor, 'duelo_aposta', `duelo:${id}`);
            db.prepare(`UPDATE duelos SET status = 'aceito', decidido_em = datetime('now') WHERE id = ?`).run(id);
        })();
    }
    catch (e) {
        if (e?.code === 'INSUFFICIENT_FUNDS') {
            const quem = (0, store_1.getSaldo)(d.desafiado_id) < d.valor ? 'Você não tem' : 'Quem te desafiou não tem mais';
            return interaction.reply(erro(`${quem} ${fmt(d.valor)} pts para este duelo.`));
        }
        throw e;
    }
    return interaction.update({ content: '', embeds: [embedDuelo({ ...d, status: 'aceito' }, rodada, '✅ Aceito! Os pontos dos dois estão guardados até a rodada acabar.')], components: [] });
}
/** Acerta duelos de rodadas finalizadas e expira desafios que ninguém respondeu. */
async function rotinaDuelos(client) {
    const db = C.db();
    const expirar = db.prepare(`SELECT d.* FROM duelos d JOIN rodadas r ON r.id = d.rodada_id
      WHERE d.status = 'pendente' AND (r.status <> 'aberta' OR d.criado_em <= datetime('now','-2 days'))`).all();
    for (const d of expirar) {
        db.prepare(`UPDATE duelos SET status = 'expirado', decidido_em = datetime('now') WHERE id = ?`).run(d.id);
        await editarMensagemDuelo(client, d, { ...d, status: 'expirado' }, 'Ninguém aceitou a tempo. Nenhum ponto saiu das carteiras.');
    }
    const acertar = db.prepare(`SELECT d.*, r.numero_rodada FROM duelos d JOIN rodadas r ON r.id = d.rodada_id
      WHERE d.status = 'aceito' AND r.status = 'finalizada'`).all();
    for (const d of acertar) {
        const pts = (u) => Number(db.prepare(`SELECT COALESCE(SUM(pontos),0) AS n FROM palpites WHERE rodada_id = ? AND discord_user_id = ?`).get(d.rodada_id, u).n);
        const a = pts(d.desafiante_id);
        const b = pts(d.desafiado_id);
        const vencedor = a > b ? d.desafiante_id : b > a ? d.desafiado_id : null;
        db.transaction(() => {
            const ok = db.prepare(`UPDATE duelos SET status = 'finalizado', vencedor_id = ?, pontos_desafiante = ?, pontos_desafiado = ?, decidido_em = datetime('now')
          WHERE id = ? AND status = 'aceito'`).run(vencedor, a, b, d.id);
            if (!ok.changes)
                return;
            if (vencedor)
                (0, store_1.addSaldo)(vencedor, d.valor * 2, 'duelo_premio', `duelo:${d.id}`);
            else {
                (0, store_1.addSaldo)(d.desafiante_id, d.valor, 'duelo_reembolso', `duelo:${d.id}`);
                (0, store_1.addSaldo)(d.desafiado_id, d.valor, 'duelo_reembolso', `duelo:${d.id}`);
            }
        })();
        const texto = `<@${d.desafiante_id}> **${a}** x **${b}** <@${d.desafiado_id}>\n` +
            (vencedor ? `🏆 <@${vencedor}> venceu e levou **${fmt(d.valor * 2)} pts**.` : '🤝 Empate. Cada um recebeu os pontos de volta.');
        await editarMensagemDuelo(client, d, { ...d, status: 'finalizado' }, texto, true);
    }
}
async function editarMensagemDuelo(client, d, novo, texto, avisar = false) {
    if (!d.channel_id)
        return;
    try {
        const canal = await client.channels.fetch(d.channel_id);
        const rodada = { rodada: d.numero_rodada ?? getDuelo(d.id)?.numero_rodada };
        if (d.message_id) {
            const msg = await canal.messages.fetch(d.message_id).catch(() => null);
            if (msg)
                await msg.edit({ content: '', embeds: [embedDuelo(novo, rodada, texto)], components: [] });
            if (avisar && msg)
                await msg.reply({ content: texto, allowedMentions: { users: [d.desafiante_id, d.desafiado_id] } });
        }
        else if (avisar) {
            await canal.send({ content: texto, allowedMentions: { users: [d.desafiante_id, d.desafiado_id] } });
        }
    }
    catch (e) {
        logger_1.log.warn(`Duelo ${d.id}: não consegui atualizar a mensagem:`, e?.message ?? e);
    }
}

/* ================================================================ tendência */
const tendenciaCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('tendencia')
        .setDescription('O que a comunidade está palpitando em cada jogo da rodada'),
    execute: async (interaction) => {
        const t = telaTendencia();
        return interaction.reply(t.erro ? erro(t.erro) : { ...t, ...efemero });
    },
};
function telaTendencia() {
        const cfg = configService_1.configService.getOrCreate(guildId());
        const r = rodadaService_1.rodadaService.getRodadaAberta(guildId(), cfg.campeonato_id)
            ?? C.db().prepare(`SELECT * FROM rodadas WHERE guild_id = ? ORDER BY id DESC LIMIT 1`).get(guildId());
        if (!r)
            return { erro: 'Nenhuma rodada ainda.' };
        const jogos = C.tendenciaRodada(r.id);
        const linhas = jogos.map((j) => {
            const nomeM = j.mandante.sigla && j.mandante.sigla !== '—' ? j.mandante.sigla : j.mandante.nome;
            const nomeV = j.visitante.sigla && j.visitante.sigla !== '—' ? j.visitante.sigla : j.visitante.nome;
            if (!j.palpites)
                return `**${nomeM} x ${nomeV}** · ninguém palpitou ainda`;
            const fav = j.mandantePct >= j.visitantePct && j.mandantePct >= j.empatePct ? nomeM : j.visitantePct >= j.empatePct ? nomeV : 'empate';
            const res = j.terminou ? ` · terminou **${j.placar[0]}x${j.placar[1]}**, ${j.exatos} cravaram` : '';
            return `**${nomeM} x ${nomeV}** · ${j.mandantePct}% / ${j.empatePct}% / ${j.visitantePct}% · favorito: **${fav}** · placar mais palpitado ${j.placarComum.placar.join('x')}${res}`;
        });
        const e = new discord_js_1.EmbedBuilder().setColor(COR)
            .setTitle(`📊 A comunidade acha que... (${r.numero_rodada}ª rodada)`)
            .setDescription(linhas.join('\n').slice(0, 4000) || 'Sem jogos.')
            .setFooter({ text: 'Porcentagens: vitória do mandante / empate / vitória do visitante' });
        const comps = [];
        const url = siteUrl('/rodada');
        if (url)
            comps.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setStyle(discord_js_1.ButtonStyle.Link).setLabel('Ver a rodada ao vivo').setURL(url)));
        return { embeds: [e], components: comps };
}

/* ================================================================ palpite relâmpago */
const timersRelampago = new Map();
const pendentesEdicao = new Set();
function getRelampago(id) {
    const r = C.db().prepare(`SELECT * FROM relampagos WHERE id = ?`).get(id);
    if (r)
        r.lista = JSON.parse(r.opcoes);
    return r;
}
function contagem(r) {
    const votos = C.db().prepare(`SELECT opcao, COUNT(*) AS n FROM relampago_votos WHERE relampago_id = ? GROUP BY opcao`).all(r.id);
    const total = votos.reduce((s, v) => s + v.n, 0);
    return { total, por: r.lista.map((_, i) => votos.find((v) => v.opcao === i)?.n ?? 0) };
}
function embedRelampago(r) {
    const c = contagem(r);
    const e = new discord_js_1.EmbedBuilder().setColor(r.status === 'resolvido' ? VERDE : r.status === 'cancelado' ? CINZA : COR)
        .setTitle(`⚡ ${r.pergunta}`);
    if (r.status === 'aberto') {
        e.setDescription(`Vale **${fmt(r.pontos)} pts** para quem acertar.\nFecha ${ts(r.fecha_em, 'R')} · ${pl(c.total, 'voto', 'votos')} até agora.\nVocê não pode trocar o voto.`);
        return e;
    }
    const linhas = r.lista.map((o, i) => {
        const pct = c.total ? Math.round((c.por[i] / c.total) * 100) : 0;
        const marca = r.status === 'resolvido' && r.resposta === i ? '✅' : '▫️';
        return `${marca} **${esc(o)}** \`${barra(pct, 100)}\` ${pct}% (${c.por[i]})`;
    });
    let fim = '';
    if (r.status === 'fechado')
        fim = '\n\n🔒 Votação encerrada. A staff escolhe a resposta certa abaixo.';
    if (r.status === 'resolvido')
        fim = `\n\n🏆 **${pl(c.por[r.resposta], 'pessoa ganhou', 'pessoas ganharam')} ${fmt(r.pontos)} pts.**`;
    if (r.status === 'cancelado')
        fim = '\n\nCancelado pela staff. Ninguém ganhou pontos.';
    e.setDescription(linhas.join('\n') + fim);
    return e;
}
function botoesRelampago(r) {
    if (r.status === 'aberto') {
        return [new discord_js_1.ActionRowBuilder().addComponents(...r.lista.map((o, i) => new discord_js_1.ButtonBuilder().setCustomId(`relampago:votar:${r.id}:${i}`).setLabel(o.slice(0, 80)).setStyle(discord_js_1.ButtonStyle.Primary)))];
    }
    if (r.status === 'fechado') {
        return [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder().setCustomId(`relampago:resposta:${r.id}`).setPlaceholder('Staff: qual foi a resposta certa?')
                .addOptions(...r.lista.map((o, i) => ({ label: o.slice(0, 100), value: String(i) })), { label: 'Cancelar (ninguém ganha)', value: 'cancelar', emoji: '✖️' }))];
    }
    return [];
}
const relampagoCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('relampago')
        .setDescription('Palpite relâmpago: pergunta rápida com botões, vale pontos para quem acertar')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageEvents)
        .addStringOption((o) => o.setName('pergunta').setDescription('Ex.: Sai gol antes dos 30 minutos?').setRequired(true).setMaxLength(200))
        .addStringOption((o) => o.setName('opcoes').setDescription('Separe por | (ex.: Sim | Não). Até 5. Vazio = Sim | Não').setRequired(false).setMaxLength(300))
        .addIntegerOption((o) => o.setName('minutos').setDescription('Quanto tempo fica aberto (padrão 2)').setRequired(false).setMinValue(1).setMaxValue(60))
        .addIntegerOption((o) => o.setName('pontos').setDescription('Pontos para quem acertar (padrão 5)').setRequired(false).setMinValue(1).setMaxValue(1000)),
    execute: async (interaction) => {
        if (!ehStaff(interaction.member))
            return interaction.reply(erro('Só a staff cria palpites relâmpago.'));
        const lista = (interaction.options.getString('opcoes') ?? 'Sim | Não').split('|').map((s) => s.trim()).filter(Boolean).slice(0, 5);
        if (lista.length < 2)
            return interaction.reply(erro('Coloque pelo menos duas opções, separadas por |.'));
        const minutos = interaction.options.getInteger('minutos') ?? 2;
        const pontos = interaction.options.getInteger('pontos') ?? 5;
        await interaction.deferReply(efemero);
        await criarRelampago(interaction.client, {
            guildId: interaction.guildId, channelId: interaction.channelId, criadorId: interaction.user.id,
            pergunta: interaction.options.getString('pergunta', true), lista, minutos, pontos,
        });
        await interaction.editReply(`⚡ Publicado. Fecha em ${minutos} min; depois escolha a resposta certa no menu da mensagem.`);
    },
};
/** Cria e publica um relâmpago num canal (usado pelo comando e pelo painel do site). */
async function criarRelampago(client, { guildId: gid, channelId, criadorId, pergunta, lista, minutos, pontos }) {
    const canal = await client.channels.fetch(channelId).catch(() => null);
    if (!canal?.isTextBased())
        throw new Error('Canal não encontrado ou sem permissão para o bot.');
    const fecha = new Date(Date.now() + minutos * 60_000).toISOString();
    const res = C.db().prepare(`INSERT INTO relampagos (guild_id, channel_id, criador_id, pergunta, opcoes, pontos, fecha_em) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(gid ?? guildId(), channelId, criadorId, pergunta.slice(0, 200), JSON.stringify(lista.map((o) => String(o).slice(0, 80)).slice(0, 5)), pontos, fecha);
    const r = getRelampago(res.lastInsertRowid);
    const msg = await canal.send({ embeds: [embedRelampago(r)], components: botoesRelampago(r) });
    C.db().prepare(`UPDATE relampagos SET message_id = ? WHERE id = ?`).run(msg.id, r.id);
    agendarFechamento(client, r.id, minutos * 60_000);
    return getRelampago(r.id);
}
/** Define a resposta (índice) ou cancela ('cancelar'); paga quem acertou e atualiza a mensagem. */
async function resolverRelampago(client, id, valor) {
    const r = getRelampago(id);
    if (!r)
        throw new Error('Relâmpago não encontrado.');
    if (r.status === 'aberto')
        await fecharRelampago(client, id);
    else if (r.status !== 'fechado')
        throw new Error('Esse relâmpago já foi resolvido.');
    const db = C.db();
    if (valor === 'cancelar') {
        db.prepare(`UPDATE relampagos SET status = 'cancelado' WHERE id = ? AND status = 'fechado'`).run(id);
        const novo = getRelampago(id);
        await atualizarMensagemRelampago(client, novo);
        return { relampago: novo, ganhadores: [] };
    }
    const resposta = Number(valor);
    if (!Number.isInteger(resposta) || resposta < 0 || resposta >= r.lista.length)
        throw new Error('Resposta inválida.');
    let ganhadores = [];
    db.transaction(() => {
        const ok = db.prepare(`UPDATE relampagos SET status = 'resolvido', resposta = ? WHERE id = ? AND status = 'fechado'`).run(resposta, id);
        if (!ok.changes)
            return;
        ganhadores = db.prepare(`SELECT user_id FROM relampago_votos WHERE relampago_id = ? AND opcao = ?`).all(id, resposta).map((x) => x.user_id);
        for (const u of ganhadores)
            (0, store_1.addSaldo)(u, r.pontos, 'relampago', `relampago:${id}`);
    })();
    const novo = getRelampago(id);
    await atualizarMensagemRelampago(client, novo);
    if (ganhadores.length) {
        try {
            const canal = await client.channels.fetch(r.channel_id);
            const mencoes = ganhadores.slice(0, 40).map((u) => `<@${u}>`).join(' ');
            await canal.send({ content: `⚡ Acertaram **${esc(r.lista[resposta])}** e ganharam ${fmt(r.pontos)} pts: ${mencoes}${ganhadores.length > 40 ? ` e mais ${ganhadores.length - 40}` : ''}`, allowedMentions: { users: ganhadores.slice(0, 40) } });
        }
        catch { /* mensagem de parabéns é extra */ }
    }
    return { relampago: novo, ganhadores };
}
function listarRelampagos(limite = 10) {
    return C.db().prepare(`SELECT id FROM relampagos ORDER BY id DESC LIMIT ?`).all(limite).map((x) => {
        const r = getRelampago(x.id);
        const c = contagem(r);
        return { id: r.id, pergunta: r.pergunta, opcoes: r.lista, votos: c.por, total: c.total, pontos: r.pontos, status: r.status, resposta: r.resposta, fechaEm: r.fecha_em, criadoEm: r.criado_em };
    });
}
function agendarFechamento(client, id, ms) {
    clearTimeout(timersRelampago.get(id));
    timersRelampago.set(id, setTimeout(() => void fecharRelampago(client, id), Math.max(1000, ms)));
}
async function atualizarMensagemRelampago(client, r) {
    if (!r.message_id)
        return;
    try {
        const canal = await client.channels.fetch(r.channel_id);
        const msg = await canal.messages.fetch(r.message_id);
        await msg.edit({ embeds: [embedRelampago(r)], components: botoesRelampago(r) });
    }
    catch (e) {
        logger_1.log.warn(`Relâmpago ${r.id}: não consegui atualizar a mensagem:`, e?.message ?? e);
    }
}
async function fecharRelampago(client, id) {
    timersRelampago.delete(id);
    const ok = C.db().prepare(`UPDATE relampagos SET status = 'fechado' WHERE id = ? AND status = 'aberto'`).run(id);
    if (!ok.changes)
        return;
    await atualizarMensagemRelampago(client, getRelampago(id));
}
async function interacaoRelampago(interaction, partes) {
    const [, acao, idStr, opStr] = partes;
    const r = getRelampago(Number(idStr));
    if (!r)
        return interaction.reply(erro('Palpite relâmpago não encontrado.'));
    if (acao === 'votar') {
        if (r.status !== 'aberto' || Date.parse(r.fecha_em) <= Date.now())
            return interaction.reply(erro('A votação já fechou.'));
        const op = Number(opStr);
        const ins = C.db().prepare(`INSERT OR IGNORE INTO relampago_votos (relampago_id, user_id, opcao) VALUES (?, ?, ?)`).run(r.id, interaction.user.id, op);
        if (!ins.changes) {
            const meu = C.db().prepare(`SELECT opcao FROM relampago_votos WHERE relampago_id = ? AND user_id = ?`).get(r.id, interaction.user.id);
            return interaction.reply({ content: `Você já votou em **${esc(r.lista[meu.opcao])}**.`, ...efemero });
        }
        await interaction.reply({ content: `⚡ Voto registrado: **${esc(r.lista[op])}**. Boa sorte!`, ...efemero });
        // Atualiza a contagem na mensagem no máximo a cada 3 segundos (evita limite de edições do Discord).
        if (!pendentesEdicao.has(r.id)) {
            pendentesEdicao.add(r.id);
            setTimeout(() => {
                pendentesEdicao.delete(r.id);
                const atual = getRelampago(r.id);
                if (atual?.status === 'aberto')
                    void atualizarMensagemRelampago(interaction.client, atual);
            }, 3000);
        }
        return;
    }
    if (acao === 'resposta') {
        if (!ehStaff(interaction.member))
            return interaction.reply(erro('Só a staff define a resposta.'));
        if (r.status !== 'fechado')
            return interaction.reply(erro('Esse relâmpago já foi resolvido.'));
        await interaction.deferUpdate();
        await resolverRelampago(interaction.client, r.id, interaction.values[0]);
    }
}
async function rotinaRelampagos(client) {
    const vencidos = C.db().prepare(`SELECT id FROM relampagos WHERE status = 'aberto' AND fecha_em <= ?`).all(new Date().toISOString());
    for (const r of vencidos)
        await fecharRelampago(client, r.id);
    // Depois de reiniciar, reagenda os que ainda estão abertos.
    for (const r of C.db().prepare(`SELECT id, fecha_em FROM relampagos WHERE status = 'aberto'`).all()) {
        if (!timersRelampago.has(r.id))
            agendarFechamento(client, r.id, Date.parse(r.fecha_em) - Date.now());
    }
}

/* ================================================================ lembretes por DM */
async function rotinaLembretes(client) {
    const r = rodadaAbertaAtual();
    if (!r)
        return;
    const agora = Date.now();
    const jogos = rodadaService_1.rodadaService.getPartidasRodada(r.id).filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada)
        && Date.parse(p.data_realizacao_iso) - agora <= 3 * 3600_000);
    if (!jogos.length)
        return;
    const db = C.db();
    const inscritos = db.prepare(`SELECT user_id FROM membro_prefs WHERE lembretes = 1`).all().map((x) => x.user_id);
    for (const uid of inscritos) {
        const faltando = jogos.filter((p) => !db.prepare(`SELECT 1 FROM palpites WHERE rodada_id = ? AND partida_id = ? AND discord_user_id = ?`).get(r.id, p.partida_id, uid)
            && !db.prepare(`SELECT 1 FROM lembretes_enviados WHERE user_id = ? AND chave = ?`).get(uid, `${r.id}:${p.partida_id}`));
        if (!faltando.length)
            continue;
        const marcar = db.prepare(`INSERT OR IGNORE INTO lembretes_enviados (user_id, chave) VALUES (?, ?)`);
        for (const p of faltando)
            marcar.run(uid, `${r.id}:${p.partida_id}`);
        const e = new discord_js_1.EmbedBuilder().setColor(COR)
            .setTitle(`⏰ ${faltando.length === 1 ? 'Um jogo' : `${faltando.length} jogos`} sem palpite seu`)
            .setDescription(faltando.map((p) => `⚽ **${p.time_mandante} x ${p.time_visitante}** · começa ${ts(p.data_realizacao_iso, 'R')}`).join('\n') +
            `\n\nPalpite no canal da ${r.numero_rodada}ª rodada ou com \`/palpite\`.`)
            .setFooter({ text: 'Para parar estes avisos: /preferencias lembretes:False' });
        const link = linkRodada(r);
        const comps = link ? [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setStyle(discord_js_1.ButtonStyle.Link).setLabel('Ir para a rodada').setURL(link))] : [];
        try {
            const u = await client.users.fetch(uid);
            await u.send({ embeds: [e], components: comps });
        }
        catch (err) {
            logger_1.log.warn(`Lembrete: DM fechada ou falhou para um membro (${err?.code ?? err?.message ?? err}).`);
        }
    }
}

/* ================================================================ conquistas e bônus de sequência */
async function rotinaConquistas() {
    C.backfillConquistas();
    const cfg = C.getConfig(guildId());
    const db = C.db();
    for (const uid of C.membrosRecentes(2)) {
        try {
            const m = C.metricas(uid);
            C.sincronizarConquistas(uid, m);
            const bonus = Number(cfg.bonus_sequencia) || 0;
            if (bonus > 0 && m.ativoHoje && m.sequencia > 0 && m.sequencia % 7 === 0) {
                const seq = C.sequenciaDe(uid);
                const ref = `seq:${seq.inicio}:${seq.atual}`;
                if (!db.prepare(`SELECT 1 FROM points_ledger WHERE user_id = ? AND source = 'sequencia' AND reference = ?`).get(uid, ref)) {
                    (0, store_1.addSaldo)(uid, bonus, 'sequencia', ref);
                }
            }
        }
        catch (e) {
            logger_1.log.warn('Conquistas: falha ao atualizar um membro:', e?.message ?? e);
        }
    }
}

/* ================================================================ resumo semanal */
async function embedResumo() {
    const s = await C.resumoSemanal();
    const e = new discord_js_1.EmbedBuilder().setColor(COR)
        .setTitle('🗞️ Resumo da semana')
        .setDescription(`👥 **${fmt(s.ativos)}** ${s.ativos === 1 ? 'pessoa participou' : 'pessoas participaram'} · ⚽ **${fmt(s.palpites)}** palpites · 🎉 **${fmt(s.eventos)}** eventos` +
        (s.duelos ? ` · ⚔️ **${s.duelos}** duelos` : '') + (s.relampagos ? ` · ⚡ **${s.relampagos}** relâmpagos` : ''));
    if (s.subiram.length)
        e.addFields({ name: '📈 Quem mais somou pontos', value: s.subiram.map((x, i) => `${MEDALHAS[i] ?? `\`${i + 1}.\``} **${esc(x.nome)}** · +${fmt(x.pontos)} pts`).join('\n') });
    if (s.zebra)
        e.addFields({ name: '🦓 Maior zebra', value: `**${s.zebra.jogo}** · ${s.zebra.pct ? `só ${s.zebra.pct}% acertaram o resultado` : 'ninguém acertou o resultado'} (${s.zebra.total} palpites)` });
    if (s.raro)
        e.addFields({ name: '🎯 Placar que quase ninguém cravou', value: `**${s.raro.jogo}** · ${s.raro.nomes.map((n) => `**${esc(n)}**`).join(', ')}` });
    if (s.conquistas.length)
        e.addFields({ name: '🏅 Conquistas novas', value: s.conquistas.slice(0, 10).map((c) => `**${esc(c.nome)}**: ${c.conquistas.join(', ')}`).join('\n').slice(0, 1024) });
    try {
        const t = require("../../services/extras").rankingTorcidas('rodada')[0];
        if (t)
            e.addFields({ name: '🏟️ Torcida da rodada', value: `**${esc(t.time)}** · ${t.media} pts por torcedor (${t.jogaram} palpitaram)` });
    }
    catch { /* sem times */ }
    const url = siteUrl('/estatisticas');
    const comps = url ? [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setStyle(discord_js_1.ButtonStyle.Link).setLabel('Ver as estatísticas').setURL(url))] : [];
    e.setFooter({ text: 'Últimos 7 dias · use /perfil para ver o seu' }).setTimestamp(new Date());
    return { embeds: [e], components: comps };
}
async function publicarResumo(client, forcar = false, soServidor = null) {
    const L = require("../../services/liga");
    const cfg = C.getConfig(guildId());
    const semana = C.hojeBR();
    // Liga pública: só no canal de anúncios de um servidor (pedido manual de lá) ou em todos.
    const alvos = soServidor ? L.canaisAnuncio().filter((c) => c.guildId === soServidor) : L.canaisAnuncio();
    if (!alvos.length)
        return null;
    if (!soServidor && !forcar && cfg.ultimo_resumo === semana)
        return null;
    const resumo = await embedResumo();
    const enviados = await L.enviarEmTodos(client, alvos.map((c) => c.canal), resumo);
    if (!soServidor)
        C.setConfig(guildId(), { ultimo_resumo: semana });
    return enviados ? alvos[0].canal : null;
}
const configCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('comunidade-config')
        .setDescription('Configura o resumo semanal e o bônus de sequência')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addSubcommand((s) => s.setName('ver').setDescription('Mostra a configuração atual'))
        .addSubcommand((s) => s.setName('canal-resumo').setDescription('Canal do resumo semanal (segunda, 12h)')
        .addChannelOption((o) => o.setName('canal').setDescription('Canal (vazio = desligar)').addChannelTypes(discord_js_1.ChannelType.GuildText, discord_js_1.ChannelType.GuildAnnouncement).setRequired(false)))
        .addSubcommand((s) => s.setName('bonus-sequencia').setDescription('Pontos a cada 7 dias seguidos de participação (0 = desligado)')
        .addIntegerOption((o) => o.setName('pontos').setDescription('Ex.: 10').setRequired(true).setMinValue(0).setMaxValue(1000)))
        .addSubcommand((s) => s.setName('resumo-agora').setDescription('Mostra o resumo da semana agora (só para você, ou publica no canal)')
        .addBooleanOption((o) => o.setName('publicar').setDescription('Publicar no canal do resumo').setRequired(false))),
    execute: async (interaction) => {
        if (!(0, discord_admin_1.isSiteAdmin)(interaction.member))
            return interaction.reply(erro('Só a administração mexe nisso.'));
        const sub = interaction.options.getSubcommand();
        const gid = interaction.guildId;
        if (sub === 'canal-resumo') {
            const canal = interaction.options.getChannel('canal');
            C.setConfig(gid, { canal_resumo_id: canal?.id ?? null });
            const L = require("../../services/liga");
            if (!L.ehOficial(gid))
                L.setServidor(gid, { canal_anuncios_id: canal?.id ?? null });
            return interaction.reply({ content: canal ? `✅ O resumo semanal sai em <#${canal.id}> toda segunda, às 12h.` : 'Resumo semanal desligado.', ...efemero });
        }
        if (sub === 'bonus-sequencia') {
            const p = interaction.options.getInteger('pontos', true);
            C.setConfig(gid, { bonus_sequencia: p });
            return interaction.reply({ content: p ? `✅ Quem completar 7, 14, 21... dias seguidos participando ganha **${p} pts** a cada marco.` : 'Bônus de sequência desligado.', ...efemero });
        }
        if (sub === 'resumo-agora') {
            await interaction.deferReply(efemero);
            if (interaction.options.getBoolean('publicar')) {
                const L = require("../../services/liga");
                const id = await publicarResumo(interaction.client, true, L.ehOficial(gid) ? null : gid);
                return interaction.editReply(id ? `✅ Publicado em <#${id}>.` : 'Configure o canal primeiro com `/comunidade-config canal-resumo`.');
            }
            return interaction.editReply(await embedResumo());
        }
        const cfg = C.getConfig(gid);
        return interaction.reply({
            embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle('⚙️ Comunidade').setDescription([
                    `🗞️ Resumo semanal: ${cfg.canal_resumo_id ? `<#${cfg.canal_resumo_id}>, segunda às 12h` : 'desligado'}`,
                    `🔥 Bônus de sequência: ${cfg.bonus_sequencia ? `${cfg.bonus_sequencia} pts a cada 7 dias seguidos` : 'desligado'}`,
                    `🔔 Membros com lembrete ligado: ${C.db().prepare(`SELECT COUNT(*) AS n FROM membro_prefs WHERE lembretes = 1`).get().n}`,
                    `🌐 Perfis públicos no site: ${C.db().prepare(`SELECT COUNT(*) AS n FROM membro_prefs WHERE perfil_publico = 1`).get().n}`,
                ].join('\n'))],
            ...efemero,
        });
    },
};

/* ================================================================ módulo */
function seguro(nome, fn) {
    return async () => {
        if ((0, maintenanceMode_1.isMaintenanceActive)())
            return;
        try {
            await fn();
        }
        catch (e) {
            logger_1.log.error(`[comunidade] rotina ${nome} falhou:`, e);
            try {
                require("../../services/extras").registrarFalhaRotina(nome, e);
            }
            catch { /* sem alerta */ }
        }
    };
}
exports.comunidadeModule = {
    id: 'comunidade',
    label: 'Comunidade',
    commands: [perfilCommand, conquistasCommand, preferenciasCommand, ligaCommand, dueloCommand, tendenciaCommand, relampagoCommand, configCommand],
    handleInteraction: async (interaction) => {
        if (!('customId' in interaction) || typeof interaction.customId !== 'string')
            return false;
        const partes = interaction.customId.split(':');
        if (partes[0] === 'duelo' && interaction.isButton()) {
            await botaoDuelo(interaction, partes[1], Number(partes[2]));
            return true;
        }
        if (partes[0] === 'relampago' && (interaction.isButton() || interaction.isStringSelectMenu())) {
            await interacaoRelampago(interaction, partes);
            return true;
        }
        return false;
    },
    onReady: async (client) => {
        C.db();
        await rotinaRelampagos(client);
    },
    registerJobs: (client) => {
        const tz = { timezone: 'America/Sao_Paulo' };
        node_cron_1.default.schedule('*/10 * * * *', seguro('lembretes', () => rotinaLembretes(client)), tz);
        node_cron_1.default.schedule('*/5 * * * *', seguro('duelos', () => rotinaDuelos(client)), tz);
        node_cron_1.default.schedule('* * * * *', seguro('relampagos', () => rotinaRelampagos(client)), tz);
        node_cron_1.default.schedule('7,37 * * * *', seguro('conquistas', () => rotinaConquistas()), tz);
        node_cron_1.default.schedule('0 12 * * 1', seguro('resumo', () => publicarResumo(client)), tz);
    },
};
// Exportados para teste local.
exports._interno = { embedPerfil, embedResumo, rotinaConquistas, rotinaDuelos };
Object.assign(exports, { criarRelampago, resolverRelampago, listarRelampagos, seguro, ehStaff, embedResumo, embedPerfil, telaConquistas, telaPreferencias, telaLigas, telaRankingLiga, telaMeusDuelos, prepararDuelo, registrarDuelo, mensagemDuelo, telaTendencia });
