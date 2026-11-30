"use strict";
/**
 * Terceira leva: loja de visuais, Rei da rodada, divisões, Copa do servidor, álbum de figurinhas,
 * números por time, comparação e retrospectiva. Comandos e telas (customId "tp:") que a Central também usa.
 * Rotinas: coroar o rei, fechar o mês das divisões, avançar a copa, distribuir pacotes e avisos no celular.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.temporadaModule = void 0;
const discord_js_1 = require("discord.js");
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../../config");
const C = require("../../services/comunidade");
const V = require("../../services/visuais");
const K = require("../../services/competicoes");
const A = require("../../services/analise");
const AL = require("../../services/album");
const estatisticas_1 = require("../../services/estatisticas");
const store_1 = require("../points/store");
const discord_admin_1 = require("../../utils/discord-admin");
const maintenanceMode_1 = require("../../services/maintenanceMode");
const logger_1 = require("../../utils/logger");

const COR = 0xf7b731;
const VERDE = 0x2ecc71;
const fmt = (n) => Number(n ?? 0).toLocaleString('pt-BR');
const esc = (s) => String(s ?? '').replace(/([*_`~|>\\])/g, '\\$1');
const pl = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`;
const efemero = { flags: discord_js_1.MessageFlags.Ephemeral };
const B = discord_js_1.ButtonBuilder;
const S = discord_js_1.ButtonStyle;
const linha = (...c) => new discord_js_1.ActionRowBuilder().addComponents(...c);
const botao = (id, rotulo, emoji, estilo = S.Secondary) => { const b = new B().setCustomId(`tp:${id}`).setLabel(rotulo).setStyle(estilo); if (emoji) b.setEmoji(emoji); return b; };
const menu = () => new B().setCustomId('pn:inicio').setLabel('Voltar ao menu').setEmoji('↩️').setStyle(S.Secondary);
const aviso = (texto, cor = 0xe74c3c) => new discord_js_1.EmbedBuilder().setColor(cor).setDescription(texto);
const embed = (titulo) => new discord_js_1.EmbedBuilder().setColor(COR).setTitle(titulo);
const guildId = () => config_1.env.discordGuildId;
const admin = (m) => !!m && (0, discord_admin_1.isSiteAdmin)(m);
const siteUrl = (c) => (config_1.env.publicSiteUrl ? `${config_1.env.publicSiteUrl}${c}` : null);
const linkSite = (c, rotulo) => { const u = siteUrl(c); return u ? [new B().setStyle(S.Link).setLabel(rotulo).setURL(u)] : []; };
function barra(v, alvo, larg = 10) {
    const c = Math.round((Math.min(v, alvo) / Math.max(1, alvo)) * larg);
    return '▰'.repeat(c) + '▱'.repeat(larg - c);
}
async function nomes(ids) {
    const p = await (0, estatisticas_1.resolverPessoas)(ids);
    const selos = V.selos();
    return (id) => `${selos.get(id) ? `${selos.get(id)} ` : ''}${esc(p(id, (0, estatisticas_1.nomeReserva)(id)).nome)}`;
}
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

/* ================================================================ loja de visuais */
/** A cor (cargo) pertence a este servidor? */
function i_temCargo(roleId, guildId) {
    const c = V.cores().find((x) => x.roleId === roleId);
    return !!c && (c.guildId ?? require("../../services/liga").ligaId()) === guildId;
}
const ROTULO_TIPO = { titulo: 'Títulos', moldura: 'Molduras', selo: 'Selos', cor: 'Cor do nome' };
const DICA_TIPO = {
    titulo: 'Aparece embaixo do seu nome no `/perfil` e no seu perfil do site.',
    moldura: 'A cor da borda do seu cartão no site e da imagem para compartilhar.',
    selo: 'Um emoji ao lado do seu nome nos rankings do Discord e do site.',
    cor: 'Um cargo com a cor do seu nome no servidor. Só uma cor fica ativa por vez.',
};
function rotuloItem(tipo, it) {
    return tipo === 'selo' ? `${it.emoji} ${it.nome}` : it.nome;
}
function telaVisuais(uid, tipo = 'titulo') {
    const tem = V.posse(uid);
    const eq = V.equipados(uid);
    const vis = V.visuaisDe(uid);
    const itens = V.itensDoTipo(tipo);
    const saldo = (0, store_1.getSaldo)(uid);
    const e = embed('🎨 Loja de visuais')
        .setDescription([
        `Seu saldo: **${fmt(saldo)} pts**`,
        `Usando agora: ${vis.titulo ? `título **${esc(vis.titulo)}**` : 'sem título'} · ${vis.moldura ? `moldura **${vis.moldura.nome}**` : 'sem moldura'} · ${vis.selo ? `selo ${vis.selo}` : 'sem selo'}`,
        '',
        `**${ROTULO_TIPO[tipo]}**: ${DICA_TIPO[tipo]}`,
        '',
        itens.length
            ? itens.map((it) => {
                const chave = `${tipo}:${it.id}`;
                const estado = eq[tipo] === it.id ? '⭐ em uso' : tem.has(chave) ? '✅ seu' : `${fmt(it.preco)} pts`;
                return `${tipo === 'cor' ? `<@&${it.roleId}>` : rotuloItem(tipo, it)} · ${estado}`;
            }).join('\n')
            : '_A equipe ainda não cadastrou cores. Peça para usarem `/config-jogos cor-adicionar`._',
        tipo === 'titulo' && vis.rei ? '\n👑 Você é o **Rei da rodada**: o título "Rei da rodada" está liberado até a próxima rodada.' : '',
    ].join('\n'));
    if (V.opcao('visuais_ativo') !== '1')
        e.addFields({ name: 'Loja fechada', value: 'A equipe fechou a loja por enquanto. Você ainda pode equipar o que já tem.' });
    const comps = [linha(...['titulo', 'moldura', 'selo', 'cor'].map((t) => botao(`vis:${t}`, ROTULO_TIPO[t], null, t === tipo ? S.Primary : S.Secondary)))];
    const Lg = require("../../services/liga");
    const g = Lg.guildDoContexto();
    if (tipo === 'cor' && g && !V.cores().some((c) => i_temCargo(c.roleId, g))) {
        e.setDescription(`Seu saldo: **${fmt(saldo)} pts**\n\n🎨 As **cores de nome** são cargos do servidor oficial do Palpito, então só dá para comprar e usar lá. Títulos, molduras e selos valem em qualquer servidor e no site.`);
        comps.push(linha(menu()));
        return { embeds: [e], components: comps };
    }
    const aVenda = itens.filter((it) => !tem.has(`${tipo}:${it.id}`));
    if (aVenda.length && V.opcao('visuais_ativo') === '1') {
        comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId(`tp:vis-ver:${tipo}`).setPlaceholder('Comprar um item')
            .addOptions(aVenda.slice(0, 25).map((it) => ({ label: `${tipo === 'selo' ? it.emoji + ' ' : ''}${it.nome}`.slice(0, 100), description: `${fmt(it.preco)} pts${it.preco > saldo ? ' · saldo insuficiente' : ''}`, value: it.id })))));
    }
    const meus = itens.filter((it) => tem.has(`${tipo}:${it.id}`)).map((it) => ({ label: rotuloItem(tipo, it).slice(0, 100), value: it.id, default: eq[tipo] === it.id }));
    if (tipo === 'titulo' && vis.rei)
        meus.unshift({ label: '👑 Rei da rodada', value: 'rei-da-rodada', default: eq.titulo === 'rei-da-rodada' });
    if (meus.length) {
        comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId(`tp:vis-usar:${tipo}`).setPlaceholder('Usar um item que você tem')
            .addOptions([{ label: 'Nenhum', value: '__nenhum__', default: !eq[tipo] }, ...meus].slice(0, 25))));
    }
    comps.push(linha(menu()));
    return { embeds: [e], components: comps };
}
function telaConfirmarCompra(uid, tipo, id) {
    const it = V.acharItem(tipo, id);
    if (!it)
        return telaVisuais(uid, tipo);
    const saldo = (0, store_1.getSaldo)(uid);
    return {
        embeds: [embed('🎨 Confirmar compra').setDescription(`${ROTULO_TIPO[tipo]}: **${tipo === 'cor' ? `<@&${it.roleId}>` : esc(rotuloItem(tipo, it))}**\nPreço: **${fmt(it.preco)} pts** · seu saldo: **${fmt(saldo)} pts**\n\n${DICA_TIPO[tipo]}\nDepois de comprar é seu para sempre: dá para trocar entre os seus itens quando quiser.`)],
        components: [linha(botao(`vis-comprar:${tipo}:${id}`, `Comprar por ${fmt(it.preco)} pts`, '🛒', S.Success).setDisabled(saldo < it.preco), botao(`vis:${tipo}`, 'Cancelar', null))],
    };
}
/** Aplica a cor (cargo) escolhida e tira as outras cores da loja. */
async function aplicarCor(membro, roleId) {
    if (!membro?.roles)
        return;
    // Cada cor é um cargo de um servidor: só mexe nas que existem neste.
    const todas = V.cores().map((c) => c.roleId).filter((id) => !membro.guild || membro.guild.roles.cache.has(id));
    if (roleId && !todas.includes(roleId))
        throw new Error('Essa cor é um cargo de outro servidor do Palpito, então só aparece lá.');
    try {
        const tirar = todas.filter((r) => r !== roleId && membro.roles.cache?.has?.(r));
        if (tirar.length)
            await membro.roles.remove(tirar, 'Loja de visuais: troca de cor');
        if (roleId)
            await membro.roles.add(roleId, 'Loja de visuais: cor do nome');
    }
    catch (e) {
        throw new Error(`Não consegui mudar seu cargo de cor. Avise a equipe (o cargo do bot precisa ficar acima das cores). ${e?.message ?? ''}`);
    }
}

