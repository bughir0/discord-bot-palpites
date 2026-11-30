"use strict";
/** /estatisticas: resumo da comunidade no Discord, com link para a página completa no site. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.estatisticasModule = void 0;
const discord_js_1 = require("discord.js");
const config_1 = require("../../config");
const estatisticas_1 = require("../../services/estatisticas");
const COR = 0xf7b731;
const MEDALHAS = ['🥇', '🥈', '🥉'];
const fmt = (n) => Number(n ?? 0).toLocaleString('pt-BR');
function lista(itens, valor, max = 5) {
    if (!itens.length)
        return '_Ninguém ainda._';
    return itens.slice(0, max).map((p, i) => `${MEDALHAS[i] ?? `\`${i + 1}.\``} **${p.nome.replace(/([*_`~|>])/g, '\$1')}** · ${valor(p)}`).join('\n');
}
function montarEmbed(d) {
    const t = d.totais;
    const e = new discord_js_1.EmbedBuilder()
        .setColor(COR)
        .setTitle('📊 Estatísticas da comunidade')
        .setDescription([
        `👥 **${fmt(t.ativos30)}** pessoas ativas nos últimos ${d.diasAtivos} dias`,
        `⚽ **${fmt(t.palpites)}** palpites em ${fmt(t.rodadas)} rodadas · 🎉 **${fmt(t.eventos)}** eventos com ${fmt(t.participacoes)} participações`,
        `🎮 **${fmt(t.quizzesJogados)}** quizzes jogados · 🎟️ **${fmt(t.fichasBingo)}** fichas de bingo`,
        t.usos ? `🤖 **${fmt(t.usos30)}** usos do bot nos últimos ${d.diasAtivos} dias` : null,
    ].filter(Boolean).join('\n'))
        .addFields({ name: '🔥 Mais ativos', value: lista(d.maisAtivos, (p) => `${p.dias} ${p.dias === 1 ? 'dia' : 'dias'}`), inline: true }, { name: '🏆 Top pontos', value: lista(d.topPontos, (p) => `${fmt(p.pontos)} pts`), inline: true }, { name: '​', value: '​', inline: false }, { name: '🎉 Mais presentes em eventos', value: lista(d.topEventos, (p) => `${p.eventos} eventos`), inline: true }, { name: '⚽ Melhores palpiteiros', value: lista(d.topPalpites, (p) => `${fmt(p.pontos)} pts · ${p.exatos} exatos`), inline: true })
        .setFooter({ text: 'Atualiza a cada 5 minutos' })
        .setTimestamp(new Date(d.geradoEm));
    if (d.temporada)
        e.setAuthor({ name: `Temporada ${d.temporada.numero}` });
    return e;
}
const estatisticasCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('estatisticas')
        .setDescription('Estatísticas da comunidade: mais ativos, top pontos, eventos e palpites'),
    execute: async (interaction) => {
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        const d = await (0, estatisticas_1.montarEstatisticas)();
        const components = [];
        if (config_1.env.publicSiteUrl) {
            components.push(new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
                .setStyle(discord_js_1.ButtonStyle.Link)
                .setLabel('Ver tudo no site')
                .setURL(`${config_1.env.publicSiteUrl}/estatisticas`)));
        }
        await interaction.editReply({ embeds: [montarEmbed(d)], components });
    },
};
exports.estatisticasModule = {
    id: 'estatisticas',
    label: 'Estatísticas da comunidade',
    commands: [estatisticasCommand],
};
exports.montarEmbed = montarEmbed;
