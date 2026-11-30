"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.commands = exports.resultado = exports.configCmd = exports.proximosJogos = exports.ranking = exports.meusPalpites = exports.apostar = exports.palpite = exports.reabrirRodada = exports.fecharRodada = exports.reenviarRodada = exports.abrirRodada = void 0;
exports.handleButton = handleButton;
exports.replyApostaChzSelect = (...a) => replyApostaChzSelect(...a);
exports.handleSelectMenu = handleSelectMenu;
exports.handleModal = handleModal;
exports.isAdmin = isAdmin;
const discord_js_1 = require("discord.js");
const apiFutebol_1 = require("../services/apiFutebol");
const configService_1 = require("../services/configService");
const pontuacao_1 = require("../services/pontuacao");
const publicarResultados_1 = require("../services/publicarResultados");
const rodadaService_1 = require("../services/rodadaService");
const publicarRodada_1 = require("../services/publicarRodada");
const abrirRodada_1 = require("../jobs/abrirRodada");
const apostas_1 = require("../services/apostas");
const store_1 = require("../modules/points/store");
const chz_store_1 = require("../modules/chz/store");
const chz_bets_1 = require("../modules/chz/bets");
const chz_amount_1 = require("../modules/chz/amount");
const chz_ui_1 = require("../modules/chz/ui");
const season_store_1 = require("../modules/seasons/store");
const season_announce_1 = require("../modules/seasons/announce");
const logger_1 = require("../utils/logger");
const builders_1 = require("../embeds/builders");
const database_1 = require("../db/database");
const helpers_1 = require("../utils/helpers");
function isAdmin(interaction) {
    const member = interaction.member;
    if (!member || !('permissions' in member))
        return false;
    const perms = member.permissions;
    if (typeof perms === 'string')
        return false;
    return perms.has(discord_js_1.PermissionFlagsBits.ManageGuild);
}
async function denyUnlessAdmin(interaction) {
    if (isAdmin(interaction))
        return true;
    if (interaction.deferred || interaction.replied) {
        await interaction.editReply({
            embeds: [(0, builders_1.buildErrorEmbed)('Apenas administradores podem usar este comando.')],
        });
    }
    else {
        await interaction.reply({
            embeds: [(0, builders_1.buildErrorEmbed)('Apenas administradores podem usar este comando.')],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
    }
    return false;
}
/** Sugestões para o campo "jogo" (jogos abertos da rodada, filtrados pelo que foi digitado). */
async function handleAutocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'jogo' || !interaction.guildId) {
        await interaction.respond([]);
        return;
    }
    const rodada = rodadaService_1.rodadaService.getRodadaAberta(require("../config").env.discordGuildId);
    if (!rodada) {
        await interaction.respond([]);
        return;
    }
    const busca = String(focused.value ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const opcoes = partidasAbertas(rodadaService_1.rodadaService.getPartidasRodada(rodada.id))
        .filter((p) => {
        const nome = `${p.time_mandante} ${p.time_visitante}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        return !busca || nome.includes(busca) || String(p.partida_id).startsWith(busca);
    })
        .slice(0, 25)
        .map((p) => ({ name: `${p.time_mandante} x ${p.time_visitante} · ${(0, helpers_1.formatDate)(p.data_realizacao_iso)}`.slice(0, 100), value: p.partida_id }));
    await interaction.respond(opcoes);
}
exports.handleAutocomplete = handleAutocomplete;
exports.opcoesJogosAbertos = function opcoesJogosAbertos(guildId, texto) {
    const rodada = rodadaService_1.rodadaService.getRodadaAberta(require("../config").env.discordGuildId);
    if (!rodada)
        return [];
    const busca = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return partidasAbertas(rodadaService_1.rodadaService.getPartidasRodada(rodada.id))
        .filter((p) => {
        const nome = `${p.time_mandante} ${p.time_visitante}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        return !busca || nome.includes(busca);
    })
        .slice(0, 25)
        .map((p) => ({ name: `${p.time_mandante} x ${p.time_visitante} · ${(0, helpers_1.formatDate)(p.data_realizacao_iso)}`.slice(0, 100), value: p.partida_id }));
};
function partidasAbertas(partidas) {
    return partidas.filter((p) => (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada));
}
/** Jogos que o membro ainda pode palpitar (abertos e sem palpite registrado) */
function partidasDisponiveisParaUsuario(rodadaId, userId) {
    const palpitados = new Set(rodadaService_1.rodadaService.getPalpitesUsuario(rodadaId, userId).map((p) => p.partida_id));
    return partidasAbertas(rodadaService_1.rodadaService.getPartidasRodada(rodadaId)).filter((p) => !palpitados.has(p.partida_id));
}
/** Jogos abertos em que o membro ainda não tem aposta pendente */
function partidasDisponiveisParaAposta(rodadaId, userId) {
    const apostados = new Set(rodadaService_1.rodadaService
        .getPalpitesUsuario(rodadaId, userId)
        .filter((p) => p.aposta > 0 && p.aposta_status === 'pending')
        .map((p) => p.partida_id));
    return partidasAbertas(rodadaService_1.rodadaService.getPartidasRodada(rodadaId)).filter((p) => !apostados.has(p.partida_id));
}
/** Jogos abertos sem aposta CHZ pendente deste membro */
function partidasDisponiveisParaApostaChz(rodadaId, userId) {
    return partidasAbertas(rodadaService_1.rodadaService.getPartidasRodada(rodadaId)).filter((p) => !(0, chz_bets_1.getPendingBet)(rodadaId, p.partida_id, userId));
}
async function replyPalpiteSelect(interaction, rodadaId) {
    const todasAbertas = partidasAbertas(rodadaService_1.rodadaService.getPartidasRodada(rodadaId));
    if (todasAbertas.length === 0) {
        await interaction.reply({
            embeds: [(0, builders_1.buildErrorEmbed)('Nenhum jogo aberto para palpite no momento.')],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    const meus = new Map(rodadaService_1.rodadaService.getPalpitesUsuario(rodadaId, interaction.user.id).map((p) => [p.partida_id, p]));
    const palpitados = todasAbertas.filter((p) => meus.has(p.partida_id)).length;
    // Faltando primeiro; os já palpitados aparecem depois, para editar.
    const ordenadas = [...todasAbertas.filter((p) => !meus.has(p.partida_id)), ...todasAbertas.filter((p) => meus.has(p.partida_id))];
    const opcoes = ordenadas.slice(0, 25).map((p) => {
        const meu = meus.get(p.partida_id);
        return new discord_js_1.StringSelectMenuOptionBuilder()
            .setLabel(`${p.time_mandante} X ${p.time_visitante}`.slice(0, 100))
            .setDescription((meu ? `✏️ Seu palpite: ${meu.palpite_mandante}x${meu.palpite_visitante} · toque para editar` : (0, helpers_1.formatDate)(p.data_realizacao_iso)).slice(0, 100))
            .setValue(String(p.partida_id))
            .setEmoji(meu ? '✏️' : '⚽');
    });
    const select = new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
        .setCustomId(`select-partida:${rodadaId}`)
        .setPlaceholder(palpitados === todasAbertas.length ? 'Escolha um jogo para editar' : 'Escolha o jogo para palpitar')
        .addOptions(opcoes));
    const content = palpitados === todasAbertas.length
        ? `✅ **Você já palpitou nos ${todasAbertas.length} jogos abertos.** Escolha um para editar o placar:`
        : palpitados > 0
            ? `⚽ **Escolha o jogo** · **${palpitados}/${todasAbertas.length}** já palpitados _(os ✏️ podem ser editados)_`
            : '⚽ **Escolha o jogo** que deseja palpitar:';
    await interaction.reply({
        content,
        components: [select],
        flags: discord_js_1.MessageFlags.Ephemeral,
    });
}
async function replyApostaSelect(interaction, rodadaId) {
    const config = configService_1.configService.getOrCreate(interaction.guildId);
    const disponiveis = partidasDisponiveisParaAposta(rodadaId, interaction.user.id);
    const saldo = (0, store_1.getSaldo)(interaction.user.id);
    if (disponiveis.length === 0) {
        await interaction.reply({
            embeds: [
                (0, builders_1.buildSuccessEmbed)('🌶️ Palpito Pimentinhas', 'Você já usou o Palpito Pimentinhas em todos os jogos abertos desta rodada, ou não há jogos disponíveis.', config.cor_embed),
            ],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    const select = (0, builders_1.buildPartidaSelect)(rodadaId, disponiveis, {
        selectCustomId: `select-aposta:${rodadaId}`,
        placeholder: 'Escolha o jogo para o Palpito Pimentinhas',
        emoji: '🌶️',
    });
    const mult = configService_1.configService.getApostaMultipliers(config);
    await interaction.reply({
        content: `🌶️ **Palpito Pimentinhas** · saldo **${saldo} pts**\n` +
            `🎯 Exato paga **${mult.exato}x** · ✅ Vencedor paga **${mult.vencedor}x** · erro perde os pontos.`,
        components: select ? [select] : [],
        flags: discord_js_1.MessageFlags.Ephemeral,
    });
}
async function replyApostaChzSelect(interaction, rodadaId) {
    const chzConfig = (0, chz_store_1.getConfig)();
    if (!chzConfig.enabled) {
        await interaction.reply({
            embeds: [
                (0, builders_1.buildErrorEmbed)('As apostas em CHZ estão desativadas no momento. Use **/chz depositar** quando o sistema estiver ativo, ou fale com a administração.'),
            ],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    const disponiveis = partidasDisponiveisParaApostaChz(rodadaId, interaction.user.id);
    const saldo = (0, chz_store_1.getBalance)(interaction.user.id);
    if (disponiveis.length === 0) {
        await interaction.reply({
            embeds: [
                (0, builders_1.buildSuccessEmbed)('💰 Palpito CHZ/Fan Token', 'Você já usou o Palpito CHZ/Fan Token em todos os jogos abertos desta rodada, ou não há jogos disponíveis.'),
            ],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    const select = (0, builders_1.buildPartidaSelect)(rodadaId, disponiveis, {
        selectCustomId: `select-aposta-chz:${rodadaId}`,
        placeholder: 'Escolha o jogo para apostar com CHZ',
        emoji: '💰',
    });
    await interaction.reply({
        content: `💰 **Palpito CHZ/Fan Token** · saldo **${(0, chz_amount_1.formatChzLabel)(saldo)}**\n` +
            `🎯 Exato paga **${chzConfig.mult_exato}x** · ✅ Vencedor paga **${chzConfig.mult_vencedor}x**\n` +
            `Aposta: **${(0, chz_amount_1.formatChzLabel)(chzConfig.bet_min_wei)}** a **${(0, chz_amount_1.formatChzLabel)(chzConfig.bet_max_wei)}** · sem saldo? use \`/chz depositar\`.`,
        components: select ? [select] : [],
        flags: discord_js_1.MessageFlags.Ephemeral,
    });
}
exports.abrirRodada = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('abrir-rodada')
        .setDescription('Abre a rodada vigente da API (pula as que já passaram)')
        .addIntegerOption((opt) => opt
        .setName('rodada')
        .setDescription('Número (vazio = vigente na API, não a última do servidor)')
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(38))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild),
    async execute(interaction) {
        if (!interaction.guildId || !interaction.channelId)
            return;
        if (!(await denyUnlessAdmin(interaction)))
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        try {
            const config = configService_1.configService.getOrCreate(interaction.guildId);
            const canalId = config.canal_palpites_id ?? interaction.channelId;
            const numeroRodadaOption = interaction.options.getInteger('rodada');
            const abrir = async (numero, rodadaApiCache, extra) => {
                const { rodada, partidas, encerradaAnterior } = await rodadaService_1.rodadaService.abrirRodada(require("../config").env.discordGuildId, canalId, numero, config.campeonato_id, rodadaApiCache);
                const fechada = extra?.rodadaEncerrada ?? encerradaAnterior;
                if (fechada) {
                    await (0, publicarRodada_1.marcarRodadaFechadaNoCanal)(interaction.client, fechada, config);
                }
                await (0, publicarRodada_1.publicarEmbedRodada)(interaction.client, rodada, partidas, config, canalId);
                const notaAtrasada = extra?.encerradaAtrasada
                    ? `\n\nA **${extra.encerradaAtrasada}ª rodada** estava atrasada e foi encerrada para abrir a atual.`
                    : '';
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('✅ Rodada aberta!', `A **${numero}ª rodada** foi publicada em <#${canalId}> com **${partidas.length} jogos**.` +
                            (extra?.apiAtual && extra.apiAtual !== numero
                                ? `\nAPI: rodada vigente **${extra.apiAtual}**.`
                                : '') +
                            notaAtrasada, config.cor_embed),
                    ],
                });
            };
            if (numeroRodadaOption) {
                await abrir(numeroRodadaOption);
                return;
            }
            const resultado = await rodadaService_1.rodadaService.detectarProximaRodadaAbertaApi(require("../config").env.discordGuildId, config.campeonato_id);
            switch (resultado.tipo) {
                case 'abrir':
                    await abrir(resultado.numero, resultado.rodadaApi, {
                        apiAtual: resultado.apiAtual,
                        encerradaAtrasada: resultado.encerradaAtrasada,
                        rodadaEncerrada: resultado.rodadaEncerrada,
                    });
                    return;
                case 'ja_em_andamento':
                    await interaction.editReply({
                        embeds: [
                            (0, builders_1.buildErrorEmbed)(`A **${resultado.numero}ª rodada** ainda está **${resultado.status}** e tem jogos para palpitar.\n` +
                                (resultado.apiAtual ? `_Rodada atual na API: **${resultado.apiAtual}ª**._\n` : '') +
                                `Use \`/fechar-rodada\` se quiser encerrar, ou informe o número (ex.: \`/abrir-rodada rodada:22\`).`),
                        ],
                    });
                    return;
                case 'aguardar':
                    await interaction.editReply({
                        embeds: [
                            (0, builders_1.buildErrorEmbed)(`A API está na **${resultado.apiAtual ?? resultado.tentou}ª rodada**, mas ainda não há jogos agendados para abrir (tentou até a **${resultado.tentou}ª**).\n` +
                                `Tente de novo mais tarde ou informe o número manualmente.`),
                        ],
                    });
                    return;
                case 'erro':
                    await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(resultado.motivo)] });
                    return;
            }
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.reenviarRodada = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('reenviar-rodada')
        .setDescription('Republica o embed da rodada aberta (ex.: mensagem apagada)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild),
    async execute(interaction) {
        if (!interaction.guildId || !interaction.channelId)
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        if (!(await denyUnlessAdmin(interaction)))
            return;
        try {
            const config = configService_1.configService.getOrCreate(interaction.guildId);
            const canalId = config.canal_palpites_id ?? interaction.channelId;
            const { rodada, partidas } = rodadaService_1.rodadaService.getDadosRodadaAberta(require("../config").env.discordGuildId);
            await (0, publicarRodada_1.publicarEmbedRodada)(interaction.client, rodada, partidas, config, canalId);
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildSuccessEmbed)('✅ Embed reenviado!', `A **${rodada.numero_rodada}ª rodada** foi publicada novamente em <#${canalId}> (**${partidas.length} jogos**).`, config.cor_embed),
                ],
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.fecharRodada = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('fechar-rodada')
        .setDescription('Encerra palpites da rodada aberta')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        if (!(await denyUnlessAdmin(interaction)))
            return;
        try {
            const config = configService_1.configService.getOrCreate(interaction.guildId);
            const rodada = rodadaService_1.rodadaService.fecharRodada(require("../config").env.discordGuildId);
            await (0, publicarRodada_1.marcarRodadaFechadaNoCanal)(interaction.client, rodada, config);
            let extraAuto = '';
            if (config.auto_abrir_rodada && config.canal_palpites_id) {
                try {
                    const abriu = await (0, abrirRodada_1.tentarAbrirRodadaGuild)(interaction.client, require("../config").env.discordGuildId);
                    if (abriu)
                        extraAuto = `\n\n${abriu.replace(/^guild \S+: /, 'Abertura automática: ')}.`;
                }
                catch (err) {
                    extraAuto = `\n\nNão foi possível abrir a próxima automaticamente: ${err instanceof Error ? err.message : 'erro'}. Use \`/abrir-rodada\`.`;
                }
            }
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildSuccessEmbed)('🔒 Rodada fechada', `A rodada **${rodada.numero_rodada}** não aceita mais palpites.` + extraAuto, config.cor_embed),
                ],
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.reabrirRodada = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('reabrir-rodada')
        .setDescription('Reabre uma rodada do Brasileirão fechada por engano')
        .addIntegerOption((opt) => opt
        .setName('rodada')
        .setDescription('Número da rodada a reabrir (ex.: 19)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(38))
        .addBooleanOption((opt) => opt.setName('republicar').setDescription('Republicar embed no canal de palpites (padrão: sim)'))
        .addBooleanOption((opt) => opt.setName('forcar').setDescription('Rodada já finalizada: zera resultados e reabre (cuidado)'))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild),
    async execute(interaction) {
        if (!interaction.guildId || !interaction.channelId)
            return;
        if (!(await denyUnlessAdmin(interaction)))
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        try {
            const config = configService_1.configService.getOrCreate(interaction.guildId);
            const numeroRodada = interaction.options.getInteger('rodada', true);
            const republicar = interaction.options.getBoolean('republicar') ?? true;
            const forcar = interaction.options.getBoolean('forcar') ?? false;
            const canalId = config.canal_palpites_id ?? interaction.channelId;
            const resultado = await rodadaService_1.rodadaService.reabrirRodada(require("../config").env.discordGuildId, numeroRodada, config.campeonato_id, { forcar });
            const { rodada, partidas, jaEstavaAberta, resetResultados } = resultado;
            let embedRepublicado = false;
            if (republicar) {
                const pub = await (0, publicarRodada_1.garantirEmbedRodadaPublicado)(interaction.client, rodada, partidas, config, canalId);
                embedRepublicado = pub.publicado;
            }
            else {
                await (0, publicarRodada_1.sincronizarBotoesRodada)(interaction.client, rodada);
            }
            const linhas = [
                jaEstavaAberta
                    ? `A **${numeroRodada}ª rodada** já estava aberta.`
                    : `A **${numeroRodada}ª rodada** foi reaberta para palpites.`,
                `**${partidas.length}** jogos cadastrados.`,
            ];
            if (resetResultados) {
                linhas.push('⚠️ Resultados e pontuação da rodada foram **zerados** (`forcar:true`).');
            }
            if (republicar) {
                linhas.push(embedRepublicado
                    ? `Embed publicado em <#${canalId}>.`
                    : `Embed já existia em <#${canalId}> — botões atualizados.`);
            }
            if (!jaEstavaAberta) {
                logger_1.log.info(`Rodada ${numeroRodada} reaberta por ${interaction.user.tag} (guild ${interaction.guildId})${resetResultados ? ' [forcar]' : ''}`);
            }
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildSuccessEmbed)(jaEstavaAberta ? 'ℹ️ Rodada já aberta' : '✅ Rodada reaberta!', linhas.join('\n'), config.cor_embed),
                ],
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.palpite = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('palpite')
        .setDescription('Palpito Grátis: crava o placar de um jogo da rodada')
        .addIntegerOption((opt) => opt.setName('jogo').setDescription('Comece a digitar o nome de um time').setRequired(true).setAutocomplete(true))
        .addIntegerOption((opt) => opt.setName('mandante').setDescription('Gols do time mandante').setRequired(true).setMinValue(0).setMaxValue(20))
        .addIntegerOption((opt) => opt.setName('visitante').setDescription('Gols do time visitante').setRequired(true).setMinValue(0).setMaxValue(20)),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        try {
            const rodada = rodadaService_1.rodadaService.getRodadaAberta(require("../config").env.discordGuildId);
            if (!rodada) {
                await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)('Nenhuma rodada aberta no momento.')] });
                return;
            }
            const partidaId = interaction.options.getInteger('jogo', true);
            const mandante = interaction.options.getInteger('mandante', true);
            const visitante = interaction.options.getInteger('visitante', true);
            const aposta = null; // pimentinhas agora é /pimentinhas
            const config = configService_1.configService.getOrCreate(interaction.guildId);
            const existente = rodadaService_1.rodadaService
                .getPalpitesUsuario(rodada.id, interaction.user.id)
                .find((p) => p.partida_id === partidaId);
            if (aposta) {
                (0, apostas_1.registrarPalpiteComAposta)(rodada.id, partidaId, interaction.user.id, interaction.user.username, mandante, visitante, aposta);
            }
            else {
                rodadaService_1.rodadaService.salvarPalpite(rodada.id, partidaId, interaction.user.id, interaction.user.username, mandante, visitante);
            }
            const partida = rodadaService_1.rodadaService.getPartida(rodada.id, partidaId);
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildPalpiteConfirmEmbed)(partida, mandante, visitante, config, Boolean(existente), aposta
                        ? { contexto: 'aposta', aposta, saldo: (0, store_1.getSaldo)(interaction.user.id), rodada }
                        : { contexto: 'free', rodada }),
                ],
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.apostar = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('pimentinhas')
        .setDescription('Palpito Pimentinhas: coloca pontos no palpite (exato e vencedor multiplicam)')
        .addIntegerOption((opt) => opt.setName('jogo').setDescription('Comece a digitar o nome de um time').setRequired(true).setAutocomplete(true))
        .addIntegerOption((opt) => opt.setName('mandante').setDescription('Gols do time mandante').setRequired(true).setMinValue(0).setMaxValue(20))
        .addIntegerOption((opt) => opt.setName('visitante').setDescription('Gols do time visitante').setRequired(true).setMinValue(0).setMaxValue(20))
        .addIntegerOption((opt) => opt.setName('pontos').setDescription('Quantas pimentinhas (pontos) colocar').setRequired(true).setMinValue(1)),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        try {
            const rodada = rodadaService_1.rodadaService.getRodadaAberta(require("../config").env.discordGuildId);
            if (!rodada) {
                await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)('Nenhuma rodada aberta no momento.')] });
                return;
            }
            const partidaId = interaction.options.getInteger('jogo', true);
            const mandante = interaction.options.getInteger('mandante', true);
            const visitante = interaction.options.getInteger('visitante', true);
            const pontos = interaction.options.getInteger('pontos', true);
            const config = configService_1.configService.getOrCreate(interaction.guildId);
            const existente = rodadaService_1.rodadaService
                .getPalpitesUsuario(rodada.id, interaction.user.id)
                .find((p) => p.partida_id === partidaId);
            (0, apostas_1.registrarPalpiteComAposta)(rodada.id, partidaId, interaction.user.id, interaction.user.username, mandante, visitante, pontos);
            const partida = rodadaService_1.rodadaService.getPartida(rodada.id, partidaId);
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildPalpiteConfirmEmbed)(partida, mandante, visitante, config, Boolean(existente), {
                        contexto: 'aposta',
                        aposta: pontos,
                        saldo: (0, store_1.getSaldo)(interaction.user.id),
                        rodada,
                    }),
                ],
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.meusPalpites = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('meus-palpites')
        .setDescription('Seus palpites da rodada (com resultado, pontos e apostas)'),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        await interaction.reply(montarMeusPalpites(require("../config").env.discordGuildId, interaction.user, null));
    },
};
/**
 * "Meus palpites": rodada aberta (ou a última, se nenhuma estiver aberta), com resultado,
 * pontos, Pimentinhas e CHZ de cada jogo, e um seletor para editar palpites ainda abertos.
 */
