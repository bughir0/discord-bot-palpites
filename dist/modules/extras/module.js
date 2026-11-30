"use strict";
/**
 * Segunda leva: /missoes, /coringa, /bolao-temporada, /meu-time, /torcidas, /indicacao, /economia,
 * /relatorio-mes e /equipe (configuração). Rotinas: backup diário, alertas ao dono, relatório mensal,
 * pagamento de coringa, zebra e indicação, e avisos de gol ao vivo.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.extrasModule = void 0;
const discord_js_1 = require("discord.js");
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("../../config");
const X = require("../../services/extras");
const C = require("../../services/comunidade");
const estatisticas_1 = require("../../services/estatisticas");
const configService_1 = require("../../services/configService");
const rodadaService_1 = require("../../services/rodadaService");
const pontuacao_1 = require("../../services/pontuacao");
const discord_admin_1 = require("../../utils/discord-admin");
const maintenanceMode_1 = require("../../services/maintenanceMode");
const logger_1 = require("../../utils/logger");

const COR = 0xf7b731;
const VERDE = 0x2ecc71;
const MEDALHAS = ['🥇', '🥈', '🥉'];
const fmt = (n) => Number(n ?? 0).toLocaleString('pt-BR');
const esc = (s) => String(s ?? '').replace(/([*_`~|>\\])/g, '\\$1');
const pl = (n, um, varios) => `${fmt(n)} ${n === 1 ? um : varios}`;
const ts = (iso, f = 'f') => `<t:${Math.floor(new Date(iso).getTime() / 1000)}:${f}>`;
const efemero = { flags: discord_js_1.MessageFlags.Ephemeral };
const erro = (t) => ({ embeds: [new discord_js_1.EmbedBuilder().setColor(0xe74c3c).setDescription(`❌ ${t}`)], ...efemero });
const ok = (t) => ({ embeds: [new discord_js_1.EmbedBuilder().setColor(VERDE).setDescription(`✅ ${t}`)], ...efemero });
const guildId = () => config_1.env.discordGuildId;
const admin = (m) => !!m && (0, discord_admin_1.isSiteAdmin)(m);
const staff = (m) => !!m?.permissions && (m.permissions.has(discord_js_1.PermissionFlagsBits.ManageEvents) || admin(m));
function barra(v, alvo, larg = 10) {
    const c = Math.round((Math.min(v, alvo) / Math.max(1, alvo)) * larg);
    return '▰'.repeat(c) + '▱'.repeat(larg - c);
}
function rodadaAberta() {
    const cfg = configService_1.configService.getOrCreate(guildId());
    return rodadaService_1.rodadaService.getRodadaAberta(guildId(), cfg.campeonato_id);
}
async function nomes(ids) {
    const p = await (0, estatisticas_1.resolverPessoas)(ids);
    return (id) => p(id, (0, estatisticas_1.nomeReserva)(id)).nome;
}

/* ================================================================ /missoes */
function telaMissoes(userId) {
    const p = X.progressoMissoes(userId);
    const linhas = p.lista.map((m) => {
        const estado = m.resgatada ? '✅ resgatada' : m.feita ? '🎁 pronta para resgatar' : `\`${barra(m.progresso, m.alvo)}\` ${m.progresso}/${m.alvo}`;
        return `${m.emoji} **${m.nome}** · ${m.descricao}\n${estado}`;
    });
    const pendente = p.lista.some((m) => m.feita && !m.resgatada) || (p.todas && !p.bonusResgatado);
    const e = new discord_js_1.EmbedBuilder().setColor(COR).setTitle('🗓️ Missões da semana')
        .setDescription(linhas.join('\n\n') + `\n\n💰 **${fmt(p.premio)} pts** por missão, e mais **${fmt(p.premio)} pts** por completar as três.\nNovas missões ${ts(p.fimSemana, 'R')}.`);
    const comps = [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder().setCustomId('missoes:resgatar').setLabel(pendente ? 'Resgatar prêmios' : 'Nada para resgatar ainda')
            .setStyle(pendente ? discord_js_1.ButtonStyle.Success : discord_js_1.ButtonStyle.Secondary).setDisabled(!pendente || p.premio <= 0))];
    return { embeds: [e], components: comps };
}
const missoesCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('missoes').setDescription('Suas 3 missões da semana e os prêmios em pontos'),
    execute: async (i) => i.reply({ ...telaMissoes(i.user.id), ...efemero }),
};