/* ================================================================ divisões */
async function telaDivisao(uid, div) {
    const minha = K.divisaoDe(uid);
    div = div || minha || 1;
    const ym = K.mesBR();
    const t = K.tabela(div, ym);
    const nm = await nomes(t.slice(0, 20).map((l) => l.userId).concat(uid));
    const eu = t.find((l) => l.userId === uid);
    const premio = V.opcaoNum(`div_premio_${div}`);
    const linhas = t.slice(0, 20).map((l) => `${l.zona === 'sobe' ? '⬆️' : l.zona === 'cai' ? '⬇️' : '▫️'} \`${String(l.posicao).padStart(2)}\` ${l.userId === uid ? '**' : ''}${nm(l.userId)}${l.userId === uid ? '**' : ''} · ${fmt(l.pontos)} pts${l.exatos ? ` · 🎯${l.exatos}` : ''}`);
    const e = embed(`🏟️ ${K.NOMES_DIV[div]} · ${K.nomeMes(ym)}`)
        .setDescription([
        minha ? `Você está na **${K.NOMES_DIV[minha]}**${eu && minha === div ? `, em **${eu.posicao}º** de ${t.length}` : ''}.` : 'Você entra na **Série C** quando palpitar neste mês.',
        'Contam os pontos de palpite dos jogos do mês. No fim do mês **os 3 primeiros sobem** e **os 3 últimos caem**.',
        premio ? `O campeão da ${K.NOMES_DIV[div]} ganha **${fmt(premio)} pts**.` : '',
        '',
        linhas.length ? linhas.join('\n') : '_Ninguém nesta série ainda._',
        t.length > 20 ? `\n_e mais ${t.length - 20} pessoas_` : '',
    ].filter((x) => x !== '').join('\n'));
    return {
        embeds: [e],
        components: [linha(...[1, 2, 3].map((d) => botao(`div:${d}`, K.NOMES_DIV[d], null, d === div ? S.Primary : S.Secondary)), ...linkSite('/divisoes', 'Ver no site')), linha(menu())],
    };
}

/* ================================================================ copa */
async function telaCopa(uid) {
    const c = K.copaAtiva() ?? K.ultimaCopa();
    if (!c)
        return { embeds: [embed('🏆 Copa do servidor').setDescription('Não há copa agora. Quando a equipe abrir as inscrições, você se inscreve por aqui.')], components: [linha(menu())] };
    const e = embed(`🏆 ${esc(c.nome)}`);
    const comps = [];
    if (c.status === 'inscricoes') {
        const ins = K.inscritos(c.id);
        const dentro = ins.some((x) => x.user_id === uid);
        e.setDescription([
            `**Inscrições abertas:** ${ins.length}/${c.vagas} vagas preenchidas.`,
            c.premio ? `Prêmio do campeão: **${fmt(c.premio)} pts**.` : '',
            '',
            'É mata-mata: em cada fase você enfrenta uma pessoa, e quem fizer **mais pontos de palpite na rodada** passa. Empate: mais placares exatos.',
            'Não custa nada para entrar. Basta palpitar normalmente nas rodadas.',
            '',
            dentro ? '✅ **Você está inscrito.**' : '',
        ].filter((x) => x !== '').join('\n'));
        comps.push(linha(dentro ? botao('copa-sair', 'Cancelar inscrição', null, S.Danger) : botao('copa-entrar', 'Quero participar', '✍️', S.Success).setDisabled(ins.length >= c.vagas), ...linkSite('/copa', 'Chaveamento no site')));
    }
    else {
        const ch = K.chaveamento(c.id);
        const fase = ch.fases[ch.fases.length - 1];
        const ids = fase ? fase.jogos.flatMap((j) => [j.a_id, j.b_id]) : [];
        const nm = await nomes([...ids, c.campeao_id, uid]);
        const meu = K.jogoAtualDe(uid);
        const linhas = (fase?.jogos ?? []).slice(0, 16).map((j) => {
            if (!j.b_id)
                return `${nm(j.a_id)} · _folga, passa direto_`;
            const pa = j.pontos_a ?? j.parcialA ?? 0;
            const pb = j.pontos_b ?? j.parcialB ?? 0;
            const va = j.vencedor_id === j.a_id;
            const vb = j.vencedor_id === j.b_id;
            return `${va ? '✅ ' : ''}${nm(j.a_id)} **${pa} x ${pb}** ${nm(j.b_id)}${vb ? ' ✅' : ''}`;
        });
        e.setDescription([
            c.status === 'encerrada' ? `🥇 **Campeão: ${nm(c.campeao_id)}**${c.premio ? ` (+${fmt(c.premio)} pts)` : ''}` : `**${fase?.nome ?? ''}**${fase?.jogos.find((j) => j.numero_rodada)?.numero_rodada ? ` · decidida na ${fase.jogos.find((j) => j.numero_rodada).numero_rodada}ª rodada` : ' · esperando a próxima rodada abrir'}`,
            meu && c.status === 'andamento' ? `\nSeu jogo: ${meu.b_id ? `contra ${nm(meu.a_id === uid ? meu.b_id : meu.a_id)}` : 'folga nesta fase'}` : '',
            '',
            linhas.join('\n'),
        ].filter((x) => x !== '').join('\n'));
        const site = linkSite('/copa', 'Chaveamento completo');
        if (site.length)
            comps.push(linha(...site));
    }
    comps.push(linha(menu()));
    return { embeds: [e], components: comps };
}

