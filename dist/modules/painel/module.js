"use strict";
/**
 * Central do Palpito: um painel fixo no canal (botões e menus) que faz tudo o que os comandos fazem,
 * para quem não sabe usar comando. A staff publica com /setup-painel. Todas as respostas são só para
 * quem clicou (efêmeras). Os botões continuam funcionando depois de reiniciar o bot.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.painelModule = void 0;
const discord_js_1 = require("discord.js");
const config_1 = require("../../config");
const C = require("../../services/comunidade");
const X = require("../../services/extras");
const configService_1 = require("../../services/configService");
const rodadaService_1 = require("../../services/rodadaService");
const pontuacao_1 = require("../../services/pontuacao");
const estatisticas_1 = require("../../services/estatisticas");
const store_1 = require("../points/store");
const discord_admin_1 = require("../../utils/discord-admin");
const logger_1 = require("../../utils/logger");

const COR = 0xf7b731;
const VERDE = 0x2ecc71;
const fmt = (n) => Number(n ?? 0).toLocaleString('pt-BR');
const esc = (s) => String(s ?? '').replace(/([*_`~|>\\])/g, '\\$1');
const efemero = { flags: discord_js_1.MessageFlags.Ephemeral };
const comunidade = () => require("../comunidade/module");
const extras = () => require("../extras/module");
const B = discord_js_1.ButtonBuilder;
const S = discord_js_1.ButtonStyle;
const linha = (...c) => new discord_js_1.ActionRowBuilder().addComponents(...c);
const botao = (id, rotulo, emoji, estilo = S.Secondary) => new B().setCustomId(`pn:${id}`).setLabel(rotulo).setEmoji(emoji).setStyle(estilo);
const voltar = () => botao('inicio', 'Voltar ao menu', '↩️');
const botaoTp = (id, rotulo, emoji, estilo = S.Secondary) => new B().setCustomId(`tp:${id}`).setLabel(rotulo).setEmoji(emoji).setStyle(estilo);
const aviso = (texto, cor = 0xe74c3c) => new discord_js_1.EmbedBuilder().setColor(cor).setDescription(texto);
const guildId = () => config_1.env.discordGuildId;
function rodadaAberta() {
    const cfg = configService_1.configService.getOrCreate(guildId());
    return rodadaService_1.rodadaService.getRodadaAberta(guildId(), cfg.campeonato_id);
}
function siteUrl(caminho) {
    return config_1.env.publicSiteUrl ? `${config_1.env.publicSiteUrl}${caminho}` : null;
}
/** Rascunhos de quem está no meio de um fluxo (duelo, bolão). Some sozinho em 15 min. */
const rascunhos = new Map();
function rascunho(uid, chave, valor) {
    const k = `${uid}:${chave}`;
    if (valor === undefined) {
        const r = rascunhos.get(k);
        return r && r.exp > Date.now() ? r.v : null;
    }
    rascunhos.set(k, { v: valor, exp: Date.now() + 15 * 60_000 });
    return valor;
}

