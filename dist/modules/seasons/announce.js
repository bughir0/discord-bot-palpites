"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSeasonStartedEmbed = buildSeasonStartedEmbed;
exports.buildSeasonResetEmbed = buildSeasonResetEmbed;
exports.buildSeasonPontosEmbed = buildSeasonPontosEmbed;
exports.buildSeasonSelect = buildSeasonSelect;
exports.announceToSeasonChannels = announceToSeasonChannels;
const discord_js_1 = require("discord.js");
const helpers_1 = require("../../utils/helpers");
const store_1 = require("../points/store");
const store_2 = require("./store");
const configService_1 = require("../../services/configService");
const logger_1 = require("../../utils/logger");
function seasonLabel(season) {
    if (!season)
        return 'Season';
    if (season.number === 0)
        return 'Pré-season';
    return `Season ${season.number}`;
}
function formatResetWhen(iso) {
    return `${(0, helpers_1.formatDiscordTimestamp)(iso, 'F')} (${(0, helpers_1.formatDiscordTimestamp)(iso, 'R')})`;
}
function topScoresLines(scores, limit = 10) {
    const ranked = [...scores].filter((s) => s.pontos > 0).sort((a, b) => b.pontos - a.pontos);
    if (ranked.length === 0)
        return '_Ninguém tinha pontos nesta season._';
    return ranked
        .slice(0, limit)
        .map((s, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
        return `${medal} <@${s.user_id}> · **${s.pontos}** pts`;
    })
        .join('\n');
}
function buildSeasonStartedEmbed(season, color) {
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.parseEmbedColor)(color ?? '#5B4B8A'))
        .setTitle(`🏁 Season ${season.number} iniciada`)
        .setDescription(`O sistema de **season** está **ativo**.\n\n` +
        `Os pontos da carteira valem nesta season. A cada **6 meses** o saldo é zerado e o histórico fica salvo.\n\n` +
        `⏳ **A season será resetada em** ${formatResetWhen(season.ends_at)}`)
        .addFields({
        name: '📅 Início',
        value: (0, helpers_1.formatDiscordTimestamp)(season.started_at, 'F'),
        inline: true,
    }, {
        name: '🔄 Reset automático',
        value: formatResetWhen(season.ends_at),
        inline: true,
    })
        .setTimestamp()
        .setFooter({ text: `Season ${season.number} · 6 meses` });
}
function buildSeasonResetEmbed(result, color) {
    const closed = result.closedSeason;
    const opened = result.newSeason;
    const started = result.reason === 'start';
    const totalAnterior = result.previousScores.reduce((acc, s) => acc + (s.pontos ?? s.saldo ?? 0), 0);
    const users = result.previousScores.filter((s) => (s.pontos ?? s.saldo ?? 0) > 0).length;
    const scores = result.previousScores.map((s) => ({
        user_id: s.user_id,
        pontos: s.pontos ?? s.saldo ?? 0,
    }));
    const titulo = started
        ? `🏁 ${seasonLabel(opened)} iniciada`
        : closed
            ? `🔄 ${seasonLabel(closed)} resetada`
            : `🔄 Season resetada`;
    const desc = started
        ? `A season começou e **todos os saldos foram zerados**.\n\n` +
            `Os pontos anteriores foram salvos. Use \`/season-pontos\` para ver o histórico.\n\n` +
            `⏳ **A season será resetada de novo em** ${formatResetWhen(opened.ends_at)}`
        : (closed
            ? `A **${seasonLabel(closed)}** foi encerrada e a **${seasonLabel(opened)}** começou.\n\n`
            : `A carteira foi resetada e a **${seasonLabel(opened)}** começou.\n\n`) +
            `Os **pontos anteriores** foram salvos. Use \`/season-pontos\` para ver Season 1, 2, 3…\n\n` +
            `⏳ **A nova season será resetada em** ${formatResetWhen(opened.ends_at)}`;
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.parseEmbedColor)(color ?? '#5B4B8A'))
        .setTitle(titulo)
        .setDescription(desc)
        .addFields({
        name: closed ? `💰 Pontos anteriores (${seasonLabel(closed)})` : '💰 Pontos anteriores',
        value: topScoresLines(scores, 10).slice(0, 1024),
        inline: false,
    }, {
        name: '👥 Saldo zerado',
        value: `**${users}** jogador(es) · **${totalAnterior}** pts no total`,
        inline: true,
    }, {
        name: '🏁 Nova season',
        value: seasonLabel(opened),
        inline: true,
    }, {
        name: '⏳ Próximo reset',
        value: formatResetWhen(opened.ends_at),
        inline: false,
    })
        .setTimestamp()
        .setFooter({ text: closed ? `${seasonLabel(closed)} → ${seasonLabel(opened)}` : seasonLabel(opened) });
}
function allScoresForSeason(season) {
    if (season.status === 'active') {
        return (0, store_1.listSaldos)().map((s) => ({ user_id: s.user_id, pontos: s.saldo }));
    }
    return (0, store_2.getSeasonScores)(season.id, 1000);
}
function buildSeasonPontosEmbed(season, userId, color) {
    const isActive = season.status === 'active';
    const allScores = allScoresForSeason(season);
    const scores = [...allScores].filter((s) => s.pontos > 0).sort((a, b) => b.pontos - a.pontos);
    const userPontos = isActive ? (0, store_1.getSaldo)(userId) : (0, store_2.getUserSeasonScore)(season.id, userId);
    const rankIndex = scores.findIndex((s) => s.user_id === userId);
    const rankLabel = rankIndex >= 0 ? `#${rankIndex + 1}` : 'sem pontos';
    const status = isActive ? '🟢 Atual' : '📦 Encerrada';
    const fields = [
        {
            name: '💰 Seus pontos nesta season',
            value: `**${userPontos}** pts · posição **${rankLabel}**` +
                (!isActive && userPontos > 0 ? `\n_Saldo que você tinha antes do reset._` : ''),
            inline: false,
        },
        {
            name: '🏆 Ranking da season',
            value: topScoresLines(scores, 10).slice(0, 1024),
            inline: false,
        },
        {
            name: '📅 Período',
            value: `${(0, helpers_1.formatDiscordTimestamp)(season.started_at, 'D')} → ${isActive ? formatResetWhen(season.ends_at) : (0, helpers_1.formatDiscordTimestamp)(season.reset_at ?? season.ends_at, 'F')}`,
            inline: false,
        },
    ];
    if (isActive) {
        fields.push({
            name: '⏳ Reset',
            value: `A season será resetada em ${formatResetWhen(season.ends_at)}`,
            inline: false,
        });
    }
    return new discord_js_1.EmbedBuilder()
        .setColor((0, helpers_1.parseEmbedColor)(color ?? '#5B4B8A'))
        .setTitle(`${status} · ${season.number === 0 ? 'Pré-season' : `Season ${season.number}`}`)
        .setDescription(isActive
        ? `Esta é a season **atual**. Os pontos da sua carteira entram no ranking.`
        : `Season encerrada. Abaixo estão os **pontos anteriores** de cada jogador antes do reset.`)
        .addFields(fields)
        .setTimestamp()
        .setFooter({ text: `${season.number === 0 ? 'Pré-season' : `Season ${season.number}`} · escolha outra season no menu` });
}
function buildSeasonSelect(seasons, selectedId) {
    if (seasons.length === 0)
        return null;
    const options = seasons.slice(0, 25).map((s) => new discord_js_1.StringSelectMenuOptionBuilder()
        .setLabel(`${s.number === 0 ? 'Pré-season' : `Season ${s.number}`}${s.status === 'active' ? ' (atual)' : ''}`)
        .setDescription(s.status === 'active'
        ? 'Season em andamento'
        : `Encerrada · pontos anteriores salvos`)
        .setValue(String(s.id))
        .setDefault(s.id === selectedId)
        .setEmoji(s.status === 'active' ? '🟢' : '📦'));
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.StringSelectMenuBuilder()
        .setCustomId('season:ver')
        .setPlaceholder('Ver outra season (1, 2, 3…)')
        .addOptions(options));
}
async function announceToSeasonChannels(client, embeds) {
    const guilds = configService_1.configService.listSeasonChannels();
    let sent = 0;
    for (const row of guilds) {
        try {
            const ch = await client.channels.fetch(row.canal_season_id);
            if (!ch?.isTextBased() || !ch.isSendable())
                continue;
            await ch.send({ embeds });
            sent += 1;
        }
        catch (e) {
            logger_1.log.warn(`[season] Falha ao anunciar no canal ${row.canal_season_id}:`, e);
        }
    }
    return sent;
}