/* ================================================================ álbum */
function telaAlbum(uid) {
    AL.boasVindas(uid);
    const a = AL.albumDe(uid);
    const marca = (q) => (q > 1 ? `${q}` : q ? '✔' : '·');
    const times = a.times.map((t) => `${t.completo ? '✅' : '▫️'} ${esc(t.time)} \`${t.cartas.map((c) => marca(c.qtd)).join(' ')}\``);
    const e = embed('📒 Álbum de figurinhas')
        .setDescription([
        `**${a.tenho}/${a.total}** figurinhas \`${barra(a.tenho, a.total, 12)}\` · ${a.timesCompletos} time(s) completo(s)`,
        `📦 Pacotes para abrir: **${a.pacotes}**`,
        '',
        'Cada time tem 3 figurinhas: ⚪ Escudo, 🔵 Torcida e 🟡 Lenda. Complete um time: **+25 pts**. Complete o álbum: **+500 pts**.',
        'Ganhe pacotes jogando a rodada (5+ palpites), completando as missões e liberando conquistas.',
        '',
        times.length ? times.join('\n').slice(0, 2900) : '_Os times aparecem quando a primeira rodada do campeonato abrir._',
        '',
        `**Especiais:** ${a.especiais.map((x) => `${x.emoji}${x.qtd ? '✔' : '·'}`).join(' ')}`,
        a.repetidas.length ? `\n🔁 Repetidas para trocar: **${a.repetidas.reduce((s, r) => s + r.sobra, 0)}**` : '',
    ].join('\n').slice(0, 4000));
    return {
        embeds: [e],
        components: [
            linha(botao('alb-abrir', a.pacotes ? `Abrir pacote (${a.pacotes})` : 'Sem pacotes', '📦', S.Success).setDisabled(!a.pacotes),
                botao('alb-comprar', `Comprar pacote · ${fmt(a.precoPacote)} pts`, '🛒').setDisabled(a.precoPacote <= 0),
                botao('alb-trocar', 'Trocar repetidas', '🔁').setDisabled(!a.repetidas.length)),
            linha(menu()),
        ],
    };
}
function nomeCarta(c) {
    return `${AL.EMOJI_RARIDADE[c.raridade] ?? ''} ${c.emoji ? `${c.emoji} ` : ''}${c.nome}`;
}
function telaPacoteAberto(uid, r) {
    const e = embed('📦 Pacote aberto!')
        .setDescription([
        ...r.cartas.map((c) => `${nomeCarta(c)}${c.nova ? ' · **nova!**' : ' · repetida'}`),
        '',
        ...r.premios.map((p) => `🎉 **${p.rotulo}**: +${fmt(p.pontos)} pts`),
        r.restantes ? `Ainda tem **${r.restantes}** pacote(s) para abrir.` : '',
    ].filter((x) => x !== '').join('\n'));
    const escudo = r.cartas.find((c) => c.nova && c.escudo)?.escudo ?? r.cartas.find((c) => c.escudo)?.escudo;
    if (escudo)
        e.setThumbnail(escudo);
    return {
        embeds: [e],
        components: [linha(botao('alb-abrir', `Abrir outro (${r.restantes})`, '📦', S.Success).setDisabled(!r.restantes), botao('album', 'Ver álbum', '📒'), menu())],
    };
}
function telaTrocaQuem() {
    return {
        embeds: [embed('🔁 Trocar figurinhas').setDescription('**1.** Escolha com quem você quer trocar.\nVocê oferece uma figurinha **repetida** sua e pede uma que a pessoa tenha. Ela aceita ou recusa no canal.')],
        components: [linha(new discord_js_1.UserSelectMenuBuilder().setCustomId('tp:troca-quem').setPlaceholder('Com quem trocar?').setMinValues(1).setMaxValues(1)), linha(botao('album', 'Voltar ao álbum', '📒'), menu())],
    };
}
function telaTrocaCartas(uid, alvoId) {
    const minhas = AL.albumDe(uid).repetidas;
    const dele = AL.albumDe(alvoId);
    const tenho = new Set(AL.todasCartas().filter((c) => AL.qtdDe(uid, c.id) > 0).map((c) => c.id));
    const ofertaveis = AL.todasCartas().filter((c) => AL.qtdDe(alvoId, c.id) > 0).sort((a, b) => Number(tenho.has(a.id)) - Number(tenho.has(b.id)));
    const oferta = rascunho(uid, 'troca-oferta');
    const comps = [];
    if (!minhas.length || !ofertaveis.length) {
        return { embeds: [aviso(!minhas.length ? 'Você não tem figurinhas repetidas para oferecer.' : 'Essa pessoa ainda não tem figurinhas.')], components: [linha(botao('alb-trocar', 'Escolher outra pessoa', '🔁'), menu())] };
    }
    comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('tp:troca-oferta').setPlaceholder('2. Sua repetida que você oferece')
        .addOptions(minhas.slice(0, 25).map((c) => ({ label: nomeCarta(c).trim().slice(0, 100), description: `Você tem ${c.sobra + 1}`, value: c.id, default: oferta === c.id })))));
    comps.push(linha(new discord_js_1.StringSelectMenuBuilder().setCustomId('tp:troca-pede').setPlaceholder('3. A figurinha da pessoa que você quer').setDisabled(!oferta)
        .addOptions(ofertaveis.slice(0, 25).map((c) => ({ label: nomeCarta(c).trim().slice(0, 100), description: tenho.has(c.id) ? 'Você já tem' : 'Falta no seu álbum', value: c.id })))));
    comps.push(linha(botao('alb-trocar', 'Trocar a pessoa', '🔁'), menu()));
    return { embeds: [embed('🔁 Trocar figurinhas').setDescription(`Trocando com <@${alvoId}> (${dele.tenho} figurinhas).\n${oferta ? `Você oferece: **${nomeCarta(AL.carta(oferta)).trim()}**\n**3.** Agora escolha o que quer em troca.` : '**2.** Escolha a sua repetida.'}`)], components: comps };
}
function mensagemTroca(t) {
    const de = AL.carta(t.carta_de);
    const para = AL.carta(t.carta_para);
    return {
        content: `<@${t.para_id}>, proposta de troca de figurinhas!`,
        embeds: [embed('🔁 Proposta de troca').setDescription(`<@${t.de_id}> oferece **${nomeCarta(de).trim()}**\nem troca da sua **${nomeCarta(para).trim()}**.\n\nA proposta vale por 24 horas.`)],
        components: [linha(botao(`troca-sim:${t.id}`, 'Aceitar troca', '✅', S.Success), botao(`troca-nao:${t.id}`, 'Recusar', null, S.Danger))],
        allowedMentions: { users: [t.para_id] },
    };
}