/* ================================================================ /coringa */
const coringaCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('coringa')
        .setDescription('Escolha o jogo coringa da rodada: o que seu palpite render nele vem em dobro na carteira')
        .addIntegerOption((o) => o.setName('jogo').setDescription('Comece a digitar o nome de um time').setRequired(false).setAutocomplete(true)),
    execute: async (i) => {
        if (!Number(X.cfg().coringa_ativo))
            return i.reply(erro('O jogo coringa está desligado no momento.'));
        const r = rodadaAberta();
        if (!r)
            return i.reply(erro('Não há rodada aberta agora.'));
        const jogo = i.options.getInteger('jogo');
        if (jogo == null) {
            const c = X.getCoringa(r.id, i.user.id);
            return i.reply({
                embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🃏 Coringa da ${r.numero_rodada}ª rodada`)
                        .setDescription(c ? `Seu coringa: **${c.time_mandante} x ${c.time_visitante}** (${ts(c.data_realizacao_iso)}).\nPode trocar até o jogo começar.` : 'Você ainda não escolheu. Use `/coringa jogo:` e escolha um jogo que ainda não começou.')
                        .setFooter({ text: 'O que o palpite render no jogo coringa entra de novo na carteira. Sem palpite no jogo, não rende nada.' })],
                ...efemero,
            });
        }
        const partida = rodadaService_1.rodadaService.getPartida(r.id, jogo);
        if (!partida || !(0, pontuacao_1.partidaAbertaParaPalpite)(partida.status, partida.data_realizacao_iso, partida.processada))
            return i.reply(erro('Escolha um jogo desta rodada que ainda não começou.'));
        try {
            const c = X.escolherCoringa(r.id, i.user.id, partida);
            const temPalpite = rodadaService_1.rodadaService.getPalpitesUsuario(r.id, i.user.id).some((p) => p.partida_id === jogo);
            return i.reply(ok(`🃏 Coringa: **${c.time_mandante} x ${c.time_visitante}**.${temPalpite ? '' : '\n⚠️ Você ainda não palpitou nesse jogo; sem palpite o coringa não rende.'}`));
        }
        catch (e) {
            return i.reply(erro(e.message));
        }
    },
};
async function autocompleteJogo(i) {
    const r = rodadaAberta();
    const q = String(i.options.getFocused() ?? '').toLowerCase();
    const jogos = r ? rodadaService_1.rodadaService.getPartidasRodada(r.id)
        .filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada))
        .filter((p) => `${p.time_mandante} ${p.time_visitante}`.toLowerCase().includes(q)) : [];
    await i.respond(jogos.slice(0, 25).map((p) => ({ name: `${p.time_mandante} x ${p.time_visitante}`.slice(0, 100), value: p.partida_id })));
}

/* ================================================================ times e torcidas */
async function autocompleteTime(i) {
    const q = String(i.options.getFocused() ?? '').toLowerCase();
    const extra = i.commandName === 'meu-time' ? ['Nenhum (tirar meu time)'] : [];
    const times = [...extra, ...X.listaTimes()].filter((t) => t.toLowerCase().includes(q));
    await i.respond(times.slice(0, 25).map((t) => ({ name: t, value: t })));
}
const meuTimeCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('meu-time').setDescription('Escolha seu time do coração e entre na disputa das torcidas')
        .addStringOption((o) => o.setName('time').setDescription('Comece a digitar').setRequired(true).setAutocomplete(true)),
    execute: async (i) => {
        const escolhido = i.options.getString('time', true);
        const tirar = escolhido.startsWith('Nenhum');
        const time = tirar ? null : X.listaTimes().find((t) => t.toLowerCase() === escolhido.toLowerCase());
        if (!tirar && !time)
            return i.reply(erro('Escolha um time da lista.'));
        await aplicarTime(i.member, i.user.id, time);
        return i.reply(ok(tirar ? 'Você saiu da disputa das torcidas.' : `Agora você torce pelo **${esc(time)}** na disputa das torcidas. Veja com \`/torcidas\`.`));
    },
};
/** Grava o time e troca o cargo do time, se a administração configurou (/equipe cargo-time). */
async function aplicarTime(membro, userId, time) {
    const anterior = X.setTime(userId, time);
    // Os cargos de time existem num servidor só: só mexe se o cargo for deste servidor.
    const deste = (id) => !!id && (!membro?.guild || membro.guild.roles.cache.has(id));
    try {
        if (!deste(X.cargoDoTime(anterior)) && !deste(X.cargoDoTime(time)))
            return anterior;
        const velho = X.cargoDoTime(anterior);
        if (velho && velho !== X.cargoDoTime(time))
            await membro?.roles?.remove(velho);
        const novo = X.cargoDoTime(time);
        if (novo)
            await membro?.roles?.add(novo);
    }
    catch (e) {
        logger_1.log.warn('meu-time: não consegui mexer no cargo:', e?.message ?? e);
    }
    return anterior;
}
function telaTorcidas(escopo, userId) {
    const lista = X.rankingTorcidas(escopo);
    const meu = X.getTime(userId);
    const linhas = lista.slice(0, 15).map((t, k) => `${MEDALHAS[k] ?? `\`${String(k + 1).padStart(2)}.\``} **${esc(t.time)}**${t.time === meu ? ' ⭐' : ''} · ${t.media} pts por torcedor · ${pl(t.jogaram, 'torcedor', 'torcedores')} · ${pl(t.exatos, 'exato', 'exatos')}`);
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🏟️ Disputa das torcidas · ${escopo === 'rodada' ? 'última rodada' : 'temporada'}`)
        .setDescription(linhas.join('\n') || 'Ainda não há torcidas com 2 ou mais torcedores palpitando. Escolha o seu time!')
        .setFooter({ text: 'Média de pontos de palpite por torcedor que palpitou · mínimo 2 torcedores' });
}
function telaBolao(userId) {
    const e = X.bolaoEstado();
    const c = X.cfg();
    if (!e.edicao)
        return new discord_js_1.EmbedBuilder().setColor(COR).setTitle('🏆 Bolão da temporada').setDescription('Ainda não tem bolão aberto. A equipe avisa quando abrir!');
    const b = X.getBolao(userId);
    const r = X.resumoBolao();
    const lista = (arr) => arr.map(([t, n]) => `${esc(t)} (${n})`).join(', ') || '_ninguém ainda_';
    const estado = { aberto: '🟢 aberto para palpites', fechado: '🔒 fechado, esperando o fim do campeonato', encerrado: '🏁 encerrado' }[e.status];
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🏆 Bolão da temporada · ${e.edicao}`)
        .setDescription(`${estado} · ${pl(r.total, 'pessoa palpitou', 'pessoas palpitaram')}\nPrêmios: campeão **${fmt(c.bolao_premio_campeao)}**, cada rebaixado **${fmt(c.bolao_premio_rebaixado)}**, artilheiro **${fmt(c.bolao_premio_artilheiro)}** pts.`)
        .addFields({ name: 'Seu palpite', value: b ? `🏆 ${esc(b.campeao)}\n⬇️ ${b.rebaixados.map(esc).join(', ')}${b.artilheiro ? `\n⚽ ${esc(b.artilheiro)}` : ''}` : '_Você ainda não palpitou._' }, { name: 'Campeões mais escolhidos', value: lista(r.campeoes), inline: true }, { name: 'Rebaixados mais escolhidos', value: lista(r.rebaixados), inline: true });
}
function telaIndicacoes(userId) {
    const premio = Number(X.cfg().convite_premio) || 0;
    const l = X.indicacoesDe(userId);
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle('🎁 Indicação premiada')
        .setDescription((l.length ? `**Quem você trouxe:**\n${l.map((x) => `${x.pago ? '✅' : '⏳'} <@${x.convidado_id}>${x.pago ? ` · +${fmt(premio)} pts` : ' · falta palpitar em 3 rodadas'}`).join('\n')}\n\n` : '') +
        `Quando alguém que você trouxe palpita em 3 rodadas, você ganha **${fmt(premio)} pts** e a pessoa ganha **${fmt(Math.ceil(premio / 2))}** de boas-vindas.\nEntrou agora por convite? Diga abaixo quem te chamou (vale até 14 dias depois de entrar).`);
}
const torcidasCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('torcidas').setDescription('Qual torcida da comunidade palpita melhor')
        .addStringOption((o) => o.setName('periodo').setDescription('Padrão: temporada').setRequired(false)
        .addChoices({ name: 'Temporada', value: 'temporada' }, { name: 'Última rodada', value: 'rodada' })),
    execute: async (i) => {
        const escopo = i.options.getString('periodo') ?? 'temporada';
        const lista = X.rankingTorcidas(escopo);
        const meu = X.getTime(i.user.id);
        const linhas = lista.slice(0, 15).map((t, k) => `${MEDALHAS[k] ?? `\`${String(k + 1).padStart(2)}.\``} **${esc(t.time)}**${t.time === meu ? ' ⭐' : ''} · ${t.media} pts por torcedor · ${pl(t.jogaram, 'torcedor', 'torcedores')} · ${pl(t.exatos, 'exato', 'exatos')}`);
        return i.reply({
            embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🏟️ Disputa das torcidas · ${escopo === 'rodada' ? 'última rodada' : 'temporada'}`)
                    .setDescription(linhas.join('\n') || 'Ainda não há torcidas com 2 ou mais torcedores palpitando. Escolha o seu com `/meu-time`.')
                    .setFooter({ text: 'Média de pontos de palpite por torcedor que palpitou · mínimo 2 torcedores' })],
        });
    },
};