/* ================================================================ painel fixo */
function mensagemPainel() {
    const e = new discord_js_1.EmbedBuilder().setColor(COR)
        .setTitle('🎮 Central do Palpito')
        .setDescription([
        'Tudo o que o Palpito faz, **sem precisar digitar comando**. Toque num botão: a resposta aparece só para você.',
        '',
        '👤 **Meu perfil**: seus pontos, sequência e conquistas',
        '🗓️ **Missões**: 3 por semana, valendo pontos',
        '🃏 **Coringa**: escolha o jogo que rende em dobro',
        '⚔️ **Duelo**: desafie alguém valendo pontos na rodada',
        '🤝 **Ligas**: bolão só com seus amigos',
        '🏆 **Bolão da temporada**: campeão, rebaixados e artilheiro',
        '🏟️ **Meu time**: entre na disputa das torcidas',
        '📊 **Comunidade acha**: o que a galera palpitou em cada jogo',
        '🔔 **Lembretes e site**: aviso antes dos jogos e sua página no site',
        '🎁 **Indicação**: ganhe pontos trazendo amigos',
        '🎨 **Visuais**: título, moldura, selo e cor do nome',
        '🏟️ **Divisões**: Série A, B e C do mês, com acesso e rebaixamento',
        '🏆 **Copa**: mata-mata entre membros',
        '📒 **Álbum**: figurinhas dos times para colecionar e trocar',
        '',
        'Para palpitar, toque em **⚽ Palpitar**: escolha o jogo e digite o placar.',
    ].join('\n'))
        .setFooter({ text: 'Palpito · palpites do Brasileirão da comunidade' });
    const linhas = [
        linha(botao('perfil', 'Meu perfil', '👤', S.Primary), botao('missoes', 'Missões', '🗓️', S.Primary), botao('coringa', 'Coringa', '🃏', S.Primary), botao('conquistas', 'Conquistas', '🏅')),
        linha(botao('duelo', 'Duelo', '⚔️'), botao('ligas', 'Ligas', '🤝'), botao('bolao', 'Bolão da temporada', '🏆'), botao('time', 'Meu time', '🏟️')),
        linha(botao('tendencia', 'Comunidade acha', '📊'), botao('prefs', 'Lembretes e site', '🔔'), botao('indicacao', 'Indicação', '🎁'), botao('stats', 'Estatísticas', '📈')),
    ];
    const ultima = [botao('palpitar', 'Palpitar', '⚽', S.Success), botao('rodada', 'Mensagem da rodada', '📣')];
    const site = siteUrl('/palpites');
    const docs = siteUrl('/documentacao');
    if (site)
        ultima.push(new B().setStyle(S.Link).setLabel('Palpitar no site').setURL(site));
    if (docs)
        ultima.push(new B().setStyle(S.Link).setLabel('Como funciona').setURL(docs));
    if (ultima.length < 5)
        ultima.push(new B().setStyle(S.Link).setLabel('Servidor oficial').setURL(config_1.env.servidorOficialUrl));
    linhas.push(linha(...ultima));
    linhas.push(linha(botaoTp('visuais', 'Visuais', '🎨'), botaoTp('divisao', 'Divisões', '🏟️'), botaoTp('copa', 'Copa', '🏆'), botaoTp('album', 'Álbum', '📒'), botaoTp('numeros', 'Meus números', '📊')));
    return { embeds: [e], components: linhas };
}
const setupCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('setup-painel')
        .setDescription('Publica a Central do Palpito: botões para usar tudo sem comandos')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addChannelOption((o) => o.setName('canal').setDescription('Onde publicar (padrão: este canal)').addChannelTypes(discord_js_1.ChannelType.GuildText, discord_js_1.ChannelType.GuildAnnouncement).setRequired(false)),
    execute: async (i) => {
        if (!(0, discord_admin_1.isSiteAdmin)(i.member))
            return i.reply({ embeds: [aviso('❌ Só a administração publica o painel.')], ...efemero });
        const canal = i.options.getChannel('canal') ?? i.channel;
        try {
            const msg = await canal.send(mensagemPainel());
            return i.reply({ embeds: [aviso(`✅ Central publicada em <#${canal.id}>. [Ir para a mensagem](${msg.url})\nDica: fixe a mensagem no canal para ninguém perder.`, VERDE)], ...efemero });
        }
        catch (e) {
            return i.reply({ embeds: [aviso(`❌ Não consegui publicar em <#${canal.id}>: confira se o bot pode enviar mensagens lá. (${e?.message ?? e})`)], ...efemero });
        }
    },
};

/* ================================================================ telas */
const BOAS_VINDAS = () => ({ embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle('🎮 Central do Palpito').setDescription('O que você quer fazer?')], components: mensagemPainel().components });