/* ================================================================ números, comparação e retrospectiva */
async function telaNumeros(uid, alvoId = uid) {
    const n = A.numerosPorTime(alvoId);
    const nm = await nomes([alvoId]);
    const e = embed(`📊 Números por time · ${nm(alvoId)}`);
    if (!n.times.length) {
        e.setDescription('Ainda não há palpites conferidos para mostrar.');
    }
    else {
        e.setDescription([
            n.melhor ? `💚 Acerta mais nos jogos do **${esc(n.melhor.time)}**: ${n.melhor.aproveitamento}% dos resultados (${n.melhor.jogos} jogos).` : '',
            n.pior ? `💔 Erra mais nos jogos do **${esc(n.pior.time)}**: ${n.pior.aproveitamento}% dos resultados (${n.pior.jogos} jogos).` : '',
            '',
            '**Time · jogos · acerto de resultado · placares exatos**',
            ...n.times.slice(0, 15).map((t) => `${esc(t.time)} · ${t.jogos} · \`${barra(t.aproveitamento, 100, 8)}\` ${t.aproveitamento}% · 🎯${t.exatos}`),
        ].filter((x) => x !== '').join('\n'));
    }
    return { embeds: [e], components: [linha(botao('retro', 'Retrospectiva', '📼'), botao('comparar', 'Comparar com alguém', '🆚'), menu())] };
}
function telaCompararEscolher() {
    return {
        embeds: [embed('🆚 Comparar').setDescription('Escolha alguém para ver o cara a cara: rodadas que os dois jogaram, quem fez mais pontos e duelos entre vocês.')],
        components: [linha(new discord_js_1.UserSelectMenuBuilder().setCustomId('tp:comparar-quem').setPlaceholder('Comparar com quem?').setMinValues(1).setMaxValues(1)), linha(menu())],
    };
}
async function telaComparacao(a, b) {
    const c = A.comparar(a, b);
    const nm = await nomes([a, b]);
    const e = embed(`🆚 ${nm(a)} x ${nm(b)}`)
        .setDescription([
        c.totalRodadas
            ? `Nas **${c.totalRodadas}** rodadas que os dois jogaram: **${nm(a)} ${c.placar.a}** x **${c.placar.b} ${nm(b)}**${c.placar.empates ? ` (${c.placar.empates} empate(s))` : ''}.`
            : 'Vocês ainda não jogaram nenhuma rodada em comum.',
        c.totalRodadas ? `Pontos nessas rodadas: ${fmt(c.pontosJuntos.a)} x ${fmt(c.pontosJuntos.b)}.` : '',
        c.jogosEmComum ? `🤝 Palpites iguais: **${c.palpitesIguais}** de ${c.jogosEmComum} jogos em comum.` : '',
        c.duelos.total ? `⚔️ Duelos entre vocês: ${c.duelos.a} x ${c.duelos.b}.` : '',
    ].filter(Boolean).join('\n'))
        .addFields({ name: nm(a).slice(0, 256), value: `${fmt(c.a.pontosPalpites)} pts em palpites\n${pl(c.a.palpites, 'palpite', 'palpites')} · 🎯 ${c.a.exatos}${c.a.posicao ? `\n${c.a.posicao}º no ranking` : ''}`, inline: true }, { name: nm(b).slice(0, 256), value: `${fmt(c.b.pontosPalpites)} pts em palpites\n${pl(c.b.palpites, 'palpite', 'palpites')} · 🎯 ${c.b.exatos}${c.b.posicao ? `\n${c.b.posicao}º no ranking` : ''}`, inline: true });
    if (c.rodadas.length)
        e.addFields({ name: 'Últimas rodadas', value: c.rodadas.map((r) => `${r.numero}ª: ${r.a} x ${r.b} ${r.a > r.b ? '◀' : r.b > r.a ? '▶' : '='}`).join('\n').slice(0, 1024) });
    return { embeds: [e], components: [linha(botao('comparar', 'Comparar com outra pessoa', '🆚'), menu())] };
}
async function telaRetro(uid, alvoId = uid) {
    const r = A.retrospectiva(alvoId);
    const nm = await nomes([alvoId]);
    const e = embed(`📼 Retrospectiva${r.temporada ? ` da temporada ${r.temporada}` : ''} · ${nm(alvoId)}`);
    if (r.vazio) {
        e.setDescription('Ainda não há palpites conferidos nesta temporada.');
    }
    else {
        e.setDescription([
            `⚽ **${fmt(r.palpites)}** palpites em **${r.rodadas}** rodadas · **${fmt(r.pontos)} pts**`,
            `🎯 **${r.exatos}** placares exatos · acertou o resultado em **${r.aproveitamento}%** dos jogos`,
            `📈 Média de **${r.mediaPorPalpite}** pts por palpite (comunidade: ${r.mediaComunidade})`,
            r.melhorRodada ? `⭐ Melhor rodada: **${r.melhorRodada.numero}ª**, com ${r.melhorRodada.pontos} pts` : '',
            r.placarFavorito ? `🔁 Placar favorito: **${r.placarFavorito.placar}** (${r.placarFavorito.vezes} vezes)` : '',
            r.timeMaisPalpitado ? `🏟️ Time que mais apareceu nos seus palpites: **${esc(r.timeMaisPalpitado.time)}**` : '',
            r.zebra ? `🦓 Maior zebra cravada: **${esc(r.zebra.jogo)}** (só ${r.zebra.pct}% acertaram o resultado)` : '',
            r.vezesRei ? `👑 Rei da rodada **${r.vezesRei}** vez(es)` : '',
            r.duelos.jogados ? `⚔️ ${r.duelos.vencidos}/${r.duelos.jogados} duelos vencidos` : '',
            r.conquistas ? `🏅 ${r.conquistas} conquista(s) nesta temporada` : '',
            r.posicao ? `🏆 Hoje em **${r.posicao}º** no ranking` : '',
        ].filter(Boolean).join('\n'));
    }
    const prefs = C.getPrefs(alvoId);
    const site = prefs.perfil_publico && prefs.slug ? linkSite(`/membro/${prefs.slug}`, 'Imagem para compartilhar') : [];
    return { embeds: [e], components: [linha(botao('numeros', 'Números por time', '📊'), ...site, menu())] };
}