function montarMeusPalpites(guildId, user, rodadaIdPedida) {
    const rodada = (rodadaIdPedida ? rodadaService_1.rodadaService.getRodadaById(rodadaIdPedida) : null) ??
        rodadaService_1.rodadaService.getRodadaAberta(guildId) ??
        rodadaService_1.rodadaService.getUltimaRodadaDb(guildId, configService_1.configService.getOrCreate(guildId).campeonato_id);
    if (!rodada) {
        return { embeds: [(0, builders_1.buildErrorEmbed)('Ainda não houve nenhuma rodada neste servidor.')], flags: discord_js_1.MessageFlags.Ephemeral };
    }
    const config = configService_1.configService.getOrCreate(guildId);
    const palpites = rodadaService_1.rodadaService.getPalpitesUsuario(rodada.id, user.id);
    const partidas = rodadaService_1.rodadaService.getPartidasRodada(rodada.id);
    const chzPorJogo = new Map((0, database_1.getDb)()
        .prepare(`SELECT partida_id, amount_wei, payout_wei, status FROM chz_bets WHERE rodada_id = ? AND user_id = ? AND status <> 'refunded' ORDER BY id DESC`)
        .all(rodada.id, user.id)
        .map((b) => [b.partida_id, b]));
    const embed = (0, builders_1.buildMeusPalpitesEmbed)(palpites, partidas, config, user.username, {
        rodada,
        chzPorJogo,
        formatChz: (wei) => (0, chz_amount_1.formatChzLabel)(wei),
    });
    const editaveis = partidas.filter((p) => palpites.some((pal) => pal.partida_id === p.partida_id) &&
        (0, pontuacao_1.partidaAbertaParaPalpite)(p.status, p.data_realizacao_iso, p.processada));
    const components = [];
    if (rodada.status === 'aberta' && editaveis.length > 0) {
        const meus = new Map(palpites.map((p) => [p.partida_id, p]));
        components.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`select-partida:${rodada.id}`)
            .setPlaceholder('✏️ Editar um palpite')
            .addOptions(editaveis.slice(0, 25).map((p) => new discord_js_1.StringSelectMenuOptionBuilder()
            .setLabel(`${p.time_mandante} X ${p.time_visitante}`.slice(0, 100))
            .setDescription(`Atual: ${meus.get(p.partida_id).palpite_mandante}x${meus.get(p.partida_id).palpite_visitante}`)
            .setValue(String(p.partida_id))
            .setEmoji('✏️')))));
    }
    return { embeds: [embed], components, flags: discord_js_1.MessageFlags.Ephemeral };
}
exports.ranking = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('ranking')
        .setDescription('Mostra o ranking de palpiteiros')
        .addStringOption((opt) => opt
        .setName('tipo')
        .setDescription('Ranking da rodada ou geral')
        .setRequired(false)
        .addChoices({ name: 'Rodada atual', value: 'rodada' }, { name: 'Geral (temporada)', value: 'geral' }, { name: 'Só deste servidor (temporada)', value: 'servidor' })),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        await interaction.deferReply();
        const config = configService_1.configService.getOrCreate(interaction.guildId);
        const tipo = interaction.options.getString('tipo') ?? 'rodada';
        if (tipo === 'servidor') {
            // Liga pública: o ranking geral, só com quem é membro deste servidor.
            const todos = rodadaService_1.rodadaService.getRankingGeral(require("../config").env.discordGuildId);
            const presentes = await require("../services/liga").membrosPresentes(interaction.guild, todos.map((e) => e.discord_user_id));
            const entries = todos.filter((e) => presentes.has(e.discord_user_id));
            await interaction.editReply({
                embeds: [(0, builders_1.buildRankingEmbed)(entries, config, `Ranking de ${interaction.guild?.name ?? 'este servidor'}`)],
                components: [],
            });
            return;
        }
        if (tipo === 'geral') {
            const entries = rodadaService_1.rodadaService.getRankingGeral(require("../config").env.discordGuildId);
            await interaction.editReply({
                embeds: [(0, builders_1.buildRankingEmbed)(entries, config, 'Ranking Geral')],
                components: (0, builders_1.buildRankingComponents)('geral', 0, entries.length),
            });
            return;
        }
        const rodada = rodadaService_1.rodadaService.getRodadaAberta(require("../config").env.discordGuildId);
        if (!rodada) {
            await interaction.editReply({
                embeds: [(0, builders_1.buildErrorEmbed)('Nenhuma rodada aberta. Use `/ranking tipo:Geral`.')],
            });
            return;
        }
        const entries = rodadaService_1.rodadaService.getRankingRodada(rodada.id);
        await interaction.editReply({
            embeds: [(0, builders_1.buildRankingEmbed)(entries, config, `${rodada.numero_rodada}ª Rodada`, 0, rodada)],
            components: (0, builders_1.buildRankingComponents)(rodada.id, 0, entries.length),
        });
    },
};
exports.proximosJogos = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('proximos-jogos')
        .setDescription('Lista os jogos de uma rodada do Brasileirão')
        .addIntegerOption((opt) => opt.setName('rodada').setDescription('Número da rodada (vazio = atual)').setRequired(false).setMinValue(1))
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        if (!(await denyUnlessAdmin(interaction)))
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        try {
            const config = configService_1.configService.getOrCreate(interaction.guildId);
            let numeroRodada = interaction.options.getInteger('rodada');
            if (!numeroRodada) {
                numeroRodada = await (0, apiFutebol_1.buscarRodadaAtual)(config.campeonato_id);
                if (!numeroRodada) {
                    await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)('Rodada atual não encontrada.')] });
                    return;
                }
            }
            const rodadaApi = await (0, apiFutebol_1.buscarRodada)(config.campeonato_id, numeroRodada);
            const partidas = rodadaApi.partidas.map((p) => ({
                id: 0,
                rodada_id: 0,
                partida_id: p.partida_id,
                time_mandante: p.time_mandante.nome_popular,
                time_visitante: p.time_visitante.nome_popular,
                sigla_mandante: p.time_mandante.sigla,
                sigla_visitante: p.time_visitante.sigla,
                escudo_mandante: p.time_mandante.escudo,
                escudo_visitante: p.time_visitante.escudo,
                estadio: p.estadio?.nome_popular ?? null,
                data_realizacao: p.data_realizacao,
                hora_realizacao: p.hora_realizacao,
                data_realizacao_iso: p.data_realizacao_iso,
                status: p.status,
                placar_mandante: p.placar_mandante,
                placar_visitante: p.placar_visitante,
                processada: 0,
            }));
            await interaction.editReply({
                embeds: (0, builders_1.buildProximosJogosEmbeds)(numeroRodada, partidas, config),
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.configCmd = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('config')
        .setDescription('Configurações do bot de palpites')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addSubcommand((sub) => sub.setName('ver').setDescription('Mostra configurações atuais'))
        .addSubcommand((sub) => sub
        .setName('canal-palpites')
        .setDescription('Canal de palpites do Brasileirão')
        .addChannelOption((opt) => opt.setName('canal').setDescription('Canal para rodadas do Brasileirão').addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(true)))
        .addSubcommand((sub) => sub
        .setName('canal-resultados')
        .setDescription('Canal de resultados do Brasileirão')
        .addChannelOption((opt) => opt.setName('canal').setDescription('Canal para resultados do Brasileirão').addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(true)))
        .addSubcommand((sub) => sub
        .setName('pontuacao')
        .setDescription('Define pontos por acerto')
        .addIntegerOption((opt) => opt.setName('exato').setDescription('Pontos por placar exato').setRequired(true).setMinValue(1).setMaxValue(100))
        .addIntegerOption((opt) => opt.setName('vencedor').setDescription('Pontos por acertar vencedor/empate').setRequired(true).setMinValue(1).setMaxValue(100)))
        .addSubcommand((sub) => sub
        .setName('cor')
        .setDescription('Cor dos embeds (hex)')
        .addStringOption((opt) => opt.setName('hex').setDescription('Ex: #5B4B8A').setRequired(true)))
        .addSubcommand((sub) => sub
        .setName('auto-verificar')
        .setDescription('Ativa/desativa verificação automática de resultados')
        .addBooleanOption((opt) => opt.setName('ativo').setDescription('Ligado ou desligado').setRequired(true)))
        .addSubcommand((sub) => sub
        .setName('notificar')
        .setDescription('Ativa/desativa notificações de resultados')
        .addBooleanOption((opt) => opt.setName('ativo').setDescription('Ligado ou desligado').setRequired(true)))
        .addSubcommand((sub) => sub
        .setName('auto-abrir-rodada')
        .setDescription('Abre a rodada atual automaticamente no canal de palpites')
        .addBooleanOption((opt) => opt.setName('ativo').setDescription('Ligado ou desligado').setRequired(true)))
        .addSubcommand((sub) => sub
        .setName('cargo-palpites')
        .setDescription('Cargo marcado ao abrir rodada (incentivo para palpitar)')
        .addRoleOption((opt) => opt.setName('cargo').setDescription('Cargo a mencionar (vazio = remover)').setRequired(false)))
        .addSubcommand((sub) => sub
        .setName('canal-season')
        .setDescription('Canal de avisos de season (reset de pontos)')
        .addChannelOption((opt) => opt.setName('canal').setDescription('Canal que recebe o embed de season').addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(true)))
        .addSubcommand((sub) => sub
        .setName('season')
        .setDescription('Inicia a season, zera os pontos agora e reseta a cada 6 meses')
        .addBooleanOption((opt) => opt.setName('ativo').setDescription('Ligado ou desligado').setRequired(true))
        .addChannelOption((opt) => opt.setName('canal').setDescription('Canal dos avisos de season').addChannelTypes(discord_js_1.ChannelType.GuildText).setRequired(false)))
        .addSubcommand((sub) => sub
        .setName('pimentinhas')
        .setDescription('Multiplicadores do Palpito Pimentinhas (exato e vencedor)')
        .addIntegerOption((opt) => opt.setName('exato').setDescription('Quanto paga no placar exato (ex.: 3 = 3x)').setRequired(true).setMinValue(1).setMaxValue(20))
        .addIntegerOption((opt) => opt.setName('vencedor').setDescription('Quanto paga ao acertar o vencedor (ex.: 2 = 2x)').setRequired(true).setMinValue(1).setMaxValue(20))),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        if (!(await denyUnlessAdmin(interaction)))
            return;
        const sub = interaction.options.getSubcommand(true);
        try {
            if (sub === 'ver') {
                const config = configService_1.configService.getOrCreate(interaction.guildId);
                await interaction.editReply({ embeds: [(0, builders_1.buildConfigEmbed)(config)] });
                return;
            }
            if (sub === 'canal-palpites') {
                const canal = interaction.options.getChannel('canal', true);
                configService_1.configService.update(interaction.guildId, { canal_palpites_id: canal.id });
                await interaction.editReply({
                    embeds: [(0, builders_1.buildSuccessEmbed)('✅ Brasileirão', `Canal de palpites: ${canal}`)],
                });
                return;
            }
            if (sub === 'canal-resultados') {
                const canal = interaction.options.getChannel('canal', true);
                configService_1.configService.update(interaction.guildId, { canal_resultados_id: canal.id });
                await interaction.editReply({
                    embeds: [(0, builders_1.buildSuccessEmbed)('✅ Brasileirão', `Canal de resultados: ${canal}`)],
                });
                return;
            }
            if (sub === 'pontuacao') {
                const exato = interaction.options.getInteger('exato', true);
                const vencedor = interaction.options.getInteger('vencedor', true);
                configService_1.configService.update(interaction.guildId, { pontos_exato: exato, pontos_vencedor: vencedor });
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('✅ Pontuação atualizada', `🎯 Placar exato: **${exato} pts**\n✅ Vencedor/empate: **${vencedor} pt**`),
                    ],
                });
                return;
            }
            if (sub === 'cor') {
                const hex = interaction.options.getString('hex', true);
                if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
                    await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)('Cor inválida. Use formato `#5B4B8A`.')] });
                    return;
                }
                configService_1.configService.update(interaction.guildId, { cor_embed: hex });
                await interaction.editReply({
                    embeds: [(0, builders_1.buildSuccessEmbed)('✅ Cor atualizada', `Cor dos embeds: \`${hex}\``, hex)],
                });
                return;
            }
            if (sub === 'auto-verificar') {
                const ativo = interaction.options.getBoolean('ativo', true);
                configService_1.configService.update(interaction.guildId, { auto_verificar: ativo ? 1 : 0 });
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('✅ Automação atualizada', `Verificação automática: **${ativo ? 'Ativa' : 'Inativa'}**`),
                    ],
                });
                return;
            }
            if (sub === 'notificar') {
                const ativo = interaction.options.getBoolean('ativo', true);
                configService_1.configService.update(interaction.guildId, { notificar_resultados: ativo ? 1 : 0 });
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('✅ Notificações atualizadas', `Notificar resultados: **${ativo ? 'Ativo' : 'Inativo'}**`),
                    ],
                });
                return;
            }
            if (sub === 'auto-abrir-rodada') {
                const ativo = interaction.options.getBoolean('ativo', true);
                configService_1.configService.update(interaction.guildId, { auto_abrir_rodada: ativo ? 1 : 0 });
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('✅ Automação atualizada', `Abrir rodada automaticamente: **${ativo ? 'Ativo' : 'Inativo'}**\n\n` +
                            (ativo
                                ? '_Configure `/config canal-palpites` se ainda não fez. O bot consulta a API (rodada vigente) às 8h, 14h e 20h (Brasília) e ao ligar._'
                                : '_Use `/abrir-rodada` manualmente quando quiser._')),
                    ],
                });
                return;
            }
            if (sub === 'cargo-palpites') {
                const cargo = interaction.options.getRole('cargo');
                configService_1.configService.update(interaction.guildId, { cargo_palpites_id: cargo?.id ?? null });
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('✅ Cargo configurado', cargo
                            ? `Ao abrir rodada, o bot marca ${cargo} com incentivo para palpitar.`
                            : 'Cargo removido. Usa o padrão do `.env` ou nenhuma menção.'),
                    ],
                });
                return;
            }
            if (sub === 'canal-season') {
                const canal = interaction.options.getChannel('canal', true);
                configService_1.configService.update(interaction.guildId, { canal_season_id: canal.id });
                await interaction.editReply({
                    embeds: [(0, builders_1.buildSuccessEmbed)('✅ Season', `Canal de avisos de season: ${canal}`)],
                });
                return;
            }
            if (sub === 'pimentinhas' || sub === 'prediction' || sub === 'apostas') {
                const exato = interaction.options.getInteger('exato', true);
                const vencedor = interaction.options.getInteger('vencedor', true);
                configService_1.configService.update(interaction.guildId, { aposta_mult_exato: exato, aposta_mult_vencedor: vencedor });
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('✅ Pimentinhas atualizado', `🎯 Placar exato paga **${exato}x**\n✅ Vencedor/empate paga **${vencedor}x**\n❌ Erro · perde os pontos`),
                    ],
                });
                return;
            }
            if (sub === 'season') {
                const ativo = interaction.options.getBoolean('ativo', true);
                const canal = interaction.options.getChannel('canal');
                if (canal) {
                    configService_1.configService.update(interaction.guildId, { canal_season_id: canal.id });
                }
                const config = configService_1.configService.getOrCreate(interaction.guildId);
                if (ativo && !config.canal_season_id) {
                    await interaction.editReply({
                        embeds: [(0, builders_1.buildErrorEmbed)('Escolha o canal dos avisos: `/config season ativo:True canal:#seu-canal` ou `/config canal-season`.')],
                    });
                    return;
                }
                const temporadaAtual = ativo ? (0, season_store_1.getActiveSeason)() : null;
                if (ativo && temporadaAtual) {
                    // Religar não apaga nada: a season que já existe continua.
                    (0, season_store_1.setActive)(true);
                    await interaction.editReply({
                        embeds: [
                            (0, builders_1.buildSuccessEmbed)('▶️ Season reativada', `A **Season ${temporadaAtual.number}** continua de onde parou (termina em ${temporadaAtual.ends_at?.slice(0, 10) ?? '—'}). Nenhuma carteira foi zerada.

` +
                                'Para começar uma season nova agora (zera as carteiras), um **Administrador** usa `/season-resetar`.'),
                        ],
                    });
                    return;
                }
                if (ativo && !interaction.memberPermissions?.has(discord_js_1.PermissionFlagsBits.Administrator)) {
                    await interaction.editReply({
                        embeds: [(0, builders_1.buildErrorEmbed)('Iniciar a primeira season **zera a carteira de todos**, então só um **Administrador** pode fazer isso.')],
                    });
                    return;
                }
                (0, season_store_1.setActive)(ativo);
                if (!ativo) {
                    await interaction.editReply({
                        embeds: [
                            (0, builders_1.buildSuccessEmbed)('⏸️ Season desativada', 'O reset automático de 6 meses foi pausado. Os pontos e o histórico permanecem.\n\n_Ao reativar, a season atual continua: nada é zerado._'),
                        ],
                    });
                    return;
                }
                const result = (0, season_store_1.startSeason)({ resetBy: interaction.user.id });
                const embed = (0, season_announce_1.buildSeasonResetEmbed)(result, config.cor_embed);
                const sent = await (0, season_announce_1.announceToSeasonChannels)(interaction.client, [embed]);
                await interaction.editReply({
                    embeds: [
                        embed,
                        (0, builders_1.buildSuccessEmbed)('✅ Season iniciada', `**${result.wiped.length}** carteira(s) zerada(s). Avisos em **${sent}** canal(is).\n` +
                            `A **Season ${result.newSeason.number}** começa do zero e reseta de novo em 6 meses.\n` +
                            `Comando admin: \`/season-resetar\` · jogadores: \`/season-pontos\``),
                    ],
                });
            }
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
exports.resultado = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('resultado')
        .setDescription('Consulta a API e publica resultados ao fim da rodada (admin)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.ManageGuild)
        .addIntegerOption((opt) => opt.setName('rodada').setDescription('Número da rodada (vazio = com jogos pendentes)').setRequired(false)),
    async execute(interaction) {
        if (!interaction.guildId)
            return;
        if (!(await denyUnlessAdmin(interaction)))
            return;
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        const config = configService_1.configService.getOrCreate(interaction.guildId);
        const numeroRodada = interaction.options.getInteger('rodada');
        const rodada = numeroRodada
            ? rodadaService_1.rodadaService.getRodadaByNumero(require("../config").env.discordGuildId, numeroRodada)
            : rodadaService_1.rodadaService.getRodadaComPendencias(require("../config").env.discordGuildId);
        if (!rodada) {
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildSuccessEmbed)('Nada pendente', numeroRodada
                        ? `Rodada **${numeroRodada}** não encontrada ou sem jogos pendentes.`
                        : 'Não há rodada com jogos pendentes de resultado.'),
                ],
            });
            return;
        }
        const pendentes = rodadaService_1.rodadaService.getPartidasRodada(rodada.id).filter((p) => !p.processada);
        if (pendentes.length === 0) {
            await interaction.editReply({
                embeds: [(0, builders_1.buildSuccessEmbed)('Nada pendente', `Rodada **${rodada.numero_rodada}** já está processada.`)],
            });
            return;
        }
        const pendentesIniciados = pendentes.filter((p) => (0, pontuacao_1.partidaJaIniciou)(p.data_realizacao_iso));
        const pendentesFuturos = pendentes.filter((p) => !(0, pontuacao_1.partidaJaIniciou)(p.data_realizacao_iso));
        if (pendentesIniciados.length === 0) {
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildSuccessEmbed)('Jogos ainda não começaram', `A **${rodada.numero_rodada}ª rodada** tem **${pendentesFuturos.length}** jogo(s) futuro(s):\n\n` +
                        pendentesFuturos.map(pontuacao_1.formatMotivoPendencia).join('\n')),
                ],
            });
            return;
        }
        if ((0, apiFutebol_1.isApiQuotaExhausted)()) {
            const uso = (0, apiFutebol_1.getApiUsageToday)();
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildErrorEmbed)(`Cota diária da API esgotada (${uso.count}/${uso.limit}). Tente novamente amanhã ou aguarde o cron automático.`),
                ],
            });
            return;
        }
        try {
            (0, apiFutebol_1.limparCacheRodadas)();
            const { partidasFinalizadas } = await rodadaService_1.rodadaService.verificarResultadosRodada(rodada.id, { verificarTodosPendentes: true });
            const rodadaAtualizada = rodadaService_1.rodadaService.getRodadaById(rodada.id);
            const progresso = rodadaService_1.rodadaService.contarProgressoRodada(rodada.id);
            if (rodadaAtualizada.resultados_publicados) {
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('Resultados já publicados', `A **${rodada.numero_rodada}ª rodada** já teve todos os resultados enviados ao canal.`, config.cor_embed),
                    ],
                });
                return;
            }
            if (rodadaAtualizada.status !== 'finalizada') {
                const aindaPendentes = rodadaService_1.rodadaService
                    .getPartidasRodada(rodada.id)
                    .filter((p) => !p.processada);
                const detalhes = aindaPendentes.map(pontuacao_1.formatMotivoPendencia).join('\n');
                const extraFuturos = pendentesFuturos.length > 0
                    ? `\n\n_Jogos futuros:_\n${pendentesFuturos.map(pontuacao_1.formatMotivoPendencia).join('\n')}`
                    : '';
                const atualizacao = partidasFinalizadas > 0
                    ? `**${partidasFinalizadas}** jogo(s) atualizado(s) na API.\n\n`
                    : '';
                await interaction.editReply({
                    embeds: [
                        (0, builders_1.buildSuccessEmbed)('Rodada em andamento', `${atualizacao}**${progresso.processados}/${progresso.total}** jogos concluídos.\n\n` +
                            `Os resultados serão publicados **todos juntos** quando a rodada terminar.\n\n` +
                            `_Aguardando:_\n${detalhes}${extraFuturos}`, config.cor_embed),
                    ],
                });
                return;
            }
            const { canalId, partidasPublicadas } = await (0, publicarResultados_1.publicarResultadosRodada)(interaction.client, rodadaAtualizada, config);
            await interaction.editReply({
                embeds: [
                    (0, builders_1.buildSuccessEmbed)('✅ Resultados publicados', `**${partidasPublicadas}** jogo(s) da **${rodada.numero_rodada}ª rodada** enviado(s) em <#${canalId}>.`, config.cor_embed),
                ],
            });
        }
        catch (error) {
            if (error instanceof apiFutebol_1.ApiFutebolError && error.status === 429) {
                await interaction.editReply({
                    embeds: [(0, builders_1.buildErrorEmbed)('API retornou limite de requisições (429). Tente mais tarde.')],
                });
                return;
            }
            const message = error instanceof Error ? error.message : 'Erro desconhecido';
            await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
        }
    },
};
async function handleButton(interaction) {
    if (!interaction.guildId)
        return;
    const parts = interaction.customId.split(':');
    const action = parts[0];
    if (action === 'palpitar') {
        const rodadaId = Number(parts[1]);
        const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
        if (!rodada || rodada.status !== 'aberta') {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('Esta rodada não está mais aberta.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        await replyPalpiteSelect(interaction, rodadaId);
        return;
    }
    if (action === 'apostar' || action === 'prediction') {
        const rodadaId = Number(parts[1]);
        const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
        if (!rodada || rodada.status !== 'aberta') {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('Esta rodada não está mais aberta.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        await replyApostaSelect(interaction, rodadaId);
        return;
    }
    if (action === 'apostar-chz') {
        const rodadaId = Number(parts[1]);
        const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
        if (!rodada || rodada.status !== 'aberta') {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('Esta rodada não está mais aberta.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        await replyApostaChzSelect(interaction, rodadaId);
        return;
    }
    if (action === 'ver-acertos') {
        const rodadaId = Number(parts[1]);
        const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
        if (!rodada || rodada.status !== 'finalizada') {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('Resultados desta rodada ainda não estão disponíveis.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        const config = configService_1.configService.getOrCreate(interaction.guildId);
        const partidas = rodadaService_1.rodadaService.getPartidasRodada(rodadaId).filter((p) => p.processada);
        if (partidas.length === 0) {
            await interaction.reply({
                embeds: [(0, builders_1.buildErrorEmbed)('Nenhum jogo finalizado nesta rodada.')],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
            return;
        }
        // Um jogo por vez (antes eram até 10 embeds juntos e estourava o limite do Discord).
        const primeiro = partidas.filter((p) => p.status === 'finalizado')[0] ?? partidas[0];
        await interaction.reply(montarAcertosJogo(rodadaId, primeiro, partidas, config, interaction.user.id));
        return;
    }
    if (action === 'meus-palpites') {
        await interaction.reply(montarMeusPalpites(require("../config").env.discordGuildId, interaction.user, Number(parts[1]) || null));
        return;
    }
    if (action === 'ranking-rodada') {
        const config = configService_1.configService.getOrCreate(interaction.guildId);
        const rodadaId = Number(parts[1]);
        const page = Number(parts[2] ?? 0);
        const entries = rodadaService_1.rodadaService.getRankingRodada(rodadaId);
        const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
        await interaction.reply({
            embeds: [
                (0, builders_1.buildRankingEmbed)(entries, config, `${rodada?.numero_rodada ?? '?'}ª Rodada`, page, rodada),
            ],
            components: (0, builders_1.buildRankingComponents)(rodadaId, page, entries.length),
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    if (action === 'ranking-mais') {
        const config = configService_1.configService.getOrCreate(interaction.guildId);
        const scope = parts[1];
        const page = Number(parts[2] ?? 0);
        if (scope === 'geral') {
            const entries = rodadaService_1.rodadaService.getRankingGeral(require("../config").env.discordGuildId);
            await interaction.update({
                embeds: [(0, builders_1.buildRankingEmbed)(entries, config, 'Ranking Geral', page)],
                components: (0, builders_1.buildRankingComponents)('geral', page, entries.length),
            });
            return;
        }
        const rodadaId = Number(scope);
        const entries = rodadaService_1.rodadaService.getRankingRodada(rodadaId);
        const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
        await interaction.update({
            embeds: [
                (0, builders_1.buildRankingEmbed)(entries, config, `${rodada?.numero_rodada ?? '?'}ª Rodada`, page, rodada),
            ],
            components: (0, builders_1.buildRankingComponents)(rodadaId, page, entries.length),
        });
        return;
    }
}
/** Resposta "Ver acertos e erros": embed do jogo escolhido + seletor dos outros jogos. */
function montarAcertosJogo(rodadaId, partida, partidas, config, userId) {
    const resultados = rodadaService_1.rodadaService.getResultadosPartida(rodadaId, partida.partida_id);
    const embed = (0, builders_1.buildResultadoPartidaEmbed)(partida, resultados, config, userId);
    const opcoes = partidas.filter((p) => p.status === 'finalizado').slice(0, 25).map((p) => new discord_js_1.StringSelectMenuOptionBuilder()
        .setLabel(`${p.time_mandante} ${p.placar_mandante ?? 0} x ${p.placar_visitante ?? 0} ${p.time_visitante}`.slice(0, 100))
        .setValue(String(p.partida_id))
        .setDefault(p.partida_id === partida.partida_id));
    const components = opcoes.length > 1
        ? [new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
                .setCustomId(`acertos-jogo:${rodadaId}`)
                .setPlaceholder('Ver outro jogo da rodada')
                .addOptions(opcoes))]
        : [];
    return { embeds: [embed], components, flags: discord_js_1.MessageFlags.Ephemeral };
}
async function handleSelectMenu(interaction) {
    if (!interaction.guildId)
        return;
    if (interaction.customId.startsWith('acertos-jogo:')) {
        const rodadaId = Number(interaction.customId.split(':')[1]);
        const partidas = rodadaService_1.rodadaService.getPartidasRodada(rodadaId).filter((p) => p.processada);
        const partida = partidas.find((p) => p.partida_id === Number(interaction.values[0]));
        if (!partida) {
            await interaction.reply({ embeds: [(0, builders_1.buildErrorEmbed)('Jogo não encontrado.')], flags: discord_js_1.MessageFlags.Ephemeral });
            return;
        }
        const config = configService_1.configService.getOrCreate(interaction.guildId);
        const { embeds, components } = montarAcertosJogo(rodadaId, partida, partidas, config, interaction.user.id);
        await interaction.update({ embeds, components });
        return;
    }
    const [action, idStr] = interaction.customId.split(':');
    if (action !== 'select-partida' && action !== 'select-aposta' && action !== 'select-aposta-chz')
        return;
    const isAposta = action === 'select-aposta';
    const isChz = action === 'select-aposta-chz';
    const rodadaId = Number(idStr);
    const partidaId = Number(interaction.values[0]);
    const partida = rodadaService_1.rodadaService.getPartida(rodadaId, partidaId);
    if (!partida) {
        await interaction.reply({
            embeds: [(0, builders_1.buildErrorEmbed)('Partida não encontrada.')],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    const palpiteExistente = rodadaService_1.rodadaService
        .getPalpitesUsuario(rodadaId, interaction.user.id)
        .find((p) => p.partida_id === partidaId);
    if (isAposta && palpiteExistente?.aposta > 0 && palpiteExistente.aposta_status === 'pending') {
        await interaction.reply({
            embeds: [(0, builders_1.buildErrorEmbed)(`Você já colocou **${palpiteExistente.aposta}** pimentinhas neste jogo. Só dá um Palpito Pimentinhas por jogo.`)],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    if (isChz && (0, chz_bets_1.getPendingBet)(rodadaId, partidaId, interaction.user.id)) {
        await interaction.reply({
            embeds: [(0, builders_1.buildErrorEmbed)('Você já tem uma aposta em CHZ neste jogo.')],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    if (!(0, pontuacao_1.partidaAbertaParaPalpite)(partida.status, partida.data_realizacao_iso, partida.processada)) {
        await interaction.reply({
            embeds: [(0, builders_1.buildErrorEmbed)('Palpites encerrados para este jogo.')],
            flags: discord_js_1.MessageFlags.Ephemeral,
        });
        return;
    }
    const modalPrefix = isChz ? 'modal-aposta-chz' : isAposta ? 'modal-aposta' : 'modal-palpite';
    const modal = new discord_js_1.ModalBuilder()
        .setCustomId(`${modalPrefix}:${rodadaId}:${partidaId}`)
        .setTitle(`${partida.time_mandante} X ${partida.time_visitante}`.slice(0, 45));
    const mandanteInput = new discord_js_1.TextInputBuilder()
        .setCustomId('mandante')
        .setLabel(`Gols — ${partida.time_mandante}`)
        .setStyle(discord_js_1.TextInputStyle.Short)
        .setPlaceholder('Ex: 2')
        .setRequired(true)
        .setMaxLength(2);
    const visitanteInput = new discord_js_1.TextInputBuilder()
        .setCustomId('visitante')
        .setLabel(`Gols — ${partida.time_visitante}`)
        .setStyle(discord_js_1.TextInputStyle.Short)
        .setPlaceholder('Ex: 1')
        .setRequired(true)
        .setMaxLength(2);
    if (palpiteExistente) {
        // Já tem placar neste jogo: o formulário abre preenchido (para editar ou repetir nas apostas).
        mandanteInput.setValue(String(palpiteExistente.palpite_mandante));
        visitanteInput.setValue(String(palpiteExistente.palpite_visitante));
        if (!isAposta && !isChz)
            modal.setTitle(`Editar: ${partida.time_mandante} X ${partida.time_visitante}`.slice(0, 45));
    }
    modal.addComponents(new discord_js_1.ActionRowBuilder().addComponents(mandanteInput), new discord_js_1.ActionRowBuilder().addComponents(visitanteInput));
    if (isAposta) {
        const saldo = (0, store_1.getSaldo)(interaction.user.id);
        const apostaInput = new discord_js_1.TextInputBuilder()
            .setCustomId('aposta')
            .setLabel('Pimentinhas (pontos) neste palpite')
            .setStyle(discord_js_1.TextInputStyle.Short)
            .setPlaceholder(`Seu saldo: ${saldo} pts`)
            .setRequired(true)
            .setMaxLength(6);
        modal.addComponents(new discord_js_1.ActionRowBuilder().addComponents(apostaInput));
    }
    if (isChz) {
        const chzConfig = (0, chz_store_1.getConfig)();
        const saldo = (0, chz_store_1.getBalance)(interaction.user.id);
        const apostaInput = new discord_js_1.TextInputBuilder()
            .setCustomId('aposta_chz')
            .setLabel('Valor em CHZ')
            .setStyle(discord_js_1.TextInputStyle.Short)
            .setPlaceholder(`Saldo: ${(0, chz_amount_1.formatChz)(saldo)} · min ${(0, chz_amount_1.formatChz)(chzConfig.bet_min_wei)}`)
            .setRequired(true)
            .setMaxLength(20);
        modal.addComponents(new discord_js_1.ActionRowBuilder().addComponents(apostaInput));
    }
    await interaction.showModal(modal);
}
function parsePlacarModal(interaction) {
    // Só inteiros de 0 a 20 ("1.5", "1e1" ou vazio não passam).
    const m = String(interaction.fields.getTextInputValue('mandante') ?? '').trim();
    const v = String(interaction.fields.getTextInputValue('visitante') ?? '').trim();
    if (!/^\d{1,2}$/.test(m) || !/^\d{1,2}$/.test(v))
        return { ok: false };
    const mandante = Number(m);
    const visitante = Number(v);
    if (mandante > 20 || visitante > 20)
        return { ok: false };
    return { ok: true, mandante, visitante };
}
async function handleModal(interaction) {
    if (!interaction.guildId)
        return;
    const parts = interaction.customId.split(':');
    if (parts[0] !== 'modal-palpite' && parts[0] !== 'modal-aposta' && parts[0] !== 'modal-aposta-chz')
        return;
    const isAposta = parts[0] === 'modal-aposta';
    const isChz = parts[0] === 'modal-aposta-chz';
    await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
    const rodadaId = Number(parts[1]);
    const partidaId = Number(parts[2]);
    const placar = parsePlacarModal(interaction);
    if (!placar.ok) {
        await interaction.editReply({
            embeds: [(0, builders_1.buildErrorEmbed)('Placar inválido. Use números de 0 a 20.')],
        });
        return;
    }
    const { mandante, visitante } = placar;
    try {
        const config = configService_1.configService.getOrCreate(interaction.guildId);
        const existente = rodadaService_1.rodadaService
            .getPalpitesUsuario(rodadaId, interaction.user.id)
            .find((p) => p.partida_id === partidaId);
        if (isChz) {
            let amountWei;
            try {
                amountWei = (0, chz_amount_1.parseChz)(interaction.fields.getTextInputValue('aposta_chz'));
            }
            catch (error) {
                await interaction.editReply({
                    embeds: [(0, builders_1.buildErrorEmbed)(error instanceof Error ? error.message : 'Valor em CHZ inválido.')],
                });
                return;
            }
            if (amountWei <= 0n) {
                await interaction.editReply({
                    embeds: [(0, builders_1.buildErrorEmbed)('O valor da aposta precisa ser maior que zero.')],
                });
                return;
            }
            const { bet } = (0, chz_bets_1.registrarPalpiteComChz)({
                rodadaId,
                partidaId,
                userId: interaction.user.id,
                username: interaction.user.username,
                mandante,
                visitante,
                amountWei,
            });
            const partida = rodadaService_1.rodadaService.getPartida(rodadaId, partidaId);
            const disponiveis = partidasDisponiveisParaApostaChz(rodadaId, interaction.user.id);
            const select = (0, builders_1.buildPartidaSelect)(rodadaId, disponiveis, {
                selectCustomId: `select-aposta-chz:${rodadaId}`,
                placeholder: 'Escolha o próximo jogo para apostar com CHZ',
                emoji: '💰',
            });
            await interaction.editReply({
                embeds: [
                    (0, chz_ui_1.buildBetEmbed)({
                        bet,
                        partida,
                        mandante,
                        visitante,
                        balance: (0, chz_store_1.getBalance)(interaction.user.id),
                        config: (0, chz_store_1.getConfig)(),
                    }),
                ],
                content: disponiveis.length > 0
                    ? '💰 **Próximo jogo** — escolha abaixo ou clique em **Palpito CHZ/Fan Token** de novo:'
                    : '✅ **Palpito CHZ/Fan Token completo!** Você apostou em todos os jogos abertos.',
                components: select ? [select] : [],
            });
            return;
        }
        let apostaValor = 0;
        if (isAposta) {
            apostaValor = Number.parseInt(String(interaction.fields.getTextInputValue('aposta')).trim(), 10);
            if (!Number.isInteger(apostaValor) || apostaValor < 1) {
                await interaction.editReply({
                    embeds: [(0, builders_1.buildErrorEmbed)('Valor inválido. Informe um número inteiro de pontos da carteira.')],
                });
                return;
            }
            (0, apostas_1.registrarPalpiteComAposta)(rodadaId, partidaId, interaction.user.id, interaction.user.username, mandante, visitante, apostaValor);
        }
        else {
            rodadaService_1.rodadaService.salvarPalpite(rodadaId, partidaId, interaction.user.id, interaction.user.username, mandante, visitante);
        }
        const rodada = rodadaService_1.rodadaService.getRodadaById(rodadaId);
        const partida = rodadaService_1.rodadaService.getPartida(rodadaId, partidaId);
        const disponiveis = isAposta
            ? partidasDisponiveisParaAposta(rodadaId, interaction.user.id)
            : partidasDisponiveisParaUsuario(rodadaId, interaction.user.id);
        const select = (0, builders_1.buildPartidaSelect)(rodadaId, disponiveis, isAposta
            ? { selectCustomId: `select-aposta:${rodadaId}`, placeholder: 'Escolha o próximo jogo para o Palpito Pimentinhas', emoji: '🌶️' }
            : undefined);
        await interaction.editReply({
            embeds: [
                (0, builders_1.buildPalpiteConfirmEmbed)(partida, mandante, visitante, config, Boolean(existente), isAposta
                    ? { contexto: 'aposta', aposta: apostaValor, saldo: (0, store_1.getSaldo)(interaction.user.id), rodada }
                    : { contexto: 'free', rodada }),
            ],
            content: disponiveis.length > 0
                ? (isAposta
                    ? '🌶️ **Próximo jogo** — escolha abaixo ou clique em **Palpito Pimentinhas** de novo:'
                    : '⚽ **Próximo jogo** — escolha abaixo ou clique em **Palpito Grátis** de novo:')
                : (isAposta
                    ? '✅ **Palpito Pimentinhas completo!** Você usou em todos os jogos abertos.'
                    : '✅ **Rodada completa!** Você palpitou em todos os jogos abertos.'),
            components: select ? [select] : [],
        });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : 'Erro desconhecido';
        await interaction.editReply({ embeds: [(0, builders_1.buildErrorEmbed)(message)] });
    }
}
exports.commands = [
    exports.abrirRodada,
    exports.reenviarRodada,
    exports.fecharRodada,
    exports.reabrirRodada,
    exports.palpite,
    exports.apostar,
    exports.meusPalpites,
    exports.ranking,
    exports.proximosJogos,
    exports.configCmd,
    exports.resultado,
];