/* ================================================================ /bolao-temporada */
function opcoesTimes(s, pref, n, req) {
    for (let k = 1; k <= n; k++)
        s.addStringOption((o) => o.setName(`${pref}${n > 1 ? k : ''}`).setDescription(n > 1 ? `${k}º time` : 'Time').setRequired(req).setAutocomplete(true));
    return s;
}
const bolaoCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('bolao-temporada').setDescription('Bolão da temporada: campeão, rebaixados e artilheiro')
        .addSubcommand((s) => {
        s.setName('palpitar').setDescription('Faz ou muda seu palpite (até a staff fechar)');
        s.addStringOption((o) => o.setName('campeao').setDescription('Quem vai ser campeão').setRequired(true).setAutocomplete(true));
        opcoesTimes(s, 'rebaixado', 4, true);
        return s.addStringOption((o) => o.setName('artilheiro').setDescription('Nome do artilheiro (opcional)').setRequired(false).setMaxLength(60));
    })
        .addSubcommand((s) => s.setName('ver').setDescription('Seu palpite e o que a comunidade escolheu'))
        .addSubcommand((s) => s.setName('abrir').setDescription('Staff: abre uma edição nova')
        .addStringOption((o) => o.setName('edicao').setDescription('Ex.: Brasileirão 2027').setRequired(true).setMaxLength(40)))
        .addSubcommand((s) => s.setName('fechar').setDescription('Staff: trava os palpites (a temporada começou)'))
        .addSubcommand((s) => {
        s.setName('resultado').setDescription('Staff: informa o resultado oficial e paga quem acertou');
        s.addStringOption((o) => o.setName('campeao').setDescription('Campeão').setRequired(true).setAutocomplete(true));
        opcoesTimes(s, 'rebaixado', 4, true);
        return s.addStringOption((o) => o.setName('artilheiro').setDescription('Artilheiro (opcional)').setRequired(false).setMaxLength(60));
    })
        .addSubcommand((s) => s.setName('premios').setDescription('Staff: quanto vale cada acerto')
        .addIntegerOption((o) => o.setName('campeao').setDescription('Pontos por acertar o campeão').setRequired(true).setMinValue(0).setMaxValue(100000))
        .addIntegerOption((o) => o.setName('rebaixado').setDescription('Pontos por rebaixado certo').setRequired(true).setMinValue(0).setMaxValue(100000))
        .addIntegerOption((o) => o.setName('artilheiro').setDescription('Pontos por acertar o artilheiro').setRequired(true).setMinValue(0).setMaxValue(100000))),
    execute: async (i) => {
        const sub = i.options.getSubcommand();
        const e = X.bolaoEstado();
        const c = X.cfg();
        if (['abrir', 'fechar', 'resultado', 'premios'].includes(sub) && !staff(i.member))
            return i.reply(erro('Só a staff mexe no bolão da temporada.'));
        try {
            if (sub === 'palpitar') {
                const b = X.salvarBolao(i.user.id, i.options.getString('campeao', true), [1, 2, 3, 4].map((k) => i.options.getString(`rebaixado${k}`, true)), i.options.getString('artilheiro'));
                return i.reply(ok(`Palpite salvo para **${esc(e.edicao)}**:\n🏆 ${esc(b.campeao)}\n⬇️ ${b.rebaixados.map(esc).join(', ')}${b.artilheiro ? `\n⚽ ${esc(b.artilheiro)}` : ''}\nDá para mudar até a staff fechar.`));
            }
            if (sub === 'ver') {
                if (!e.edicao)
                    return i.reply(erro('Ainda não teve bolão da temporada.'));
                const b = X.getBolao(i.user.id);
                const r = X.resumoBolao();
                const lista = (arr) => arr.map(([t, n]) => `${esc(t)} (${n})`).join(', ') || '_ninguém ainda_';
                const estado = { aberto: '🟢 aberto para palpites', fechado: '🔒 fechado, esperando o fim do campeonato', encerrado: '🏁 encerrado' }[e.status];
                return i.reply({
                    embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`🏆 Bolão da temporada · ${e.edicao}`)
                            .setDescription(`${estado} · ${pl(r.total, 'pessoa palpitou', 'pessoas palpitaram')}\nPrêmios: campeão **${fmt(c.bolao_premio_campeao)}**, cada rebaixado **${fmt(c.bolao_premio_rebaixado)}**, artilheiro **${fmt(c.bolao_premio_artilheiro)}** pts.`)
                            .addFields({ name: 'Seu palpite', value: b ? `🏆 ${esc(b.campeao)}\n⬇️ ${b.rebaixados.map(esc).join(', ')}${b.artilheiro ? `\n⚽ ${esc(b.artilheiro)}` : ''}` : '_Você não palpitou._' }, { name: 'Campeões mais escolhidos', value: lista(r.campeoes), inline: true }, { name: 'Rebaixados mais escolhidos', value: lista(r.rebaixados), inline: true })],
                    ...efemero,
                });
            }
            if (sub === 'abrir') {
                if (e.status === 'aberto' || e.status === 'fechado')
                    return i.reply(erro(`A edição **${esc(e.edicao)}** ainda está em andamento. Informe o resultado dela primeiro.`));
                X.setBolaoEstado({ edicao: i.options.getString('edicao', true), status: 'aberto', abertoEm: new Date().toISOString() });
                return i.reply({ content: `🏆 **Bolão da temporada aberto: ${esc(i.options.getString('edicao', true))}!** Palpite campeão, 4 rebaixados e artilheiro com \`/bolao-temporada palpitar\`.` });
            }
            if (sub === 'fechar') {
                if (e.status !== 'aberto')
                    return i.reply(erro('O bolão não está aberto.'));
                X.setBolaoEstado({ ...e, status: 'fechado', fechadoEm: new Date().toISOString() });
                return i.reply(ok(`Palpites do bolão **${esc(e.edicao)}** travados (${X.resumoBolao().total} participantes).`));
            }
            if (sub === 'premios') {
                X.setCfg({ bolao_premio_campeao: i.options.getInteger('campeao', true), bolao_premio_rebaixado: i.options.getInteger('rebaixado', true), bolao_premio_artilheiro: i.options.getInteger('artilheiro', true) });
                return i.reply(ok('Prêmios do bolão atualizados.'));
            }
            if (sub === 'resultado') {
                await i.deferReply();
                const r = X.resolverBolao(i.options.getString('campeao', true), [1, 2, 3, 4].map((k) => i.options.getString(`rebaixado${k}`, true)), i.options.getString('artilheiro'));
                const n = await nomes(r.ganhadores.map((g) => g.userId));
                const linhas = r.ganhadores.slice(0, 15).map((g, k) => `${MEDALHAS[k] ?? '•'} **${esc(n(g.userId))}** · +${fmt(g.pontos)} pts (${g.acertos.join(', ')})`);
                return i.editReply({
                    embeds: [new discord_js_1.EmbedBuilder().setColor(VERDE).setTitle(`🏁 Bolão ${r.edicao}: resultado`)
                            .setDescription(`${pl(r.participantes, 'participante', 'participantes')} · ${pl(r.ganhadores.length, 'pessoa pontuou', 'pessoas pontuaram')}\n\n${linhas.join('\n') || 'Ninguém acertou nada desta vez.'}`)],
                });
            }
        }
        catch (err) {
            return i.deferred ? i.editReply({ content: `❌ ${err.message}` }) : i.reply(erro(err.message));
        }
    },
};