async function telaPerfil(uid) {
    const p = await comunidade().embedPerfil(uid);
    const extrasBotoes = [botao('conquistas', 'Conquistas', '🏅'), botao('missoes', 'Missões', '🗓️'), botao('prefs', 'Perfil no site', '🌐'), voltar()];
    const analises = [botaoTp('retro', 'Retrospectiva', '📼'), botaoTp('numeros', 'Números por time', '📊'), botaoTp('comparar', 'Comparar', '🆚'), botaoTp('visuais', 'Visuais', '🎨')];
    return { embeds: p.embeds, components: [...p.components, linha(...extrasBotoes), linha(...analises)].slice(0, 5) };
}
function telaCoringa(uid) {
    if (!Number(X.cfg().coringa_ativo))
        return { embeds: [aviso('O jogo coringa está desligado no momento.')], components: [linha(voltar())] };
    const r = rodadaAberta();
    if (!r)
        return { embeds: [aviso('Não há rodada aberta agora. O coringa volta na próxima rodada.')], components: [linha(voltar())] };
    const atual = X.getCoringa(r.id, uid);
    const abertos = rodadaService_1.rodadaService.getPartidasRodada(r.id).filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada));
    const travado = atual && Date.parse(atual.data_realizacao_iso) <= Date.now();
    const meus = new Set(rodadaService_1.rodadaService.getPalpitesUsuario(r.id, uid).map((p) => p.partida_id));
    const e = new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🃏 Coringa da ${r.numero_rodada}ª rodada`)
        .setDescription([
        'Escolha **um jogo** da rodada. O que seu palpite render nele entra **de novo** na carteira (acertou o placar: dobro dos pontos).',
        '',
        atual ? `Seu coringa: **${esc(atual.time_mandante)} x ${esc(atual.time_visitante)}**${travado ? ' (já começou, não dá mais para trocar)' : ''}${meus.has(atual.partida_id) ? '' : '\n⚠️ Você ainda não palpitou nesse jogo: sem palpite, o coringa não rende.'}` : 'Você ainda não escolheu.',
    ].join('\n'));
    const comps = [];
    if (!travado && abertos.length) {
        comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('pn:coringa-escolher').setPlaceholder(atual ? 'Trocar o jogo coringa' : 'Escolha o jogo coringa')
            .addOptions(abertos.slice(0, 25).map((p) => ({
            label: `${p.time_mandante} x ${p.time_visitante}`.slice(0, 100),
            description: `${new Date(p.data_realizacao_iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}${meus.has(p.partida_id) ? ' · você já palpitou' : ' · sem palpite seu ainda'}`.slice(0, 100),
            value: String(p.partida_id),
            default: atual?.partida_id === p.partida_id,
        })))));
    }
    else if (!abertos.length && !atual) {
        e.addFields({ name: '​', value: 'Todos os jogos desta rodada já começaram.' });
    }
    comps.push(linha(botao('rodada', 'Ir para a rodada', '⚽', S.Success), voltar()));
    return { embeds: [e], components: comps };
}
function telaDuelo(uid) {
    const saldo = (0, store_1.getSaldo)(uid);
    const r = rodadaAberta();
    const e = new discord_js_1.EmbedBuilder().setColor(COR).setTitle('⚔️ Duelo 1x1')
        .setDescription([
        'Desafie alguém valendo pontos. Quem fizer **mais pontos de palpite na rodada** leva o valor dos dois; empate devolve.',
        'Os pontos só saem das carteiras quando a pessoa aceita.',
        '',
        r ? `Rodada: **${r.numero_rodada}ª** · seu saldo: **${fmt(saldo)} pts**` : '⚠️ Não há rodada aberta agora.',
        '',
        '**1.** Escolha quem desafiar no menu abaixo.',
    ].join('\n'));
    const comps = [];
    if (r)
        comps.push(linha(new discord_js_1.UserSelectMenuBuilder().setCustomId('pn:duelo-quem').setPlaceholder('Quem você quer desafiar?').setMinValues(1).setMaxValues(1)));
    comps.push(linha(botao('duelo-meus', 'Meus duelos', '📜'), voltar()));
    return { embeds: [e], components: comps };
}
function telaValorDuelo(uid, alvoId) {
    const saldo = (0, store_1.getSaldo)(uid);
    const valores = [10, 25, 50, 100, 250, 500, 1000, 2500].filter((v) => v <= saldo);
    const e = new discord_js_1.EmbedBuilder().setColor(COR).setTitle('⚔️ Duelo 1x1')
        .setDescription(`Desafiando <@${alvoId}>.\n\n**2.** Quanto cada um coloca? Seu saldo: **${fmt(saldo)} pts**.`);
    const comps = [];
    if (valores.length) {
        comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('pn:duelo-valor').setPlaceholder('Escolha o valor')
            .addOptions(valores.map((v) => ({ label: `${fmt(v)} pts`, description: `Quem vencer leva ${fmt(v * 2)} pts`, value: String(v) })))));
    }
    else {
        e.addFields({ name: '​', value: 'Você precisa de pelo menos 10 pts na carteira para desafiar.' });
    }
    comps.push(linha(botao('duelo-outro', 'Outro valor', '✏️'), botao('duelo', 'Trocar a pessoa', '🔁'), voltar()));
    return { embeds: [e], components: comps };
}
async function enviarDuelo(i, alvoId, valor) {
    if (!/^\d{5,25}$/.test(String(alvoId ?? '')))
        return { embeds: [aviso('Escolha de novo quem você quer desafiar (a escolha anterior expirou).'), ...telaDuelo(i.user.id).embeds], components: telaDuelo(i.user.id).components };
    const alvo = await i.client.users.fetch(alvoId).catch(() => null);
    const prep = comunidade().prepararDuelo(i.user.id, alvo, valor);
    if (prep.erro)
        return { embeds: [aviso(`❌ ${prep.erro}`)], components: [linha(botao('duelo', 'Tentar de novo', '🔁'), voltar())] };
    const d = comunidade().registrarDuelo(prep.rodada, i.user.id, alvoId, valor, i.channelId);
    try {
        const msg = await i.channel.send(comunidade().mensagemDuelo(d, prep.rodada));
        C.db().prepare(`UPDATE duelos SET message_id = ? WHERE id = ?`).run(msg.id, d.id);
        return { embeds: [aviso(`✅ Desafio enviado para <@${alvoId}> valendo **${fmt(valor)} pts**. [Ver o desafio](${msg.url})\nQuando a pessoa aceitar, os pontos dos dois ficam guardados até a rodada acabar.`, VERDE)], components: [linha(voltar())] };
    }
    catch (e) {
        C.db().prepare(`UPDATE duelos SET status = 'cancelado' WHERE id = ?`).run(d.id);
        logger_1.log.warn('Painel: não consegui publicar o duelo:', e?.message ?? e);
        return { embeds: [aviso('❌ Não consegui publicar o desafio neste canal. Avise a equipe.')], components: [linha(voltar())] };
    }
}
function telaLigas(uid) {
    const ls = C.ligasDe(uid);
    const comps = [linha(botao('liga-criar', 'Criar liga', '➕', S.Primary), botao('liga-entrar', 'Entrar com código', '🔑'), voltar())];
    if (ls.length) {
        comps.unshift(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('pn:liga-ver').setPlaceholder('Ver o ranking de uma liga')
            .addOptions(ls.slice(0, 25).map((l) => ({ label: l.nome.slice(0, 100), description: `Código ${l.codigo} · ${l.membros} pessoas`, value: l.codigo })))));
    }
    const e = comunidade().telaLigas(uid);
    e.addFields({ name: 'Como funciona', value: 'Crie uma liga e mande o código para os amigos. O ranking usa os mesmos palpites de sempre, contados a partir da rodada em que a liga foi criada.' });
    return { embeds: [e], components: comps };
}
async function telaRankingLiga(uid, codigo) {
    const l = C.getLiga(codigo);
    if (!l)
        return { embeds: [aviso('Não achei essa liga.')], components: [linha(botao('ligas', 'Minhas ligas', '🤝'), voltar())] };
    const dono = l.dono_id === uid;
    return {
        embeds: [await comunidade().telaRankingLiga(l)],
        components: [linha(botao('ligas', 'Minhas ligas', '🤝'), new B().setCustomId(`pn:liga-${dono ? 'apagar' : 'sair'}:${l.codigo}`).setLabel(dono ? 'Apagar liga' : 'Sair da liga').setStyle(S.Danger), voltar())],
    };
}
function opcoesTimes(excluir = [], padrao = []) {
    return X.listaTimes().filter((t) => !excluir.includes(t)).slice(0, 25).map((t) => ({ label: t.slice(0, 100), value: t.slice(0, 100), default: padrao.includes(t) }));
}
function telaBolao(uid) {
    const e = X.bolaoEstado();
    const embed = extras().telaBolao(uid);
    const comps = [];
    if (e.status === 'aberto') {
        const b = X.getBolao(uid);
        embed.addFields({ name: 'Como palpitar', value: '**1.** Escolha o campeão · **2.** escolha os 4 rebaixados · **3.** se quiser, diga o artilheiro.' });
        comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('pn:bolao-campeao').setPlaceholder('1. Quem vai ser campeão?').addOptions(opcoesTimes([], b ? [b.campeao] : []))));
        if (b)
            comps.push(linha(botao('bolao-artilheiro', b.artilheiro ? 'Mudar artilheiro' : 'Dizer o artilheiro', '⚽')));
    }
    comps.push(linha(voltar()));
    return { embeds: [embed], components: comps };
}
function telaRebaixados(uid, campeao) {
    const b = X.getBolao(uid);
    return {
        embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle('🏆 Bolão da temporada').setDescription(`Campeão: **${esc(campeao)}**\n\n**2.** Agora marque os **4 rebaixados** no menu.`)],
        components: [linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('pn:bolao-rebaixados').setPlaceholder('2. Marque os 4 rebaixados').setMinValues(4).setMaxValues(4)
                .addOptions(opcoesTimes([campeao], b?.rebaixados ?? []))), linha(botao('bolao', 'Voltar', '↩️'))],
    };
}
function telaTime(uid) {
    const meu = X.getTime(uid);
    const e = extras().telaTorcidas('temporada', uid);
    e.setDescription(`${meu ? `Seu time: **${esc(meu)}** ⭐` : 'Você ainda não escolheu um time.'}\n\n${e.data.description}`);
    const opcoes = [{ label: 'Nenhum (sair da disputa)', value: '__nenhum__' }, ...opcoesTimes([], meu ? [meu] : [])].slice(0, 25);
    return {
        embeds: [e],
        components: [linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('pn:time-escolher').setPlaceholder(meu ? 'Trocar de time' : 'Escolha seu time do coração').addOptions(opcoes)),
            linha(botao('torcidas-rodada', 'Torcida da última rodada', '📅'), voltar())],
    };
}
function telaPrefs(uid) {
    const p = C.getPrefs(uid);
    return {
        embeds: [comunidade().telaPreferencias(p)],
        components: [linha(new B().setCustomId('pn:prefs-lembretes').setLabel(p.lembretes ? 'Desligar lembretes' : 'Ligar lembretes por DM').setEmoji('🔔').setStyle(p.lembretes ? S.Secondary : S.Success), new B().setCustomId('pn:prefs-site').setLabel(p.perfil_publico ? 'Tirar meu perfil do site' : 'Criar meu perfil no site').setEmoji('🌐').setStyle(p.perfil_publico ? S.Secondary : S.Success), voltar())],
    };
}
function telaIndicacao(uid) {
    return {
        embeds: [extras().telaIndicacoes(uid)],
        components: [linha(new discord_js_1.UserSelectMenuBuilder().setCustomId('pn:indicacao-quem').setPlaceholder('Quem te convidou para o servidor?').setMinValues(1).setMaxValues(1)), linha(voltar())],
    };
}
const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
function telaPalpitar(uid) {
    const r = rodadaAberta();
    if (!r)
        return { embeds: [aviso('Não há rodada aberta agora. Você recebe aviso quando a próxima abrir.', COR)], components: [linha(botao('rodada', 'Mensagem da rodada', '📣'), voltar())] };
    const meus = new Map(rodadaService_1.rodadaService.getPalpitesUsuario(r.id, uid).map((p) => [p.partida_id, p]));
    const jogos = [...rodadaService_1.rodadaService.getPartidasRodada(r.id)].sort((a, b) => String(a.data_realizacao_iso ?? '').localeCompare(String(b.data_realizacao_iso ?? '')));
    const abertos = jogos.filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada));
    const linhasJogos = jogos.map((p) => {
        const m = meus.get(p.partida_id);
        const aberto = abertos.includes(p);
        const palpite = m ? `**${m.palpite_mandante} x ${m.palpite_visitante}**${m.aposta ? ` 🌶️${m.aposta}` : ''}` : aberto ? '_sem palpite_' : '_fechado_';
        return `${m ? '✅' : aberto ? '⬜' : '🔒'} ${esc(p.time_mandante)} x ${esc(p.time_visitante)} · ${palpite}`;
    });
    const faltam = abertos.filter((p) => !meus.has(p.partida_id)).length;
    const e = new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`⚽ Palpitar · ${r.numero_rodada}ª rodada`)
        .setDescription([
        abertos.length ? (faltam ? `Faltam **${faltam}** jogo(s) sem palpite seu.` : '✅ Você palpitou em todos os jogos abertos. Dá para mudar até o apito.') : 'Todos os jogos já começaram.',
        'Escolha o jogo no menu e digite o placar. Se quiser, aposte Pimentinhas no mesmo formulário.',
        '',
        linhasJogos.join('\n').slice(0, 3500),
    ].join('\n'));
    const comps = [];
    if (abertos.length) {
        comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('pn:palpite-jogo').setPlaceholder(faltam ? 'Escolha um jogo para palpitar' : 'Mudar o palpite de um jogo')
            .addOptions(abertos.slice(0, 25).map((p) => {
            const m = meus.get(p.partida_id);
            return {
                label: `${p.time_mandante} x ${p.time_visitante}`.slice(0, 100),
                description: `${quando(p.data_realizacao_iso)} · ${m ? `seu palpite: ${m.palpite_mandante} x ${m.palpite_visitante}` : 'sem palpite'}`.slice(0, 100),
                value: String(p.partida_id),
                emoji: m ? '✅' : '⬜',
            };
        }))));
    }
    comps.push(linha(botao('coringa', 'Coringa', '🃏'), botao('tendencia', 'Comunidade acha', '📊'), voltar()));
    return { embeds: [e], components: comps };
}
function modalPalpite(uid, p, atual) {
    const m = new discord_js_1.ModalBuilder().setCustomId(`pn:palpite-ok:${p.partida_id}`).setTitle(`${p.time_mandante} x ${p.time_visitante}`.slice(0, 45));
    const campo = (id, rotulo, valor, obrig, max, dica) => {
        const t = new discord_js_1.TextInputBuilder().setCustomId(id).setLabel(rotulo.slice(0, 45)).setStyle(discord_js_1.TextInputStyle.Short).setRequired(obrig).setMaxLength(max).setPlaceholder(dica.slice(0, 100));
        if (valor)
            t.setValue(valor);
        return new discord_js_1.ActionRowBuilder().addComponents(t);
    };
    m.addComponents(campo('gm', `Gols do ${p.time_mandante}`, atual ? String(atual.palpite_mandante) : '', true, 2, 'Ex.: 2'), campo('gv', `Gols do ${p.time_visitante}`, atual ? String(atual.palpite_visitante) : '', true, 2, 'Ex.: 1'), campo('aposta', 'Pimentinhas (opcional)', '', false, 7, `Aposte pontos da carteira. Seu saldo: ${fmt((0, store_1.getSaldo)(uid))}`));
    return m;
}
function telaRodada() {
    const r = rodadaAberta() ?? C.db().prepare(`SELECT * FROM rodadas WHERE guild_id = ? ORDER BY id DESC LIMIT 1`).get(guildId());
    // Liga pública: em outro servidor, o link vai para a mensagem da rodada publicada ali.
    const Lg = require("../../services/liga");
    const g = Lg.guildDoContexto();
    const pubAqui = r && g && !Lg.ehOficial(g) ? Lg.db().prepare(`SELECT * FROM rodada_publicacoes WHERE rodada_id = ? AND guild_id = ?`).get(r.id, g) : null;
    const link = pubAqui ? `https://discord.com/channels/${g}/${pubAqui.channel_id}/${pubAqui.message_id}` : g && !Lg.ehOficial(g) ? null : r?.message_id ? `https://discord.com/channels/${r.guild_id}/${r.channel_id}/${r.message_id}` : null;
    const site = siteUrl('/palpites');
    const botoes = [];
    if (link)
        botoes.push(new B().setStyle(S.Link).setLabel(`Abrir a ${r.numero_rodada}ª rodada`).setURL(link));
    if (site)
        botoes.push(new B().setStyle(S.Link).setLabel('Palpitar pelo site').setURL(site));
    botoes.push(voltar());
    return {
        embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle('⚽ Como palpitar')
                .setDescription([
                r ? `Rodada atual: **${r.numero_rodada}ª** (${r.status === 'aberta' ? 'palpites abertos' : 'palpites fechados'}).` : 'Ainda não há rodada aberta.',
                '',
                '**1.** Abra a mensagem da rodada no botão abaixo.',
                require("../../services/liga").chzNoDiscord(require("../../services/liga").guildDoContexto()) ? '**2.** Toque em ⚽ **Palpito Grátis** (ou 🌶️ Pimentinhas / 💰 CHZ).' : '**2.** Toque em ⚽ **Palpito Grátis** (ou 🌶️ Pimentinhas).',
                '**3.** Escolha o jogo, digite os gols e confirme.',
                '',
                'Cada jogo fecha no apito inicial. Dá para editar até lá.',
            ].join('\n'))],
        components: [linha(...botoes)],
    };
}