/* ================================================================ comandos */
const resp = (t) => ({ ...t, ...efemero });
const visuaisCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('visuais').setDescription('Loja de visuais: título, moldura, selo e cor do nome'),
    execute: async (i) => i.reply(resp(telaVisuais(i.user.id))),
};
const divisaoCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('divisao').setDescription('Sua série do mês (A, B ou C), com acesso e rebaixamento')
        .addStringOption((o) => o.setName('serie').setDescription('Ver outra série').addChoices({ name: 'Série A', value: '1' }, { name: 'Série B', value: '2' }, { name: 'Série C', value: '3' })),
    execute: async (i) => i.reply(resp(await telaDivisao(i.user.id, Number(i.options.getString('serie') ?? 0)))),
};
const copaCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('copa').setDescription('Copa do servidor: mata-mata entre membros')
        .addSubcommand((s) => s.setName('ver').setDescription('Inscrição, seu jogo e o chaveamento'))
        .addSubcommand((s) => s.setName('criar').setDescription('(Staff) Abre as inscrições de uma copa')
        .addStringOption((o) => o.setName('nome').setDescription('Ex.: Copa de Verão').setRequired(true).setMaxLength(60))
        .addIntegerOption((o) => o.setName('vagas').setDescription('Número máximo de inscritos').setRequired(true).addChoices({ name: '8', value: 8 }, { name: '16', value: 16 }, { name: '32', value: 32 }, { name: '64', value: 64 }))
        .addIntegerOption((o) => o.setName('premio').setDescription('Pontos para o campeão').setMinValue(0).setMaxValue(100000))
        .addChannelOption((o) => o.setName('canal').setDescription('Onde anunciar (padrão: este canal)').addChannelTypes(discord_js_1.ChannelType.GuildText, discord_js_1.ChannelType.GuildAnnouncement)))
        .addSubcommand((s) => s.setName('iniciar').setDescription('(Staff) Fecha as inscrições e sorteia o chaveamento'))
        .addSubcommand((s) => s.setName('cancelar').setDescription('(Staff) Cancela a copa atual')),
    execute: async (i) => {
        const sub = i.options.getSubcommand();
        if (sub === 'ver')
            return i.reply(resp(await telaCopa(i.user.id)));
        if (!admin(i.member))
            return i.reply(resp({ embeds: [aviso('❌ Só a administração gerencia a copa.')] }));
        try {
            if (sub === 'criar') {
                const c = K.criarCopa(i.options.getString('nome', true), i.options.getInteger('vagas', true), i.options.getInteger('premio') ?? 0);
                const canal = i.options.getChannel('canal') ?? i.channel;
                V.opcao('copa_canal', canal.id);
                await canal.send({
                    embeds: [embed(`🏆 ${esc(c.nome)}: inscrições abertas!`).setDescription(`Mata-mata entre membros, **${c.vagas} vagas**.${c.premio ? ` Prêmio do campeão: **${fmt(c.premio)} pts**.` : ''}\n\nEm cada fase você enfrenta uma pessoa: quem fizer mais pontos de palpite na rodada passa. Não custa nada.`)],
                    components: [linha(botao('copa-entrar', 'Quero participar', '✍️', S.Success))],
                });
                return i.reply(resp({ embeds: [aviso(`✅ Copa criada e anunciada em <#${canal.id}>. Quando quiser começar, use \`/copa iniciar\`.`, VERDE)] }));
            }
            if (sub === 'iniciar') {
                const r = K.iniciarCopa();
                await anunciar(i.client, { embeds: [embed(`🏆 ${esc(r.copa.nome)}: começou!`).setDescription(`${r.participantes} participantes, chave de ${r.tamanho}.${r.folgas ? ` ${r.folgas} pessoa(s) sorteada(s) com folga na primeira fase.` : ''}\nVeja seu adversário em **/copa ver** ou na Central.`)] }, V.opcao('copa_canal'));
                return i.reply(resp({ embeds: [aviso('✅ Chaveamento sorteado. A primeira fase vale a próxima rodada com jogos pela frente.', VERDE)] }));
            }
            if (sub === 'cancelar') {
                const c = K.cancelarCopa();
                return i.reply(resp({ embeds: [aviso(`Copa **${esc(c.nome)}** cancelada.`, VERDE)] }));
            }
        }
        catch (e) {
            return i.reply(resp({ embeds: [aviso(`❌ ${e.message}`)] }));
        }
    },
};
const albumCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('album').setDescription('Álbum de figurinhas dos times: abra pacotes e troque repetidas'),
    execute: async (i) => i.reply(resp(telaAlbum(i.user.id))),
};
const numerosCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('meus-numeros').setDescription('Em quais times você mais acerta e mais erra')
        .addUserOption((o) => o.setName('membro').setDescription('Ver de outra pessoa')),
    execute: async (i) => i.reply(resp(await telaNumeros(i.user.id, i.options.getUser('membro')?.id ?? i.user.id))),
};
const compararCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('comparar').setDescription('Cara a cara entre você e outra pessoa')
        .addUserOption((o) => o.setName('membro').setDescription('Com quem comparar').setRequired(true)),
    execute: async (i) => {
        const alvo = i.options.getUser('membro', true);
        if (alvo.bot || alvo.id === i.user.id)
            return i.reply(resp({ embeds: [aviso('❌ Escolha outra pessoa da comunidade.')] }));
        return i.reply(resp(await telaComparacao(i.user.id, alvo.id)));
    },
};
const retroCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('retrospectiva').setDescription('Seus melhores momentos da temporada')
        .addUserOption((o) => o.setName('membro').setDescription('Ver de outra pessoa')),
    execute: async (i) => i.reply(resp(await telaRetro(i.user.id, i.options.getUser('membro')?.id ?? i.user.id))),
};
const configCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('config-jogos').setDescription('(Admin) Rei da rodada, divisões, álbum, loja de visuais e antifraude')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addSubcommand((s) => s.setName('ver').setDescription('Mostra a configuração atual'))
        .addSubcommand((s) => s.setName('rei').setDescription('Cargo e prêmio do Rei da rodada')
        .addRoleOption((o) => o.setName('cargo').setDescription('Cargo temporário do rei (vazio = sem cargo)'))
        .addIntegerOption((o) => o.setName('premio').setDescription('Pontos para o rei a cada rodada').setMinValue(0).setMaxValue(10000)))
        .addSubcommand((s) => s.setName('divisoes').setDescription('Tamanho das séries e prêmios dos campeões do mês')
        .addIntegerOption((o) => o.setName('tamanho').setDescription('Pessoas nas Séries A e B (padrão 20)').setMinValue(4).setMaxValue(200))
        .addIntegerOption((o) => o.setName('premio-a').setDescription('Campeão da Série A').setMinValue(0).setMaxValue(100000))
        .addIntegerOption((o) => o.setName('premio-b').setDescription('Campeão da Série B').setMinValue(0).setMaxValue(100000))
        .addIntegerOption((o) => o.setName('premio-c').setDescription('Campeão da Série C').setMinValue(0).setMaxValue(100000)))
        .addSubcommand((s) => s.setName('album').setDescription('Preço do pacote de figurinhas (0 = não vende)')
        .addIntegerOption((o) => o.setName('preco').setDescription('Pontos por pacote').setRequired(true).setMinValue(0).setMaxValue(10000)))
        .addSubcommand((s) => s.setName('loja').setDescription('Abre ou fecha a loja de visuais')
        .addBooleanOption((o) => o.setName('aberta').setDescription('Loja aberta?').setRequired(true)))
        .addSubcommand((s) => s.setName('cor-adicionar').setDescription('Põe um cargo de cor à venda na loja de visuais')
        .addRoleOption((o) => o.setName('cargo').setDescription('Cargo com a cor (fique abaixo do cargo do bot)').setRequired(true))
        .addIntegerOption((o) => o.setName('preco').setDescription('Preço em pontos').setRequired(true).setMinValue(1).setMaxValue(100000))
        .addStringOption((o) => o.setName('nome').setDescription('Nome na loja (padrão: nome do cargo)').setMaxLength(40)))
        .addSubcommand((s) => s.setName('cor-remover').setDescription('Tira um cargo de cor da loja')
        .addRoleOption((o) => o.setName('cargo').setDescription('Cargo').setRequired(true)))
        .addSubcommand((s) => s.setName('antifraude').setDescription('Regras de duelo e alerta de transferências')
        .addIntegerOption((o) => o.setName('idade-conta').setDescription('Dias mínimos de conta do Discord para duelar (0 = sem regra)').setMinValue(0).setMaxValue(365))
        .addIntegerOption((o) => o.setName('duelos-por-dupla').setDescription('Máximo de duelos entre as mesmas 2 pessoas em 30 dias (0 = sem limite)').setMinValue(0).setMaxValue(50))
        .addIntegerOption((o) => o.setName('alerta-transferencia').setDescription('Avisar quando uma pessoa mandar isso ou mais para outra em 24h (0 = desliga)').setMinValue(0).setMaxValue(1000000))),
    execute: async (i) => {
        if (!admin(i.member))
            return i.reply(resp({ embeds: [aviso('❌ Só a administração muda essa configuração.')] }));
        const sub = i.options.getSubcommand();
        const setar = (k, v) => { if (v !== null && v !== undefined) V.opcao(k, v); };
        if (sub === 'rei') {
            const cargo = i.options.getRole('cargo');
            V.opcao('rei_cargo_id', cargo?.id ?? '');
            setar('rei_premio', i.options.getInteger('premio'));
        }
        else if (sub === 'divisoes') {
            setar('div_tamanho', i.options.getInteger('tamanho'));
            setar('div_premio_1', i.options.getInteger('premio-a'));
            setar('div_premio_2', i.options.getInteger('premio-b'));
            setar('div_premio_3', i.options.getInteger('premio-c'));
        }
        else if (sub === 'album')
            setar('album_preco', i.options.getInteger('preco', true));
        else if (sub === 'loja')
            V.opcao('visuais_ativo', i.options.getBoolean('aberta', true) ? '1' : '0');
        else if (sub === 'cor-adicionar') {
            const r = i.options.getRole('cargo', true);
            V.setCor(r.id, i.options.getString('nome') ?? r.name, i.options.getInteger('preco', true), i.guildId);
        }
        else if (sub === 'cor-remover')
            V.setCor(i.options.getRole('cargo', true).id, null, null);
        else if (sub === 'antifraude') {
            setar('duelo_idade_conta_dias', i.options.getInteger('idade-conta'));
            setar('duelo_max_dupla', i.options.getInteger('duelos-por-dupla'));
            setar('alerta_transferencia', i.options.getInteger('alerta-transferencia'));
        }
        const o = (k) => V.opcao(k);
        const e = embed('⚙️ Configuração dos jogos').setDescription([
            `👑 **Rei da rodada:** cargo ${o('rei_cargo_id') ? `<@&${o('rei_cargo_id')}>` : '_nenhum_'} · prêmio ${fmt(o('rei_premio'))} pts`,
            `🏟️ **Divisões:** ${o('div_tamanho')} pessoas nas Séries A e B · prêmios ${fmt(o('div_premio_1'))} / ${fmt(o('div_premio_2'))} / ${fmt(o('div_premio_3'))} pts`,
            `📒 **Álbum:** pacote por ${Number(o('album_preco')) ? `${fmt(o('album_preco'))} pts` : '_não vende_'}`,
            `🎨 **Loja de visuais:** ${o('visuais_ativo') === '1' ? 'aberta' : 'fechada'} · cores: ${V.cores().map((c) => `<@&${c.roleId}> (${fmt(c.preco)})`).join(', ') || '_nenhuma_'}`,
            `🛡️ **Antifraude:** duelo exige conta com ${o('duelo_idade_conta_dias')} dias · até ${o('duelo_max_dupla')} duelos por dupla em 30 dias · alerta de transferência a partir de ${fmt(o('alerta_transferencia'))} pts em 24h`,
        ].join('\n'));
        return i.reply(resp({ embeds: [e] }));
    },
};