/* ================================================================ /indicacao */
const indicacaoCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('indicacao').setDescription('Indicação premiada: quem trouxe gente nova ganha pontos')
        .addSubcommand((s) => s.setName('quem-me-indicou').setDescription('Diga quem te convidou (vale até 14 dias depois de entrar)')
        .addUserOption((o) => o.setName('membro').setDescription('Quem te convidou').setRequired(true)))
        .addSubcommand((s) => s.setName('minhas').setDescription('Quem você indicou e o que já rendeu')),
    execute: async (i) => {
        const premio = Number(X.cfg().convite_premio) || 0;
        if (i.options.getSubcommand() === 'minhas') {
            const l = X.indicacoesDe(i.user.id);
            return i.reply({
                embeds: [new discord_js_1.EmbedBuilder().setColor(COR).setTitle('🤝 Suas indicações')
                        .setDescription((l.map((x) => `${x.pago ? '✅' : '⏳'} <@${x.convidado_id}>${x.pago ? ` · +${fmt(premio)} pts` : ' · falta palpitar em 3 rodadas'}`).join('\n') || 'Ninguém registrou você como padrinho ainda.') +
                        `\n\nQuando alguém que você trouxe palpita em 3 rodadas, você ganha **${fmt(premio)} pts** e a pessoa ganha **${fmt(Math.ceil(premio / 2))}** de boas-vindas.`)],
                ...efemero,
            });
        }
        const padrinho = i.options.getUser('membro', true);
        if (padrinho.bot)
            return i.reply(erro('Escolha a pessoa que te convidou.'));
        try {
            X.registrarIndicacao(i.user.id, padrinho.id, i.member?.joinedTimestamp ?? 0, i.user.createdTimestamp);
            return i.reply(ok(`Registrado: <@${padrinho.id}> te indicou. Quando você palpitar em 3 rodadas, ele ganha **${fmt(premio)} pts** e você **${fmt(Math.ceil(premio / 2))}**.`));
        }
        catch (e) {
            return i.reply(erro(e.message));
        }
    },
};