/* ================================================================ roteador */
async function responder(i, payload) {
    // Clique no painel fixo abre resposta só para a pessoa; dentro dela, a tela é trocada no lugar.
    const efemera = i.message?.flags?.has?.(discord_js_1.MessageFlags.Ephemeral);
    if (i.isModalSubmit() && !i.isFromMessage())
        return i.reply({ ...payload, ...efemero });
    if (efemera)
        return i.update(payload);
    return i.reply({ ...payload, ...efemero });
}
async function tela(i, nome, arg) {
    const uid = i.user.id;
    switch (nome) {
        case 'inicio': return BOAS_VINDAS();
        case 'perfil': return telaPerfil(uid);
        case 'missoes': {
            const t = extras().telaMissoes(uid);
            return { embeds: t.embeds, components: [...t.components, linha(voltar())] };
        }
        case 'conquistas': return { embeds: [comunidade().telaConquistas(uid)], components: [linha(botao('perfil', 'Meu perfil', '👤'), voltar())] };
        case 'coringa': return telaCoringa(uid);
        case 'duelo': return telaDuelo(uid);
        case 'duelo-meus': return { embeds: [comunidade().telaMeusDuelos(uid)], components: [linha(botao('duelo', 'Novo duelo', '⚔️', S.Primary), voltar())] };
        case 'ligas': return telaLigas(uid);
        case 'bolao': return telaBolao(uid);
        case 'time': return telaTime(uid);
        case 'torcidas-rodada': return { embeds: [extras().telaTorcidas('rodada', uid)], components: [linha(botao('time', 'Meu time', '🏟️'), voltar())] };
        case 'tendencia': {
            const t = comunidade().telaTendencia();
            return t.erro ? { embeds: [aviso(t.erro)], components: [linha(voltar())] } : { embeds: t.embeds, components: [...t.components, linha(voltar())] };
        }
        case 'prefs': return telaPrefs(uid);
        case 'indicacao': return telaIndicacao(uid);
        case 'rodada': return telaRodada();
        case 'palpitar': return telaPalpitar(uid);
        case 'stats': {
            const d = await (0, estatisticas_1.montarEstatisticas)();
            const url = siteUrl('/estatisticas');
            return { embeds: [require("../estatisticas/module").montarEmbed(d)], components: [linha(...(url ? [new B().setStyle(S.Link).setLabel('Ver tudo no site').setURL(url)] : []), voltar())] };
        }
        default: return null;
    }
}
function modal(id, titulo, campos) {
    const m = new discord_js_1.ModalBuilder().setCustomId(`pn:${id}`).setTitle(titulo);
    for (const c of campos) {
        m.addComponents(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.TextInputBuilder().setCustomId(c.id).setLabel(c.rotulo).setStyle(discord_js_1.TextInputStyle.Short)
            .setRequired(c.obrigatorio ?? true).setMaxLength(c.max ?? 40).setMinLength(c.min ?? 1).setPlaceholder(c.dica ?? '').setValue(c.valor ?? '')));
    }
    return m;
}
async function lidar(i) {
    const [, acao, arg] = i.customId.split(':');
    const uid = i.user.id;
    // Telas simples
    if (i.isButton()) {
        if (acao === 'liga-criar')
            return i.showModal(modal('liga-criar-ok', 'Criar liga', [{ id: 'nome', rotulo: 'Nome da liga', dica: 'Ex.: Resenha do trabalho', max: 40 }]));
        if (acao === 'liga-entrar')
            return i.showModal(modal('liga-entrar-ok', 'Entrar numa liga', [{ id: 'codigo', rotulo: 'Código de 6 letras', dica: 'Ex.: K7QX2M', min: 6, max: 6 }]));
        if (acao === 'duelo-outro')
            return i.showModal(modal('duelo-valor-ok', 'Valor do duelo', [{ id: 'valor', rotulo: `Quantos pontos? (seu saldo: ${fmt((0, store_1.getSaldo)(uid))})`.slice(0, 45), dica: 'Ex.: 150', max: 7 }]));
        if (acao === 'bolao-artilheiro') {
            const b = X.getBolao(uid);
            return i.showModal(modal('bolao-art-ok', 'Artilheiro do campeonato', [{ id: 'nome', rotulo: 'Nome do artilheiro', dica: 'Ex.: Pedro', max: 60, obrigatorio: false, min: 0, valor: b?.artilheiro ?? '' }]));
        }
        if (acao === 'prefs-lembretes' || acao === 'prefs-site') {
            const p = C.getPrefs(uid);
            const nome = i.member?.displayName ?? i.user.globalName ?? i.user.username;
            C.setPrefs(uid, acao === 'prefs-lembretes' ? { lembretes: !p.lembretes } : { perfil_publico: !p.perfil_publico }, nome);
            const t = telaPrefs(uid);
            if (acao === 'prefs-lembretes' && !p.lembretes)
                t.embeds[0].addFields({ name: 'Importante', value: 'Deixe as mensagens diretas deste servidor liberadas nas suas configurações de privacidade para receber os avisos.' });
            return responder(i, t);
        }
        if (acao === 'liga-sair' || acao === 'liga-apagar') {
            try {
                const l = acao === 'liga-sair' ? C.sairLiga(arg, uid) : C.apagarLiga(arg, uid);
                const t = telaLigas(uid);
                t.embeds.unshift(aviso(acao === 'liga-sair' ? `Você saiu da liga **${esc(l.nome)}**.` : `Liga **${esc(l.nome)}** apagada.`, VERDE));
                return responder(i, t);
            }
            catch (e) {
                return responder(i, { embeds: [aviso(`❌ ${e.message}`)], components: [linha(botao('ligas', 'Minhas ligas', '🤝'), voltar())] });
            }
        }
        const t = await tela(i, acao, arg);
        if (t)
            return responder(i, t);
        return false;
    }
    if (i.isStringSelectMenu()) {
        const v = i.values;
        if (acao === 'coringa-escolher') {
            const r = rodadaAberta();
            const partida = r ? rodadaService_1.rodadaService.getPartida(r.id, Number(v[0])) : null;
            if (!partida || !(0, pontuacao_1.partidaAbertaParaPalpite)(partida.status, partida.data_realizacao_iso, partida.processada))
                return responder(i, { embeds: [aviso('❌ Esse jogo já começou. Escolha outro.'), ...telaCoringa(uid).embeds], components: telaCoringa(uid).components });
            try {
                X.escolherCoringa(r.id, uid, partida);
                const t = telaCoringa(uid);
                t.embeds.unshift(aviso(`✅ Coringa escolhido: **${esc(partida.time_mandante)} x ${esc(partida.time_visitante)}**.`, VERDE));
                return responder(i, t);
            }
            catch (e) {
                return responder(i, { embeds: [aviso(`❌ ${e.message}`)], components: [linha(voltar())] });
            }
        }
        if (acao === 'palpite-jogo') {
            const r = rodadaAberta();
            const p = r ? rodadaService_1.rodadaService.getPartida(r.id, Number(v[0])) : null;
            if (!p || !(0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada)) {
                const t = telaPalpitar(uid);
                t.embeds.unshift(aviso('❌ Esse jogo já começou. Escolha outro.'));
                return responder(i, t);
            }
            const atual = rodadaService_1.rodadaService.getPalpitesUsuario(r.id, uid).find((x) => x.partida_id === p.partida_id) ?? null;
            return i.showModal(modalPalpite(uid, p, atual));
        }
        if (acao === 'duelo-valor')
            return responder(i, await enviarDuelo(i, rascunho(uid, 'duelo') ?? '', Number(v[0])));
        if (acao === 'liga-ver')
            return responder(i, await telaRankingLiga(uid, v[0]));
        if (acao === 'bolao-campeao') {
            rascunho(uid, 'campeao', v[0]);
            return responder(i, telaRebaixados(uid, v[0]));
        }
        if (acao === 'bolao-rebaixados') {
            const campeao = rascunho(uid, 'campeao') ?? X.getBolao(uid)?.campeao;
            try {
                X.salvarBolao(uid, campeao, v, X.getBolao(uid)?.artilheiro ?? null);
                const t = telaBolao(uid);
                t.embeds.unshift(aviso('✅ Palpite do bolão salvo! Dá para mudar até a equipe fechar.', VERDE));
                return responder(i, t);
            }
            catch (e) {
                return responder(i, { embeds: [aviso(`❌ ${e.message}`)], components: [linha(botao('bolao', 'Tentar de novo', '🔁'), voltar())] });
            }
        }
        if (acao === 'time-escolher') {
            const time = v[0] === '__nenhum__' ? null : X.listaTimes().find((t) => t === v[0]) ?? null;
            await extras().aplicarTime(i.member, uid, time);
            const t = telaTime(uid);
            t.embeds.unshift(aviso(time ? `✅ Agora você torce pelo **${esc(time)}** na disputa das torcidas.` : 'Você saiu da disputa das torcidas.', VERDE));
            return responder(i, t);
        }
        return false;
    }
    if (i.isUserSelectMenu()) {
        const alvoId = i.values[0];
        if (acao === 'duelo-quem') {
            const alvo = i.users.get(alvoId);
            if (!alvo || alvo.bot || alvo.id === uid)
                return responder(i, { embeds: [aviso('❌ Escolha outra pessoa da comunidade.'), ...telaDuelo(uid).embeds], components: telaDuelo(uid).components });
            rascunho(uid, 'duelo', alvoId);
            return responder(i, telaValorDuelo(uid, alvoId));
        }
        if (acao === 'indicacao-quem') {
            const alvo = i.users.get(alvoId);
            try {
                if (!alvo || alvo.bot)
                    throw new Error('Escolha a pessoa que te convidou.');
                X.registrarIndicacao(uid, alvoId, i.member?.joinedTimestamp ?? 0, i.user.createdTimestamp);
                const premio = Number(X.cfg().convite_premio) || 0;
                return responder(i, { embeds: [aviso(`✅ Registrado: <@${alvoId}> te convidou. Quando você palpitar em 3 rodadas, ele ganha **${fmt(premio)} pts** e você **${fmt(Math.ceil(premio / 2))}**.`, VERDE)], components: [linha(voltar())] });
            }
            catch (e) {
                return responder(i, { embeds: [aviso(`❌ ${e.message}`), ...telaIndicacao(uid).embeds], components: telaIndicacao(uid).components });
            }
        }
        return false;
    }
    if (i.isModalSubmit()) {
        const campo = (id) => i.fields.getTextInputValue(id).trim();
        try {
            if (acao === 'palpite-ok') {
                const r = rodadaAberta();
                const partidaId = Number(arg);
                const gm = campo('gm');
                const gv = campo('gv');
                const ap = campo('aposta').replace(/\D/g, '');
                const valido = (x) => /^\d{1,2}$/.test(x) && Number(x) <= 20;
                let erroPalpite = null;
                if (!r)
                    erroPalpite = 'A rodada fechou.';
                else if (!valido(gm) || !valido(gv))
                    erroPalpite = 'Digite só números de 0 a 20 nos gols.';
                if (!erroPalpite) {
                    try {
                        if (Number(ap) > 0)
                            require("../../services/apostas").registrarPalpiteComAposta(r.id, partidaId, uid, i.user.username, Number(gm), Number(gv), Number(ap));
                        else
                            rodadaService_1.rodadaService.salvarPalpite(r.id, partidaId, uid, i.user.username, Number(gm), Number(gv));
                    }
                    catch (e) {
                        erroPalpite = e.message;
                    }
                }
                const t = telaPalpitar(uid);
                const p = r ? rodadaService_1.rodadaService.getPartida(r.id, partidaId) : null;
                t.embeds.unshift(erroPalpite ? aviso(`❌ ${erroPalpite}`) : aviso(`✅ Palpite salvo: **${esc(p?.time_mandante)} ${Number(gm)} x ${Number(gv)} ${esc(p?.time_visitante)}**${Number(ap) > 0 ? ` com 🌶️ ${fmt(ap)} Pimentinhas` : ''}.`, VERDE));
                return responder(i, t);
            }
            if (acao === 'liga-criar-ok') {
                const l = C.criarLiga(uid, campo('nome'));
                return responder(i, {
                    embeds: [new discord_js_1.EmbedBuilder().setColor(VERDE).setTitle(`🤝 Liga criada: ${esc(l.nome)}`)
                            .setDescription(`Código para os amigos: **\`${l.codigo}\`**\n\nEles entram pela Central do Palpito, em **Ligas → Entrar com código**.`)],
                    components: [linha(botao('ligas', 'Minhas ligas', '🤝'), voltar())],
                });
            }
            if (acao === 'liga-entrar-ok') {
                const l = C.entrarLiga(campo('codigo'), uid);
                return responder(i, await telaRankingLiga(uid, l.codigo));
            }
            if (acao === 'duelo-valor-ok') {
                const valor = Number(campo('valor').replace(/\D/g, ''));
                return responder(i, await enviarDuelo(i, rascunho(uid, 'duelo') ?? '', valor));
            }
            if (acao === 'bolao-art-ok') {
                const b = X.getBolao(uid);
                if (!b)
                    throw new Error('Faça o palpite de campeão e rebaixados primeiro.');
                X.salvarBolao(uid, b.campeao, b.rebaixados, campo('nome') || null);
                const t = telaBolao(uid);
                t.embeds.unshift(aviso('✅ Artilheiro salvo.', VERDE));
                return responder(i, t);
            }
        }
        catch (e) {
            return responder(i, { embeds: [aviso(`❌ ${e.message}`)], components: [linha(voltar())] });
        }
        return false;
    }
    return false;
}

exports.painelModule = {
    id: 'painel',
    label: 'Central do Palpito',
    commands: [setupCommand],
    handleInteraction: async (i) => {
        if (!('customId' in i) || typeof i.customId !== 'string' || !i.customId.startsWith('pn:'))
            return false;
        const r = await lidar(i);
        if (r === false) {
            if (i.isRepliable() && !i.replied)
                await i.reply({ embeds: [aviso('Essa opção não existe mais. Abra a Central de novo.')], ...efemero });
        }
        return true;
    },
};
exports._interno = { telaPalpitar, modalPalpite, mensagemPainel, tela, telaCoringa, telaDuelo, telaValorDuelo, telaLigas, telaBolao, telaRebaixados, telaTime, telaPrefs, telaIndicacao, telaRodada };