/* ================================================================ cliques */
async function responder(i, payload) {
    const efemera = i.message?.flags?.has?.(discord_js_1.MessageFlags.Ephemeral);
    if (i.isModalSubmit?.() && !i.isFromMessage?.())
        return i.reply({ ...payload, ...efemero });
    if (efemera)
        return i.update(payload);
    return i.reply({ ...payload, ...efemero });
}
async function tela(i, nome, arg) {
    const uid = i.user.id;
    switch (nome) {
        case 'visuais': return telaVisuais(uid);
        case 'vis': return telaVisuais(uid, ['titulo', 'moldura', 'selo', 'cor'].includes(arg) ? arg : 'titulo');
        case 'divisao': return telaDivisao(uid);
        case 'div': return telaDivisao(uid, Number(arg));
        case 'copa': return telaCopa(uid);
        case 'album': return telaAlbum(uid);
        case 'alb-trocar': return telaTrocaQuem();
        case 'numeros': return telaNumeros(uid);
        case 'comparar': return telaCompararEscolher();
        case 'retro': return telaRetro(uid);
        default: return null;
    }
}
async function lidar(i) {
    const partes = i.customId.split(':');
    const acao = partes[1];
    const uid = i.user.id;
    if (i.isButton()) {
        if (acao === 'vis-comprar') {
            try {
                const it = V.comprar(uid, partes[2], partes[3]);
                V.equipar(uid, partes[2], partes[3]);
                if (partes[2] === 'cor')
                    await aplicarCor(i.member, it.roleId);
                const t = telaVisuais(uid, partes[2]);
                t.embeds.unshift(aviso(`✅ Comprado e já em uso: **${esc(it.nome)}** (−${fmt(it.preco)} pts).`, VERDE));
                return responder(i, t);
            }
            catch (e) {
                const t = telaVisuais(uid, partes[2]);
                t.embeds.unshift(aviso(`❌ ${e.message}`));
                return responder(i, t);
            }
        }
        if (acao === 'copa-entrar' || acao === 'copa-sair') {
            try {
                if (acao === 'copa-entrar')
                    K.inscrever(uid);
                else
                    K.desinscrever(uid);
                const t = await telaCopa(uid);
                t.embeds.unshift(aviso(acao === 'copa-entrar' ? '✅ Inscrição feita! Você recebe o adversário quando a copa começar.' : 'Inscrição cancelada.', VERDE));
                return responder(i, t);
            }
            catch (e) {
                return responder(i, { embeds: [aviso(`❌ ${e.message}`)], components: [linha(menu())] });
            }
        }
        if (acao === 'alb-abrir') {
            try {
                return responder(i, telaPacoteAberto(uid, AL.abrirPacote(uid)));
            }
            catch (e) {
                const t = telaAlbum(uid);
                t.embeds.unshift(aviso(`❌ ${e.message}`));
                return responder(i, t);
            }
        }
        if (acao === 'alb-comprar') {
            const preco = V.opcaoNum('album_preco');
            return responder(i, {
                embeds: [embed('🛒 Comprar pacote').setDescription(`Um pacote com 3 figurinhas por **${fmt(preco)} pts**. Seu saldo: **${fmt((0, store_1.getSaldo)(uid))} pts**.\nLimite de 5 pacotes comprados por dia.`)],
                components: [linha(botao('alb-comprar-ok', `Comprar por ${fmt(preco)} pts`, '🛒', S.Success), botao('album', 'Cancelar', null))],
            });
        }
        if (acao === 'alb-comprar-ok') {
            try {
                AL.comprarPacote(uid);
                return responder(i, telaPacoteAberto(uid, AL.abrirPacote(uid)));
            }
            catch (e) {
                const t = telaAlbum(uid);
                t.embeds.unshift(aviso(`❌ ${e.message}`));
                return responder(i, t);
            }
        }
        if (acao === 'troca-sim' || acao === 'troca-nao') {
            try {
                const t = AL.responderTroca(Number(partes[2]), uid, acao === 'troca-sim');
                if (t.status === 'aceita') {
                    const premios = [...AL.pagarPremios(t.de_id), ...AL.pagarPremios(t.para_id)];
                    await i.update({ content: '', embeds: [aviso(`✅ Troca feita! <@${t.de_id}> recebeu **${nomeCarta(AL.carta(t.carta_para)).trim()}** e <@${t.para_id}> recebeu **${nomeCarta(AL.carta(t.carta_de)).trim()}**.${premios.length ? `\n🎉 ${premios.map((p) => `${p.rotulo} (+${p.pontos})`).join(', ')}` : ''}`, VERDE)], components: [], allowedMentions: { parse: [] } });
                }
                else {
                    await i.update({ content: '', embeds: [aviso(`Troca ${uid === t.de_id ? 'cancelada' : 'recusada'}.`, 0x95a5a6)], components: [], allowedMentions: { parse: [] } });
                }
            }
            catch (e) {
                await i.reply({ embeds: [aviso(`❌ ${e.message}`)], ...efemero });
            }
            return true;
        }
        const t = await tela(i, acao, partes[2]);
        return t ? responder(i, t) : false;
    }
    if (i.isStringSelectMenu()) {
        const v = i.values[0];
        if (acao === 'vis-ver')
            return responder(i, telaConfirmarCompra(uid, partes[2], v));
        if (acao === 'vis-usar') {
            try {
                const tipo = partes[2];
                const id = v === '__nenhum__' ? null : v;
                V.equipar(uid, tipo, id);
                if (tipo === 'cor')
                    await aplicarCor(i.member, id ? V.acharItem('cor', id)?.roleId : null);
                const t = telaVisuais(uid, tipo);
                t.embeds.unshift(aviso(id ? '✅ Pronto, já está em uso.' : 'Item tirado.', VERDE));
                return responder(i, t);
            }
            catch (e) {
                const t = telaVisuais(uid, partes[2]);
                t.embeds.unshift(aviso(`❌ ${e.message}`));
                return responder(i, t);
            }
        }
        if (acao === 'troca-oferta') {
            rascunho(uid, 'troca-oferta', v);
            const alvo = rascunho(uid, 'troca-alvo');
            return responder(i, alvo ? telaTrocaCartas(uid, alvo) : telaTrocaQuem());
        }
        if (acao === 'troca-pede') {
            const alvo = rascunho(uid, 'troca-alvo');
            const oferta = rascunho(uid, 'troca-oferta');
            if (!alvo || !oferta)
                return responder(i, telaTrocaQuem());
            try {
                const t = AL.proporTroca(uid, alvo, oferta, v);
                await i.channel.send(mensagemTroca(t));
                rascunho(uid, 'troca-oferta', null);
                return responder(i, { embeds: [aviso(`✅ Proposta enviada para <@${alvo}>. Ela tem 24 horas para aceitar.`, VERDE)], components: [linha(botao('album', 'Ver álbum', '📒'), menu())] });
            }
            catch (e) {
                const t = telaTrocaCartas(uid, alvo);
                t.embeds.unshift(aviso(`❌ ${e.message}`));
                return responder(i, t);
            }
        }
        return false;
    }
    if (i.isUserSelectMenu()) {
        const alvo = i.users.get(i.values[0]);
        if (!alvo || alvo.bot || alvo.id === uid)
            return responder(i, { embeds: [aviso('❌ Escolha outra pessoa da comunidade.')], components: [linha(menu())] });
        if (acao === 'troca-quem') {
            rascunho(uid, 'troca-alvo', alvo.id);
            rascunho(uid, 'troca-oferta', null);
            return responder(i, telaTrocaCartas(uid, alvo.id));
        }
        if (acao === 'comparar-quem')
            return responder(i, await telaComparacao(uid, alvo.id));
        return false;
    }
    return false;
}