/* ================================================================ /economia e /relatorio-mes */
function embedEconomia(dias) {
    const e = X.economia(dias);
    const delta = (a, b) => (b ? ` (${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}% vs. ${dias} dias antes)` : '');
    const linhas = e.fontes.slice(0, 15).map((f) => `• **${f.fonte}** · ${f.entrou ? `+${fmt(f.entrou)}` : ''}${f.entrou && f.saiu ? ' / ' : ''}${f.saiu ? `−${fmt(f.saiu)}` : ''}`);
    const semanas = e.semanas.slice(-8).map((s) => `\`${s.semana}\` +${fmt(s.entrou)} / −${fmt(s.saiu)}`);
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`💰 Economia de pontos · últimos ${dias} dias`)
        .setDescription([
        `📥 Entraram **${fmt(e.entrou)}** pts${delta(e.entrou, e.entrouAntes)}`,
        `📤 Saíram **${fmt(e.saiu)}** pts${delta(e.saiu, e.saiuAntes)}`,
        `🧮 Saldo do período: **${e.entrou - e.saiu >= 0 ? '+' : ''}${fmt(e.entrou - e.saiu)}** pts`,
        `🏦 Em circulação agora: **${fmt(e.emCirculacao)}** pts com ${pl(e.pessoasComSaldo, 'pessoa', 'pessoas')}`,
    ].join('\n'))
        .addFields({ name: 'Por origem', value: linhas.join('\n').slice(0, 1024) || '_Nada no período._' }, { name: 'Semanas (ano-semana)', value: semanas.join('\n') || '_Sem dados._' })
        .setFooter({ text: 'Reset de temporada fica de fora. Entrada = pontos criados; saída = gastos (apostas, loja, fichas).' });
}
const economiaCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('economia').setDescription('Staff: de onde os pontos vêm e para onde vão')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addIntegerOption((o) => o.setName('dias').setDescription('Período (padrão 7)').setRequired(false).setMinValue(1).setMaxValue(180)),
    execute: async (i) => (admin(i.member) ? i.reply({ embeds: [embedEconomia(i.options.getInteger('dias') ?? 7)], ...efemero }) : i.reply(erro('Só a administração.'))),
};
function mesAnterior() {
    const br = new Date(Date.now() - 3 * 3600_000);
    return new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function embedRelatorio(ym) {
    const r = X.relatorioMensal(ym);
    const nomeMes = `${MESES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
    const var_ = r.ativosAntes ? ` (${r.ativos >= r.ativosAntes ? '+' : ''}${r.ativos - r.ativosAntes} vs. mês anterior)` : '';
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle(`📋 Relatório de ${nomeMes}`)
        .setDescription([
        `👥 **${fmt(r.ativos)}** pessoas ativas${var_}`,
        `🆕 **${fmt(r.novos)}** participaram pela primeira vez`,
        r.retencao != null ? `🔁 **${r.retencao}%** de quem estava ativo no mês anterior voltou (${pl(r.sumiram, 'pessoa sumiu', 'pessoas sumiram')})` : null,
        `⚽ **${fmt(r.palpites)}** palpites · 🎉 **${fmt(r.eventos)}** eventos, média de ${r.mediaPorEvento} pessoas`,
        `💰 Pontos: +${fmt(r.pontosEntraram)} / −${fmt(r.pontosSairam)}`,
    ].filter(Boolean).join('\n'))
        .addFields({ name: 'Eventos com mais gente', value: r.topEventos.map((e, k) => `${MEDALHAS[k]} ${esc(e.nome)} · ${e.pessoas} pessoas`).join('\n') || '_Nenhum evento._' });
}
const relatorioCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('relatorio-mes').setDescription('Staff: crescimento, retenção e eventos de um mês')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addStringOption((o) => o.setName('mes').setDescription('AAAA-MM (padrão: mês passado)').setRequired(false).setMinLength(7).setMaxLength(7)),
    execute: async (i) => {
        if (!admin(i.member))
            return i.reply(erro('Só a administração.'));
        const mes = i.options.getString('mes') ?? mesAnterior();
        if (!/^\d{4}-\d{2}$/.test(mes))
            return i.reply(erro('Use o formato AAAA-MM, por exemplo 2026-11.'));
        return i.reply({ embeds: [embedRelatorio(mes)], ...efemero });
    },
};

/* ================================================================ /equipe (configuração) */
const equipeCommand = {
    data: new discord_js_1.SlashCommandBuilder().setName('equipe').setDescription('Administração: canais, prêmios, backup e times')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addSubcommand((s) => s.setName('ver').setDescription('Mostra tudo o que está configurado'))
        .addSubcommand((s) => s.setName('canais').setDescription('Canais da equipe (relatório e alertas), do backup e dos avisos ao vivo')
        .addChannelOption((o) => o.setName('equipe').setDescription('Relatório mensal e alertas').addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
        .addChannelOption((o) => o.setName('backup').setDescription('Recebe o arquivo do banco todo dia (canal PRIVADO)').addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false))
        .addChannelOption((o) => o.setName('ao-vivo').setDescription('Avisos de gol e fim de jogo').addChannelTypes(discord_js_1.ChannelType.GuildText, discord_js_1.ChannelType.GuildAnnouncement).setRequired(false))
        .addBooleanOption((o) => o.setName('limpar').setDescription('Desliga os canais não informados').setRequired(false)))
        .addSubcommand((s) => s.setName('premios').setDescription('Prêmios das missões e da indicação, e o jogo coringa')
        .addIntegerOption((o) => o.setName('missao').setDescription('Pontos por missão (0 = sem prêmio)').setRequired(false).setMinValue(0).setMaxValue(10000))
        .addIntegerOption((o) => o.setName('indicacao').setDescription('Pontos por indicação (0 = desligado)').setRequired(false).setMinValue(0).setMaxValue(10000))
        .addBooleanOption((o) => o.setName('coringa').setDescription('Jogo coringa ligado').setRequired(false)))
        .addSubcommand((s) => s.setName('zebra').setDescription('Bônus para quem ganha Pimentinhas apostando no resultado que pouca gente escolheu')
        .addIntegerOption((o) => o.setName('limiar').setDescription('% máx. de palpites no resultado (ex.: 25). 0 = desligado').setRequired(true).setMinValue(0).setMaxValue(50))
        .addIntegerOption((o) => o.setName('multiplicador').setDescription('Bônus = aposta × este número (padrão 1)').setRequired(false).setMinValue(1).setMaxValue(5)))
        .addSubcommand((s) => s.setName('cargo-time').setDescription('Cargo dado a quem escolhe um time em /meu-time')
        .addStringOption((o) => o.setName('time').setDescription('Time').setRequired(true).setAutocomplete(true))
        .addRoleOption((o) => o.setName('cargo').setDescription('Cargo (vazio = remover)').setRequired(false)))
        .addSubcommand((s) => s.setName('backup').setDescription('Faz um backup do banco agora')),
    execute: async (i) => {
        if (!admin(i.member))
            return i.reply(erro('Só a administração mexe nisso.'));
        const sub = i.options.getSubcommand();
        if (sub === 'canais') {
            const limpar = i.options.getBoolean('limpar') ?? false;
            const campos = {};
            for (const [op, col] of [['equipe', 'canal_equipe_id'], ['backup', 'canal_backup_id'], ['ao-vivo', 'canal_ao_vivo_id']]) {
                const ch = i.options.getChannel(op);
                if (ch)
                    campos[col] = ch.id;
                else if (limpar)
                    campos[col] = null;
            }
            X.setCfg(campos);
            return i.reply({ embeds: [embedConfig()], ...efemero });
        }
        if (sub === 'premios') {
            const m = i.options.getInteger('missao');
            const ind = i.options.getInteger('indicacao');
            const cor = i.options.getBoolean('coringa');
            X.setCfg({ ...(m != null ? { missoes_premio: m } : {}), ...(ind != null ? { convite_premio: ind } : {}), ...(cor != null ? { coringa_ativo: cor ? 1 : 0 } : {}) });
            return i.reply({ embeds: [embedConfig()], ...efemero });
        }
        if (sub === 'zebra') {
            const limiar = i.options.getInteger('limiar', true);
            if (limiar > 0 && !Number(X.cfg().zebra_limiar))
                X.marcarZebrasAntigas();
            X.setCfg({ zebra_limiar: limiar, zebra_mult: i.options.getInteger('multiplicador') ?? 1 });
            return i.reply({ embeds: [embedConfig()], ...efemero });
        }
        if (sub === 'cargo-time') {
            const time = X.listaTimes().find((t) => t.toLowerCase() === i.options.getString('time', true).toLowerCase());
            if (!time)
                return i.reply(erro('Escolha um time da lista.'));
            const cargo = i.options.getRole('cargo');
            X.setCargoTime(time, cargo?.id ?? null);
            return i.reply(ok(cargo ? `Quem escolher **${esc(time)}** em \`/meu-time\` ganha <@&${cargo.id}>. (Quem já escolheu recebe ao escolher de novo.)` : `Cargo do ${esc(time)} removido.`));
        }
        if (sub === 'backup') {
            await i.deferReply(efemero);
            const r = await rotinaBackup(i.client);
            return i.editReply(`💾 Backup feito: \`${r.nome}\` (${(r.bytes / 1024 / 1024).toFixed(2)} MB). ${r.enviado ? `Enviado em <#${r.enviado}>.` : 'Guardado só no servidor (configure `/equipe canais backup:` para receber no Discord).'}`);
        }
        return i.reply({ embeds: [embedConfig()], ...efemero });
    },
};
function embedConfig() {
    const c = X.cfg();
    const canal = (id) => (id ? `<#${id}>` : '_desligado_');
    const b = X.listarBackups();
    return new discord_js_1.EmbedBuilder().setColor(COR).setTitle('⚙️ Equipe').setDescription([
        `📋 Canal da equipe (relatório mensal e alertas): ${canal(c.canal_equipe_id)}`,
        `💾 Canal do backup: ${canal(c.canal_backup_id)} · ${b.length} backups guardados no servidor${b[0] ? `, último \`${b[0].nome}\`` : ''}`,
        `⚽ Avisos ao vivo: ${canal(c.canal_ao_vivo_id)}`,
        `🗓️ Prêmio por missão: **${fmt(c.missoes_premio)}** pts`,
        `🃏 Jogo coringa: **${Number(c.coringa_ativo) ? 'ligado' : 'desligado'}**`,
        `🦓 Bônus de zebra: ${Number(c.zebra_limiar) ? `ligado, resultado com até **${c.zebra_limiar}%** dos palpites paga +${c.zebra_mult}× a aposta` : '_desligado_'}`,
        `🤝 Indicação: **${fmt(c.convite_premio)}** pts para o padrinho`,
        `🏆 Bolão da temporada: campeão ${fmt(c.bolao_premio_campeao)}, rebaixado ${fmt(c.bolao_premio_rebaixado)}, artilheiro ${fmt(c.bolao_premio_artilheiro)} pts`,
    ].join('\n')).setFooter({ text: 'Alertas também vão por DM para o dono do bot (MAINTENANCE_OWNER_ID).' });
}

/* ================================================================ rotinas */
async function enviarCanal(client, id, payload) {
    if (!id)
        return false;
    try {
        const ch = await client.channels.fetch(id);
        if (!ch?.isTextBased())
            return false;
        await ch.send(payload);
        return true;
    }
    catch (e) {
        logger_1.log.warn(`extras: não consegui mandar no canal ${id}:`, e?.message ?? e);
        return false;
    }
}
async function dm(client, userId, payload) {
    try {
        const u = await client.users.fetch(userId);
        await u.send(payload);
        return true;
    }
    catch {
        return false;
    }
}
async function rotinaBackup(client) {
    const r = await X.fazerBackup();
    const c = X.cfg();
    let enviado = null;
    if (c.canal_backup_id && r.bytes < 24 * 1024 * 1024) {
        const okEnvio = await enviarCanal(client, c.canal_backup_id, {
            content: `💾 Backup diário do banco (${(r.bytes / 1024 / 1024).toFixed(2)} MB, gzip). **Contém dados de membros: mantenha este canal privado.**\nPara restaurar: descompacte, renomeie para \`palpites.db\` e envie no lugar de \`data/palpites.db\` com o bot parado.`,
            files: [new discord_js_1.AttachmentBuilder(r.arquivo, { name: r.nome })],
        });
        if (okEnvio)
            enviado = c.canal_backup_id;
    }
    else if (c.canal_backup_id) {
        await enviarCanal(client, c.canal_equipe_id ?? c.canal_backup_id, { content: `💾 Backup feito (${(r.bytes / 1024 / 1024).toFixed(1)} MB), grande demais para o Discord. Ficou guardado em \`data/backups\`.` });
    }
    return { ...r, enviado };
}
async function rotinaAlertas(client) {
    const alertas = X.verificarAlertas();
    if (!alertas.length)
        return;
    const e = new discord_js_1.EmbedBuilder().setColor(0xe67e22).setTitle('🚨 Alerta do Palpito').setDescription(alertas.join('\n\n').slice(0, 4000)).setTimestamp(new Date());
    await dm(client, maintenanceMode_1.MAINTENANCE_OWNER_ID, { embeds: [e] });
    await enviarCanal(client, X.cfg().canal_equipe_id, { embeds: [e] });
}
async function rotinaPagamentos(client) {
    X.pagarCoringas();
    for (const z of X.pagarZebras()) {
        await dm(client, z.userId, { embeds: [new discord_js_1.EmbedBuilder().setColor(VERDE).setTitle('🦓 Bônus de zebra!')
                    .setDescription(`Você ganhou Pimentinhas em **${esc(z.jogo)}**, resultado que só ${z.pct}% da comunidade apostou. Bônus: **+${fmt(z.bonus)} pts**.`)] });
    }
    for (const p of X.pagarIndicacoes()) {
        await dm(client, p.padrinho, { embeds: [new discord_js_1.EmbedBuilder().setColor(VERDE).setTitle('🤝 Indicação premiada')
                    .setDescription(`<@${p.convidado}>, que você trouxe, já palpitou em 3 rodadas. Você ganhou **+${fmt(p.premio)} pts**.`)] });
    }
}
async function rotinaAoVivo(client) {
    const L = require("../../services/liga");
    const canais = L.canaisAoVivo(X.cfg().canal_ao_vivo_id);
    if (!canais.length)
        return;
    const { getApiUsageToday } = require("../../services/apiQuota");
    const { buscarRodada, isApiQuotaExhausted } = require("../../services/apiFutebol");
    const db = C.db();
    for (const r of rodadaService_1.rodadaService.getRodadasAtivas().filter((x) => x.guild_id === guildId())) {
        const vivos = rodadaService_1.rodadaService.getPartidasRodada(r.id).filter((p) => {
            const k = Date.parse(p.data_realizacao_iso);
            return !p.processada && k <= Date.now() && Date.now() <= k + 150 * 60_000
                && Number(db.prepare(`SELECT COUNT(*) AS n FROM palpites WHERE rodada_id = ? AND partida_id = ?`).get(r.id, p.partida_id).n) >= 3;
        });
        if (!vivos.length)
            continue;
        const u = getApiUsageToday();
        if (isApiQuotaExhausted() || u.remaining < 40) {
            logger_1.log.once('ao-vivo-cota', 3 * 3600_000, 'warn', 'Avisos ao vivo pausados para poupar a cota da API.');
            return;
        }
        const api = await buscarRodada(r.campeonato_id, r.numero_rodada);
        for (const p of vivos) {
            const a = api.partidas?.find((x) => x.partida_id === p.partida_id);
            if (!a)
                continue;
            for (const ev of X.registrarAoVivo(r.id, p, a)) {
                const placar = `${p.time_mandante} **${ev.m} x ${ev.v}** ${p.time_visitante}`;
                const texto = ev.tipo === 'gol'
                    ? `⚽ **GOL do ${esc(ev.marcou)}!**\n${placar}\n${ev.vivos} de ${ev.total} palpites ainda podem cravar o placar.`
                    : `🏁 **Fim de jogo:** ${placar}\n${ev.cravaram ? `🎯 ${pl(ev.cravaram, 'pessoa cravou', 'pessoas cravaram')}!` : 'Ninguém cravou o placar.'} A pontuação sai com a conferência dos resultados.`;
                await L.enviarEmTodos(client, canais, { content: texto, allowedMentions: { parse: [] } });
            }
        }
    }
}
async function rotinaRelatorio(client) {
    const c = X.cfg();
    if (!c.canal_equipe_id)
        return;
    const mes = mesAnterior();
    if (X.kv('ultimo_relatorio') === mes)
        return;
    if (await enviarCanal(client, c.canal_equipe_id, { embeds: [embedRelatorio(mes), embedEconomia(30)] }))
        X.kv('ultimo_relatorio', mes);
}
function seguro(nome, fn) {
    return async () => {
        if ((0, maintenanceMode_1.isMaintenanceActive)() && nome !== 'backup' && nome !== 'alertas')
            return;
        try {
            await fn();
        }
        catch (e) {
            logger_1.log.error(`[extras] rotina ${nome} falhou:`, e);
            X.registrarFalhaRotina(nome, e);
        }
    };
}

