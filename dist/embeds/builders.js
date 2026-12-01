"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RANKING_PAGE_SIZE = void 0;
exports.packEmbedsForDiscordMessages = packEmbedsForDiscordMessages;
exports.buildRodadaHeaderEmbed = buildRodadaHeaderEmbed;
exports.buildPartidaJogoEmbed = buildPartidaJogoEmbed;
exports.buildRodadaEmbeds = buildRodadaEmbeds;
exports.buildMensagemAberturaRodada = buildMensagemAberturaRodada;
exports.buildRodadaComponents = buildRodadaComponents;
exports.buildPartidaSelect = buildPartidaSelect;
exports.buildPalpiteConfirmEmbed = buildPalpiteConfirmEmbed;
exports.buildMeusPalpitesEmbed = buildMeusPalpitesEmbed;
exports.buildResultadoPartidaEmbed = buildResultadoPartidaEmbed;
exports.buildRankingEmbed = buildRankingEmbed;
exports.buildRankingComponents = buildRankingComponents;
exports.buildConfigEmbed = buildConfigEmbed;
exports.buildProximosJogosEmbeds = buildProximosJogosEmbeds;
exports.buildErrorEmbed = buildErrorEmbed;
exports.buildSuccessEmbed = buildSuccessEmbed;
exports.buildRodadaFechadaEmbed = buildRodadaFechadaEmbed;
exports.buildResultadoRodadaPublicComponents = buildResultadoRodadaPublicComponents;
exports.buildResultadoRodadaPublicacao = buildResultadoRodadaPublicacao;
const discord_js_1 = require("discord.js");
const theme_1 = require("./theme");
const helpers_1 = require("../utils/helpers");
const emojisTimes_1 = require("../services/emojisTimes");
const RANKING_PAGE_SIZE = 10;
exports.RANKING_PAGE_SIZE = RANKING_PAGE_SIZE;
/** Margem abaixo do limite de 4096 caracteres da description de cada embed */
const EMBED_DESC_SAFE = 3800;
/** Limite combinado de caracteres de todos os embeds em uma mensagem do Discord */
const DISCORD_MESSAGE_EMBED_CHAR_MAX = 6000;
const DISCORD_MAX_EMBEDS_PER_MESSAGE = 10;
function leagueAuthor(rodada) {
    const league = (0, theme_1.leagueBrandingForRodada)(rodada);
    return (0, theme_1.authorWithLeagueLogo)(league.label, league.logo);
}
function buildPartidaMeta(partida, league = theme_1.LEAGUE) {
    const dateLine = `📅 ${(0, helpers_1.formatDiscordTimestampFull)(partida.data_realizacao_iso)}`;
    const localLine = `🏠 ${(0, helpers_1.formatEstadio)(partida.estadio)}`;
    return `> ${league.emoji} ${league.label}\n> ${dateLine}\n> ${localLine}`;
}
function applyTeamBranding(embed, partida) {
    const thumb = (0, theme_1.embedImageUrl)(partida.escudo_mandante);
    if (thumb)
        embed.setThumbnail(thumb);
    const footerIcon = (0, theme_1.embedImageUrl)(partida.escudo_visitante);
    if (footerIcon) {
        embed.setFooter({ text: partida.time_visitante, iconURL: footerIcon });
    }
    else if (partida.time_visitante) {
        embed.setFooter({ text: partida.time_visitante });
    }
    return embed;
}
/** O servidor desta configuração é o do CHZ? (liga pública: CHZ só existe num servidor) */
function temChz(config) {
    try {
        return require("../services/liga").chzNoDiscord(config?.guild_id);
    }
    catch {
        return true;
    }
}
exports.temChz = temChz;
function buildRodadaIntro(partidas, config, _rodada) {
    const chz = temChz(config);
    return (`**${partidas.length} jogos** abertos para palpite nesta rodada.\n\n` +
        (chz ? `> Clique em **Palpito CHZ/Fan Token**, **Palpito Pimentinhas** ou **Palpito Grátis**\n` : `> Clique em **Palpito Pimentinhas** ou **Palpito Grátis**\n`) +
        `> 🎯 Placar exato · **${config.pontos_exato} pts**\n` +
        `> ✅ Vencedor/empate · **${config.pontos_vencedor} pt**\n` +
        `> 🌶️ Pimentinhas · **${config.aposta_mult_exato ?? 3}x** exato · **${config.aposta_mult_vencedor ?? 2}x** vencedor\n` +
        (chz ? `> 💰 CHZ/Fan Token · aposta com saldo em CHZ da carteira\n\n` : `\n`) +
        `_Palpites encerram no horário de cada partida. Dúvidas? Use \`/ajuda\`._\n\n`);
}
function buildPartidaLinhaCompact(partida) {
    const hora = (0, helpers_1.formatDiscordTimestamp)(partida.data_realizacao_iso, 't');
    const em = (0, emojisTimes_1.emojiDoTime)(partida.time_mandante);
    const ev = (0, emojisTimes_1.emojiDoTime)(partida.time_visitante);
    // Com escudos: "🔴 Internacional X Bragantino 🐂 · 18:30". Sem: o ⚽ de sempre na frente.
    if (em === emojisTimes_1.EMOJI_PADRAO && ev === emojisTimes_1.EMOJI_PADRAO)
        return `⚽ ${partida.time_mandante} **X** ${partida.time_visitante} · ${hora}`;
    return `${em} ${partida.time_mandante} **X** ${partida.time_visitante} ${ev} · ${hora}`;
}
/** Agrupa jogos por dia para leitura mais fácil em rodadas longas. */
function buildRodadaJogosLinhas(partidas) {
    const sorted = [...partidas].sort((a, b) => (a.data_realizacao_iso ?? '').localeCompare(b.data_realizacao_iso ?? ''));
    const linhas = [];
    let ultimoDia = '';
    for (const partida of sorted) {
        const dia = partida.data_realizacao_iso?.slice(0, 10) ?? '';
        if (dia !== ultimoDia) {
            if (linhas.length > 0)
                linhas.push('');
            linhas.push(`📅 **${(0, helpers_1.formatDiscordTimestamp)(partida.data_realizacao_iso, 'D')}**`);
            ultimoDia = dia;
        }
        linhas.push(buildPartidaLinhaCompact(partida));
    }
    return linhas;
}
function splitRodadaDescriptions(intro, linhas, maxLen) {
    const chunks = [];
    let current = intro;
    let parte = 1;
    const prefixoContinuacao = () => `📋 _Jogos da rodada (parte ${parte})_\n\n`;
    for (const linha of linhas) {
        const block = linha === '' ? '\n' : `${linha}\n`;
        if (current.length + block.length > maxLen && current.trim().length > 0) {
            chunks.push(current.trimEnd());
            parte += 1;
            current = prefixoContinuacao() + block;
        }
        else {
            current += block;
        }
    }
    if (current.trim())
        chunks.push(current.trimEnd());
    return chunks.length > 0 ? chunks : [intro];
}
function embedPayloadLength(embed) {
    const json = embed.toJSON();
    let len = 0;
    if (json.title)
        len += json.title.length;
    if (json.description)
        len += json.description.length;
    if (json.footer?.text)
        len += json.footer.text.length;
    if (json.author?.name)
        len += json.author.name.length;
    if (json.fields) {
        for (const field of json.fields) {
            len += (field.name?.length ?? 0) + (field.value?.length ?? 0);
        }
    }
    return len;
}
/** Divide embeds em lotes que respeitam o limite de 6000 caracteres e 10 embeds por mensagem. */
function packEmbedsForDiscordMessages(embeds) {
    if (embeds.length === 0)
        return [[]];
    const batches = [];
    let batch = [];
    let batchChars = 0;
    for (const embed of embeds) {
        const weight = embedPayloadLength(embed);
        const excedeChars = batchChars + weight > DISCORD_MESSAGE_EMBED_CHAR_MAX;
        const excedeQtd = batch.length >= DISCORD_MAX_EMBEDS_PER_MESSAGE;
        if (batch.length > 0 && (excedeChars || excedeQtd)) {
            batches.push(batch);
            batch = [];
            batchChars = 0;
        }
        batch.push(embed);
        batchChars += weight;
    }
    if (batch.length > 0)
        batches.push(batch);
    return batches;
}
function buildRodadaDescriptionChunks(partidas, config, rodada) {
    return splitRodadaDescriptions(buildRodadaIntro(partidas, config, rodada), buildRodadaJogosLinhas(partidas), EMBED_DESC_SAFE);
}
function rodadaEmbedFooter(partidas, _rodada) {
    return `${partidas.length} jogos · use Palpito Grátis para enviar seus palpites`;
}
function buildRodadaHeaderEmbed(rodada, partidas, config) {
    const league = (0, theme_1.leagueBrandingForRodada)(rodada);
    const descriptions = buildRodadaDescriptionChunks(partidas, config, rodada);
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor((0, theme_1.authorWithLeagueLogo)(`${league.emoji} PALPITES — ${(0, theme_1.tituloRodada)(rodada).toUpperCase()}`, league.logo))
        .setDescription(descriptions[0]);
}
function buildPartidaJogoEmbed(partida, config, rodada) {
    const league = (0, theme_1.leagueBrandingForRodada)(rodada);
    const embed = new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor(leagueAuthor(rodada))
        .setDescription(`**${partida.time_mandante} X ${partida.time_visitante}**\n\n${buildPartidaMeta(partida, league)}`);
    return applyTeamBranding(embed, partida);
}
function buildRodadaEmbeds(rodada, partidas, config) {
    const league = (0, theme_1.leagueBrandingForRodada)(rodada);
    const descriptions = buildRodadaDescriptionChunks(partidas, config, rodada);
    const totalPartes = descriptions.length;
    const embeds = descriptions.map((description, index) => {
        const embed = new discord_js_1.EmbedBuilder()
            .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
            .setAuthor((0, theme_1.authorWithLeagueLogo)(index === 0
            ? `${league.emoji} PALPITES — ${(0, theme_1.tituloRodada)(rodada).toUpperCase()}`
            : totalPartes > 1
                ? `${league.emoji} ${(0, theme_1.tituloRodada)(rodada).toUpperCase()} · ${index + 1}/${totalPartes}`
                : `${league.emoji} ${(0, theme_1.tituloRodada)(rodada).toUpperCase()} — jogos`, league.logo))
            .setDescription(description);
        const thumb = index === 0 ? (0, theme_1.embedImageUrl)(partidas[0]?.escudo_mandante) : undefined;
        if (thumb) {
            embed.setThumbnail(thumb);
        }
        if (index === totalPartes - 1 && totalPartes > 1) {
            embed.setFooter({ text: rodadaEmbedFooter(partidas, rodada) });
        }
        return embed;
    });
    return embeds.length > 0 ? embeds : [buildRodadaHeaderEmbed(rodada, partidas, config)];
}
/** Texto fora do embed ao abrir rodada (marca cargo se configurado). */
function buildMensagemAberturaRodada(rodada, totalJogos, config, cargoId) {
    const mencao = cargoId ? `<@&${cargoId}>` : '';
    const canalResultadosId = config.canal_resultados_id ?? rodada.channel_id;
    const linhaResultados = canalResultadosId
        ? `📣 **Resultados** serão publicados em <#${canalResultadosId}>.\n\n`
        : '';
    const chz = temChz(config);
    const linhaPalpites = `**Partidas abertas — vamos palpitar!** 👇\n` +
        (chz
            ? `_Use **Palpito CHZ/Fan Token**, **Palpito Pimentinhas**, **Palpito Grátis** ou \`/palpite\` / \`/pimentinhas\` / \`/chz apostar\`._\n\n`
            : `_Use **Palpito Pimentinhas**, **Palpito Grátis** ou \`/palpite\` / \`/pimentinhas\`._\n\n`);
    return (`🏆 **${rodada.numero_rodada}ª RODADA ABERTA!**\n\n` +
        `⚽ **${totalJogos} partidas** liberadas para palpite!\n` +
        `🎯 Placar exato · **${config.pontos_exato} pts** · ✅ Vencedor/empate · **${config.pontos_vencedor} pt**\n` +
        `🌶️ Pimentinhas · **${config.aposta_mult_exato ?? 3}x** exato · **${config.aposta_mult_vencedor ?? 2}x** vencedor\n` +
        (chz ? `💰 CHZ/Fan Token · aposta com saldo em CHZ\n\n` : `\n`) +
        linhaResultados +
        linhaPalpites +
        '❓ Primeira vez? Use `/ajuda` para ver o passo a passo.\n\n' +
        mencao).trimEnd();
}
function buildRodadaComponents(rodadaId, opcoes = {}) {
    // Ordem: Palpito CHZ/Fan Token · Palpito Pimentinhas · Palpito Grátis · Meus palpites.
    // Liga pública: o botão de CHZ só aparece no servidor oficial (opcoes.chz === false nos outros).
    const chz = new discord_js_1.ButtonBuilder()
        .setCustomId(`apostar-chz:${rodadaId}`)
        .setLabel('Palpito CHZ/Fan Token')
        .setStyle(discord_js_1.ButtonStyle.Danger)
        .setEmoji('💰');
    return [
        new discord_js_1.ActionRowBuilder().addComponents(...(opcoes.chz === false ? [] : [chz]), new discord_js_1.ButtonBuilder()
            .setCustomId(`apostar:${rodadaId}`)
            .setLabel('Palpito Pimentinhas')
            .setStyle(discord_js_1.ButtonStyle.Success)
            .setEmoji('🌶️'), new discord_js_1.ButtonBuilder()
            .setCustomId(`palpitar:${rodadaId}`)
            .setLabel('Palpito Grátis')
            .setStyle(discord_js_1.ButtonStyle.Primary)
            .setEmoji('⚽'), new discord_js_1.ButtonBuilder()
            .setCustomId(`meus-palpites:${rodadaId}`)
            .setLabel('Meus palpites')
            .setStyle(discord_js_1.ButtonStyle.Secondary)
            .setEmoji('📋')),
    ];
}
function buildPartidaSelect(rodadaId, partidas, options) {
    if (partidas.length === 0)
        return null;
    const emoji = options?.emoji ?? '⚽';
    const menuOptions = partidas.slice(0, 25).map((p) => new discord_js_1.StringSelectMenuOptionBuilder()
        .setLabel(`${p.time_mandante} X ${p.time_visitante}`.slice(0, 100))
        .setDescription((0, helpers_1.formatDate)(p.data_realizacao_iso).slice(0, 100))
        .setValue(String(p.partida_id))
        .setEmoji(emoji));
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
        .setCustomId(options?.selectCustomId ?? `select-partida:${rodadaId}`)
        .setPlaceholder(options?.placeholder ?? 'Escolha o jogo para palpitar')
        .addOptions(menuOptions));
}
function buildPalpiteConfirmEmbed(partida, mandante, visitante, config, updated, options) {
    const league = (0, theme_1.leagueBrandingForRodada)(options?.rodada);
    const titulo = options?.contexto === 'aposta'
        ? (updated ? 'Palpito Pimentinhas atualizado' : 'Palpito Pimentinhas registrado')
        : (updated ? 'Palpite atualizado' : 'Palpite registrado');
    const apostaLinha = options?.aposta
        ? `\n> 🌶️ Pimentinhas · **${options.aposta} pts** · 🎯 ${config.aposta_mult_exato ?? 3}x exato · ✅ ${config.aposta_mult_vencedor ?? 2}x vencedor · saldo **${options.saldo ?? '—'}**`
        : '';
    const embed = new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.accentEmbedColor)())
        .setAuthor((0, theme_1.authorWithLeagueLogo)(titulo, league.logo))
        .setDescription(`**${partida.time_mandante} X ${partida.time_visitante}**\n\n` +
        `> Seu palpite · **${mandante} X ${visitante}**\n` +
        `> 🎯 Exato = ${config.pontos_exato} pts · ✅ Vencedor = ${config.pontos_vencedor} pt` +
        apostaLinha +
        `\n\n` +
        buildPartidaMeta(partida, league));
    return applyTeamBranding(embed, partida);
}
function buildMeusPalpitesEmbed(palpites, partidas, config, username, extra = {}) {
    const partidaMap = new Map(partidas.map((p) => [p.partida_id, p]));
    const chzPorJogo = extra.chzPorJogo ?? new Map();
    const formatChz = extra.formatChz ?? ((w) => `${w} wei`);
    let totalPontos = 0;
    const blocos = palpites
        .map((palpite) => {
        const partida = partidaMap.get(palpite.partida_id);
        if (!partida)
            return null;
        const linhas = [`${(0, emojisTimes_1.emojiDoTime)(partida.time_mandante)} **${partida.time_mandante} X ${partida.time_visitante}** ${(0, emojisTimes_1.emojiDoTime)(partida.time_visitante)}`.replace(/ ⚽$/, '')];
        let palpiteTxt = `> Palpite · \`${palpite.palpite_mandante} X ${palpite.palpite_visitante}\``;
        if (partida.processada && partida.status === 'finalizado') {
            const pts = palpite.pontos ?? 0;
            totalPontos += pts;
            palpiteTxt += ` · placar real \`${partida.placar_mandante ?? 0} X ${partida.placar_visitante ?? 0}\` · ${pts > 0 ? `✅ **+${pts}** pts` : '❌ 0 pts'}`;
        }
        else if (partida.processada) {
            palpiteTxt += ` · jogo ${partida.status} (anulado, apostas devolvidas)`;
        }
        linhas.push(palpiteTxt);
        if (palpite.aposta > 0) {
            const st = palpite.aposta_status === 'won' ? ` · ganhou **${palpite.aposta_payout}**`
                : palpite.aposta_status === 'lost' ? ' · perdeu'
                    : palpite.aposta_status === 'refunded' ? ' · devolvidas'
                        : ' · em aberto';
            linhas.push(`> 🌶️ Pimentinhas · **${palpite.aposta}**${st}`);
        }
        const bet = chzPorJogo.get(palpite.partida_id);
        if (bet) {
            const st = bet.status === 'won' ? ` · ganhou **${formatChz(bet.payout_wei)}**` : bet.status === 'lost' ? ' · perdeu' : ' · em aberto';
            linhas.push(`> 💰 CHZ/Fan Token · **${formatChz(bet.amount_wei)}**${st}`);
        }
        if (!partida.processada)
            linhas.push(`> 📅 ${(0, helpers_1.formatDiscordTimestampFull)(partida.data_realizacao_iso)}`);
        return linhas.join('\n');
    })
        .filter(Boolean);
    let descricao = blocos.length === 0 ? '_Você ainda não palpitou nenhum jogo desta rodada._' : '';
    for (const b of blocos) {
        if (descricao.length + b.length + 2 > 3900) {
            descricao += '\n\n_…lista cortada pelo limite do Discord._';
            break;
        }
        descricao += (descricao ? '\n\n' : '') + b;
    }
    const abertos = partidas.filter((p) => !p.processada);
    const faltando = abertos.filter((p) => !palpites.some((pal) => pal.partida_id === p.partida_id));
    const rodadaTxt = extra.rodada ? `${extra.rodada.numero_rodada}ª rodada${extra.rodada.status === 'aberta' ? '' : ' (encerrada)'} · ` : '';
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor((0, theme_1.authorWithLeagueLogo)(`MEUS PALPITES — @${username}`))
        .setDescription(descricao)
        .addFields({
        name: '📊 Resumo',
        value: `${rodadaTxt}Palpitados **${palpites.length}/${partidas.length}** · Faltam **${faltando.length}** · Pontos **${totalPontos}**`,
        inline: false,
    });
}
function buildResultadoPartidaEmbed(partida, resultados, config, userId) {
    const pm = partida.placar_mandante ?? 0;
    const pv = partida.placar_visitante ?? 0;
    const ordenados = [...resultados].sort((a, b) => b.pontos - a.pontos);
    const linhas = ordenados.map((r) => {
        const emoji = (0, helpers_1.resultadoEmoji)(r.tipo);
        const pts = r.pontos > 0 ? ` · **+${r.pontos}**` : '';
        const voce = userId && r.palpite.discord_user_id === userId ? ' ← você' : '';
        return `${emoji} <@${r.palpite.discord_user_id}> · \`${r.palpite.palpite_mandante} X ${r.palpite.palpite_visitante}\`${pts}${voce}`;
    });
    const exatos = ordenados.filter((r) => r.tipo === 'exato').length;
    const vencedor = ordenados.filter((r) => r.tipo === 'vencedor').length;
    const embed = new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.accentEmbedColor)())
        .setAuthor(leagueAuthor())
        .setDescription(`**${partida.time_mandante} ${pm} X ${pv} ${partida.time_visitante}**\n\n` +
        `> 🗓️ ${(0, helpers_1.formatDiscordTimestampFull)(partida.data_realizacao_iso)}\n` +
        `> 🏠 ${(0, helpers_1.formatEstadio)(partida.estadio)}\n\n` +
        `🎯 **${exatos}** placar exato · ✅ **${vencedor}** vencedor · ❌ **${ordenados.length - exatos - vencedor}** erro`);
    if (linhas.length === 0) {
        embed.addFields({ name: '📋 Palpites', value: '_Ninguém palpitou neste jogo._' });
        return applyTeamBranding(embed, partida);
    }
    // O palpite de quem está vendo aparece sempre, mesmo se a lista for cortada.
    const meu = userId ? ordenados.find((r) => r.palpite.discord_user_id === userId) : null;
    if (meu) {
        const pts = meu.pontos > 0 ? ` · **+${meu.pontos}** pts` : ' · 0 pts';
        embed.addFields({ name: '🙋 Seu palpite', value: `${(0, helpers_1.resultadoEmoji)(meu.tipo)} \`${meu.palpite.palpite_mandante} X ${meu.palpite.palpite_visitante}\`${pts}` });
    }
    // Até 4 campos de 1024 caracteres (~4000 no total, dentro do limite de 6000 por mensagem).
    const campos = [];
    let atual = '';
    let mostrados = 0;
    for (const linha of linhas) {
        if (atual.length + linha.length + 1 > 1000) {
            campos.push(atual);
            atual = '';
            if (campos.length === 4)
                break;
        }
        atual += (atual ? '\n' : '') + linha;
        mostrados++;
    }
    if (atual && campos.length < 4)
        campos.push(atual);
    campos.forEach((valor, i) => embed.addFields({ name: i === 0 ? `📋 Palpites (${linhas.length})` : '\u200b', value: valor }));
    if (mostrados < linhas.length)
        embed.setFooter({ text: `+${linhas.length - mostrados} palpite(s) não listados por limite do Discord` });
    else
        applyTeamBranding(embed, partida);
    return embed;
}
function buildRankingEmbed(entries, config, titulo, page = 0, rodada) {
    const league = (0, theme_1.leagueBrandingForRodada)(rodada);
    const start = page * RANKING_PAGE_SIZE;
    const slice = entries.slice(start, start + RANKING_PAGE_SIZE);
    const lines = slice.length === 0
        ? '_Nenhum palpite registrado ainda._'
        : slice
            .map((e, i) => {
            const pos = start + i + 1;
            const user = e.discord_username ? `@${e.discord_username}` : 'membro';
            return (`${(0, helpers_1.rankBadge)(pos)} <@${e.discord_user_id}>\n` +
                `> ${user} · 🎯 ${e.acertos_exatos} · ✅ ${e.acertos_vencedor}\n` +
                `> **${e.total_pontos}** pontos`);
        })
            .join('\n\n');
    const totalPages = Math.max(1, Math.ceil(entries.length / RANKING_PAGE_SIZE));
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor((0, theme_1.authorWithLeagueLogo)(`🏆 ${titulo.toUpperCase()}`, league.logo))
        .setDescription(lines)
        .setFooter({
        text: `${league.label} · Página ${page + 1}/${totalPages} · ${entries.length} jogadores`,
    })
        .setTimestamp();
}
function buildRankingComponents(rodadaId, page, totalEntries) {
    const totalPages = Math.ceil(totalEntries / RANKING_PAGE_SIZE);
    const hasMore = page + 1 < totalPages;
    const hasPrev = page > 0;
    const row = new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId(`ranking-mais:${rodadaId}:${page + 1}`)
        .setLabel('Ver mais')
        .setStyle(discord_js_1.ButtonStyle.Primary)
        .setEmoji('➡️')
        .setDisabled(!hasMore), new discord_js_1.ButtonBuilder()
        .setCustomId(`ranking-mais:${rodadaId}:${page - 1}`)
        .setLabel('Anterior')
        .setStyle(discord_js_1.ButtonStyle.Secondary)
        .setEmoji('⬅️')
        .setDisabled(!hasPrev), new discord_js_1.ButtonBuilder()
        .setCustomId(`meus-palpites:${rodadaId === 'geral' ? '0' : rodadaId}`)
        .setLabel('Meus palpites')
        .setStyle(discord_js_1.ButtonStyle.Secondary)
        .setEmoji('📋'));
    return [row];
}
function buildConfigEmbed(config) {
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor((0, theme_1.authorWithLeagueLogo)('⚙️ CONFIGURAÇÕES'))
        .addFields({
        name: '📢 Brasileirão',
        value: `Palpites · ${config.canal_palpites_id ? `<#${config.canal_palpites_id}>` : '_Não definido_'}\n` +
            `Resultados · ${config.canal_resultados_id ? `<#${config.canal_resultados_id}>` : '_Não definido_'}\n` +
            `Season · ${config.canal_season_id ? `<#${config.canal_season_id}>` : '_Não definido_'}`,
        inline: false,
    }, {
        name: '🏆 Campeonato',
        value: `ID \`${config.campeonato_id}\` · ${theme_1.LEAGUE.label}`,
        inline: true,
    }, {
        name: '🎯 Pontuação',
        value: `Exato · **${config.pontos_exato} pts**\nVencedor · **${config.pontos_vencedor} pt**`,
        inline: true,
    }, {
        name: '🌶️ Pimentinhas',
        value: `Exato · **${config.aposta_mult_exato ?? 3}x**\nVencedor · **${config.aposta_mult_vencedor ?? 2}x**`,
        inline: true,
    }, {
        name: '🎨 Visual',
        value: `Cor · \`${config.cor_embed}\``,
        inline: true,
    }, {
        name: '🤖 Automação',
        value: `Abrir rodada · ${config.auto_abrir_rodada ? '✅' : '❌'}\n` +
            `Verificar · ${config.auto_verificar ? '✅' : '❌'} · ` +
            `Notificar · ${config.notificar_resultados ? '✅' : '❌'}`,
        inline: false,
    }, {
        name: '🔔 Cargo palpites',
        value: config.cargo_palpites_id ? `<@&${config.cargo_palpites_id}>` : '_Padrão do .env ou não definido_',
        inline: false,
    })
        .setFooter({ text: 'Use /config para alterar' })
        .setTimestamp();
}
function buildProximosJogosEmbeds(numeroRodada, partidas, config) {
    if (partidas.length === 0) {
        return [
            new discord_js_1.EmbedBuilder()
                .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
                .setAuthor((0, theme_1.authorWithLeagueLogo)(`${theme_1.LEAGUE.emoji} PRÓXIMOS JOGOS`))
                .setDescription('_Nenhum jogo encontrado._'),
        ];
    }
    const header = new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor((0, theme_1.authorWithLeagueLogo)(`${theme_1.LEAGUE.emoji} ${numeroRodada}ª RODADA`))
        .setDescription(`**${partidas.length} jogos** · ${theme_1.LEAGUE.label}`);
    const jogos = partidas.map((p) => buildPartidaJogoEmbed(p, config));
    return [header, ...jogos].slice(0, 10);
}
function buildErrorEmbed(message) {
    return new discord_js_1.EmbedBuilder().setColor(0xed4245).setAuthor({ name: '❌ ERRO' }).setDescription(message);
}
function buildSuccessEmbed(title, message, color = '#5B4B8A') {
    const hex = color.startsWith('#') ? color : undefined;
    return new discord_js_1.EmbedBuilder()
        .setColor(hex ? (0, helpers_1.parseEmbedColor)(hex) : (0, helpers_1.accentEmbedColor)())
        .setAuthor((0, theme_1.authorWithLeagueLogo)(title))
        .setDescription(message);
}
function buildRodadaFechadaEmbed(rodada, config) {
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor((0, theme_1.authorWithLeagueLogo)(`🔒 RODADA ${rodada.numero_rodada} FECHADA`))
        .setDescription('> Palpites encerrados para esta rodada.\n' +
        '> Resultados serão publicados **todos juntos** ao fim da rodada.')
        .setTimestamp();
}
function buildResultadoRodadaPublicComponents(rodadaId) {
    return [
        new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
            .setCustomId(`ver-acertos:${rodadaId}`)
            .setLabel('Ver acertos e erros')
            .setStyle(discord_js_1.ButtonStyle.Primary)
            .setEmoji('📋'), new discord_js_1.ButtonBuilder()
            .setCustomId(`ranking-rodada:${rodadaId}:0`)
            .setLabel('Ver ranking')
            .setStyle(discord_js_1.ButtonStyle.Secondary)
            .setEmoji('🏆')),
    ];
}
/** Embed único com todos os placares da rodada + pódio resumido (mensagem pública). */
function buildResultadoRodadaPublicacao(rodada, partidas, ranking, config) {
    const jogos = partidas.length === 0
        ? '_Nenhum jogo processado._'
        : partidas
            .map((p) => {
            const pm = p.placar_mandante ?? 0;
            const pv = p.placar_visitante ?? 0;
            return `${p.time_mandante} · **${pm}×${pv}** · ${p.time_visitante}`;
        })
            .join('\n');
    const podium = ranking.length === 0
        ? '_Nenhum palpite registrado._'
        : ranking
            .slice(0, 5)
            .map((e, i) => {
            const pos = (0, helpers_1.medal)(i + 1);
            return (`${pos} <@${e.discord_user_id}> · **${e.total_pontos}** pts · ` +
                `🎯 ${e.acertos_exatos} · ✅ ${e.acertos_vencedor}`);
        })
            .join('\n');
    const league = (0, theme_1.leagueBrandingForRodada)(rodada);
    const embed = new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.defaultEmbedColor)(config.cor_embed))
        .setAuthor((0, theme_1.authorWithLeagueLogo)(`🏆 RODADA ${rodada.numero_rodada} FINALIZADA`, league.logo))
        .setDescription(`> ${league.emoji} ${league.label}`)
        .addFields({ name: `⚽ Resultados (${partidas.length} jogos)`, value: jogos.slice(0, 1024), inline: false }, { name: '🏆 Pódio', value: podium.slice(0, 1024), inline: false })
        .setFooter({ text: 'Clique em Ver acertos e erros para ver os palpites de cada jogo' })
        .setTimestamp();
    return {
        embed,
        components: buildResultadoRodadaPublicComponents(rodada.id),
    };
}