/* ================================================================ rotinas */
async function anunciar(client, payload, canalId) {
    const L = require("../../services/liga");
    const outros = L.canaisAnuncio().filter((c) => !L.ehOficial(c.guildId)).map((c) => c.canal);
    const oficial = canalId || C.getConfig(guildId())?.canal_resumo_id;
    const canais = [...(oficial ? [oficial] : []), ...outros];
    if (!canais.length)
        return false;
    return (await L.enviarEmTodos(client, canais, { allowedMentions: { parse: [] }, ...payload })) > 0;
}
/** Cargo do rei em cada servidor da liga: tira de quem perdeu, dá a quem é rei e é membro dali. */
async function cargosReiNosServidores(client, r) {
    const L = require("../../services/liga");
    for (const s of L.servidoresAtivos().filter((x) => x.cargo_rei_id && !L.ehOficial(x.guild_id))) {
        const guild = await client.guilds.fetch(s.guild_id).catch(() => null);
        if (!guild)
            continue;
        for (const u of r.anteriores.filter((x) => !r.reis.includes(x))) {
            const m = await guild.members.fetch(u).catch(() => null);
            await m?.roles.remove(s.cargo_rei_id, 'Rei da rodada: nova rodada').catch(() => null);
        }
        for (const u of r.reis) {
            const m = await guild.members.fetch(u).catch(() => null);
            await m?.roles.add(s.cargo_rei_id, `Rei da ${r.rodada.numero_rodada}ª rodada`).catch(() => null);
        }
    }
}
async function rotinaRei(client) {
    const r = V.coroarRei();
    if (!r)
        return;
    const cargo = V.opcao('rei_cargo_id');
    if (cargo) {
        const guild = await client.guilds.fetch(guildId()).catch(() => null);
        for (const u of r.anteriores.filter((x) => !r.reis.includes(x))) {
            const m = await guild?.members.fetch(u).catch(() => null);
            await m?.roles.remove(cargo, 'Rei da rodada: nova rodada').catch(() => null);
        }
        for (const u of r.reis) {
            const m = await guild?.members.fetch(u).catch(() => null);
            await m?.roles.add(cargo, `Rei da ${r.rodada.numero_rodada}ª rodada`).catch((e) => logger_1.log.warn('Rei da rodada: não consegui dar o cargo:', e?.message ?? e));
        }
    }
    await cargosReiNosServidores(client, r).catch((e) => logger_1.log.warn('Rei da rodada nos servidores:', e?.message ?? e));
    const lista = r.reis.map((u) => `<@${u}>`).join(', ');
    await anunciar(client, {
        embeds: [embed(`👑 Rei${r.reis.length > 1 ? 's' : ''} da ${r.rodada.numero_rodada}ª rodada`).setDescription(`${lista} fe${r.reis.length > 1 ? 'zeram' : 'z'} **${fmt(r.pontos)} pts** de palpite, o melhor da rodada.${r.premio ? ` Prêmio: **+${fmt(r.premio)} pts**.` : ''}${cargo ? `\nO cargo <@&${cargo}> fica até a próxima rodada.` : ''}`)],
    });
}
async function rotinaDivisoes(client) {
    const atual = K.mesBR();
    const r = K.fecharMes(K.mesAnterior(atual));
    K.garantirMes(atual);
    if (!r || !r.campeoes.length)
        return;
    await anunciar(client, {
        embeds: [embed(`🏟️ Divisões: fim de ${r.nomeMes}`).setDescription([
                ...r.campeoes.map((c) => `🥇 **${c.nome}:** <@${c.userId}> com ${fmt(c.pontos)} pts${c.premio ? ` (+${fmt(c.premio)} pts)` : ''}`),
                '',
                r.subiram.length ? `⬆️ Subiram: ${r.subiram.slice(0, 15).map((s) => `<@${s.userId}> (${s.para})`).join(', ')}` : '',
                'As séries do novo mês já estão valendo. Veja a sua em **/divisao** ou na Central.',
            ].filter((x) => x !== '').join('\n'))],
    });
}
async function rotinaCopa(client) {
    for (const ev of K.avancarCopa()) {
        const canal = V.opcao('copa_canal');
        if (ev.tipo === 'campeao') {
            await anunciar(client, { embeds: [embed(`🏆 ${esc(ev.copa.nome)}: temos campeão!`).setDescription(`🥇 <@${ev.campeao}>${ev.premio ? ` leva **${fmt(ev.premio)} pts**` : ''}.\n🥈 Vice: <@${ev.vice}>.`)] }, canal);
        }
        else if (ev.tipo === 'fase_decidida') {
            const linhas = ev.jogos.filter((j) => j.b_id).slice(0, 16).map((j) => `${j.vencedor_id === j.a_id ? '✅ ' : ''}<@${j.a_id}> **${j.pontos_a} x ${j.pontos_b}** <@${j.b_id}>${j.vencedor_id === j.b_id ? ' ✅' : ''}`);
            await anunciar(client, { embeds: [embed(`🏆 ${esc(ev.copa.nome)}: ${ev.fase} decidida`).setDescription(`Resultado da ${ev.rodada}ª rodada:\n\n${linhas.join('\n')}`)] }, canal);
        }
        else if (ev.tipo === 'nova_fase' || ev.tipo === 'fase_rodada') {
            if (ev.rodada)
                await anunciar(client, { embeds: [embed(`🏆 ${esc(ev.copa.nome)}: ${ev.fase}`).setDescription(`Vale a **${ev.rodada}ª rodada**. Palpite em todos os jogos para passar de fase! Veja seu adversário em **/copa ver**.`)] }, canal);
        }
    }
}
async function rotinaPacotes() {
    AL.distribuirPacotes();
}
async function rotinaPush() {
    await require("../../services/push").lembretesPush();
}
function seguro(nome, fn) {
    return async () => {
        if ((0, maintenanceMode_1.isMaintenanceActive)())
            return;
        try {
            await fn();
        }
        catch (e) {
            logger_1.log.error(`[temporada] rotina ${nome} falhou:`, e);
            try {
                require("../../services/extras").registrarFalhaRotina(nome, e);
            }
            catch { /* sem extras */ }
        }
    };
}