/* ================================================================ módulo */
exports.extrasModule = {
    id: 'extras',
    label: 'Missões, coringa, bolão e operação',
    commands: [missoesCommand, coringaCommand, bolaoCommand, meuTimeCommand, torcidasCommand, indicacaoCommand, economiaCommand, relatorioCommand, equipeCommand],
    handleInteraction: async (i) => {
        if (i.isAutocomplete()) {
            if (i.commandName === 'coringa') {
                await autocompleteJogo(i);
                return true;
            }
            if (['meu-time', 'bolao-temporada', 'equipe'].includes(i.commandName)) {
                await autocompleteTime(i);
                return true;
            }
            return false;
        }
        if (i.isButton() && i.customId === 'missoes:resgatar') {
            const r = X.resgatarMissoes(i.user.id);
            await i.update(telaMissoes(i.user.id));
            await i.followUp(r.total ? ok(`+${fmt(r.total)} pts na carteira (${r.pagas.join(', ')}).`) : erro('Nada para resgatar agora.'));
            return true;
        }
        return false;
    },
    onReady: async () => {
        X.db();
    },
    registerJobs: (client) => {
        const tz = { timezone: 'America/Sao_Paulo' };
        node_cron_1.default.schedule('0 4 * * *', seguro('backup', () => rotinaBackup(client)), tz);
        node_cron_1.default.schedule('*/30 * * * *', seguro('alertas', () => rotinaAlertas(client)), tz);
        node_cron_1.default.schedule('3,13,23,33,43,53 * * * *', seguro('pagamentos', () => rotinaPagamentos(client)), tz);
        node_cron_1.default.schedule('*/15 * * * *', seguro('ao-vivo', () => rotinaAoVivo(client)), tz);
        node_cron_1.default.schedule('0 10 1-3 * *', seguro('relatorio', () => rotinaRelatorio(client)), tz);
    },
};
exports._interno = { telaMissoes, embedEconomia, embedRelatorio, embedConfig, rotinaBackup, rotinaPagamentos };
Object.assign(exports, { telaMissoes, aplicarTime, telaTorcidas, telaBolao, telaIndicacoes });