/* ================================================================ módulo */
exports.temporadaModule = {
    id: 'temporada',
    label: 'Visuais, divisões, copa, álbum e análises',
    commands: [visuaisCommand, divisaoCommand, copaCommand, albumCommand, numerosCommand, compararCommand, retroCommand, configCommand],
    handleInteraction: async (i) => {
        if (!('customId' in i) || typeof i.customId !== 'string' || !i.customId.startsWith('tp:'))
            return false;
        const r = await lidar(i);
        if (r === false && i.isRepliable() && !i.replied)
            await i.reply({ embeds: [aviso('Essa opção não existe mais. Abra a Central de novo.')], ...efemero });
        return true;
    },
    onReady: async () => {
        V.db();
        K.db();
        AL.db();
        K.garantirMes();
    },
    registerJobs: (client) => {
        const tz = { timezone: 'America/Sao_Paulo' };
        node_cron_1.default.schedule('5,15,25,35,45,55 * * * *', seguro('rei-copa-pacotes', async () => {
            await rotinaRei(client);
            await rotinaCopa(client);
            await rotinaPacotes();
        }), tz);
        node_cron_1.default.schedule('8,18,28,38,48,58 * * * *', seguro('push', rotinaPush), tz);
        node_cron_1.default.schedule('10 0 1 * *', seguro('divisoes', () => rotinaDivisoes(client)), tz);
        node_cron_1.default.schedule('30 6 * * *', seguro('divisoes-diario', () => rotinaDivisoes(client)), tz);
    },
};
exports._interno = { telaVisuais, telaConfirmarCompra, telaDivisao, telaCopa, telaAlbum, telaPacoteAberto, telaTrocaQuem, telaTrocaCartas, telaNumeros, telaCompararEscolher, telaComparacao, telaRetro, rotinaRei, rotinaDivisoes, rotinaCopa, lidar };
