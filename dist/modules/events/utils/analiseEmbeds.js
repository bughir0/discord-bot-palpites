"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ANALISE_EVENTS_PER_PAGE = exports.ANALISE_RANK_PER_PAGE = exports.BUTTON_ANALISE_PREFIX = void 0;
exports.buildAnaliseCustomId = buildAnaliseCustomId;
exports.parseAnaliseCustomId = parseAnaliseCustomId;
exports.saoPauloNowParts = saoPauloNowParts;
exports.periodLabel = periodLabel;
exports.buildAnaliseListPayload = buildAnaliseListPayload;
exports.buildAnaliseRankPayload = buildAnaliseRankPayload;
const discord_js_1 = require("discord.js");
exports.BUTTON_ANALISE_PREFIX = "evt:analise:";
exports.ANALISE_EVENTS_PER_PAGE = 8;
exports.ANALISE_RANK_PER_PAGE = 12;
/** `evt:analise:<view>:<ano>:<mes>:<page>:<slot>` — mes `0` = ano inteiro. */
function buildAnaliseCustomId(view, year, month, page, slot = "go") {
    return `${exports.BUTTON_ANALISE_PREFIX}${view}:${year}:${month}:${page}:${slot}`;
}
function parseAnaliseCustomId(customId) {
    if (!customId.startsWith(exports.BUTTON_ANALISE_PREFIX))
        return null;
    const rest = customId.slice(exports.BUTTON_ANALISE_PREFIX.length);
    const m = /^(lista|rank):(\d{4}):(\d{1,2}):(\d+):([a-z]+)$/.exec(rest);
    if (!m)
        return null;
    const year = Number(m[2]);
    const month = Number(m[3]);
    const page = Number(m[4]);
    const slot = m[5];
    if (slot === "lbl" || slot === "noop")
        return null;
    if (month < 0 || month > 12 || page < 0 || !Number.isFinite(year))
        return null;
    return { view: m[1], year, month, page };
}
/** Mês/ano atuais no fuso America/Sao_Paulo (alinhado aos nomes dos eventos). */
function saoPauloNowParts() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
    }).formatToParts(new Date());
    const year = Number(parts.find((p) => p.type === "year")?.value);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    return { year, month };
}
/** Rótulo do período: `2026` ou `06/2026`. */
function periodLabel(year, month) {
    if (month == null || month === 0)
        return String(year);
    return `${String(month).padStart(2, "0")}/${year}`;
}
function statusLabel(status) {
    if (status === "active")
        return "ativo";
    if (status === "ended")
        return "finalizado";
    return status;
}
function buildNavRow(view, year, month, page, totalPages) {
    const prevPage = Math.max(0, page - 1);
    const nextPage = Math.min(totalPages - 1, page + 1);
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId(buildAnaliseCustomId(view, year, month, prevPage, "prev"))
        .setLabel("◀")
        .setStyle(discord_js_1.ButtonStyle.Secondary)
        .setDisabled(page <= 0 || totalPages <= 1), new discord_js_1.ButtonBuilder()
        .setCustomId(buildAnaliseCustomId(view, year, month, page, "lbl"))
        .setLabel(`${page + 1}/${Math.max(1, totalPages)}`)
        .setStyle(discord_js_1.ButtonStyle.Secondary)
        .setDisabled(true), new discord_js_1.ButtonBuilder()
        .setCustomId(buildAnaliseCustomId(view, year, month, nextPage, "next"))
        .setLabel("▶")
        .setStyle(discord_js_1.ButtonStyle.Secondary)
        .setDisabled(page >= totalPages - 1 || totalPages <= 1));
}
function buildViewRow(year, month, page, activeView) {
    return new discord_js_1.ActionRowBuilder().addComponents(new discord_js_1.ButtonBuilder()
        .setCustomId(buildAnaliseCustomId("lista", year, month, activeView === "lista" ? page : 0, "tab"))
        .setLabel("Lista + resumo")
        .setStyle(activeView === "lista" ? discord_js_1.ButtonStyle.Primary : discord_js_1.ButtonStyle.Secondary), new discord_js_1.ButtonBuilder()
        .setCustomId(buildAnaliseCustomId("rank", year, month, activeView === "rank" ? page : 0, "tab"))
        .setLabel("Ranking msgs")
        .setStyle(activeView === "rank" ? discord_js_1.ButtonStyle.Primary : discord_js_1.ButtonStyle.Secondary));
}
/**
 * Payload da aba lista: resumo + eventos paginados (mês ou ano).
 */
function buildAnaliseListPayload(params) {
    const { year, month, page, events, aggregate } = params;
    const totalPages = Math.max(1, Math.ceil(events.length / exports.ANALISE_EVENTS_PER_PAGE));
    const safePage = Math.min(Math.max(0, page), totalPages - 1);
    const start = safePage * exports.ANALISE_EVENTS_PER_PAGE;
    const slice = events.slice(start, start + exports.ANALISE_EVENTS_PER_PAGE);
    const ended = events.filter((e) => e.status === "ended").length;
    const active = events.filter((e) => e.status === "active").length;
    const yearScope = month == null || month === 0;
    const lines = slice.length
        ? slice.map((e) => {
            const ts = Math.floor((e.ended_at ?? e.started_at).getTime() / 1000);
            return `• \`${e.id}\` **${e.name}** — ${statusLabel(e.status)} — <t:${ts}:d>`;
        })
        : [yearScope ? "_Nenhum evento neste ano._" : "_Nenhum evento neste mês._"];
    const embed = new discord_js_1.EmbedBuilder()
        .setTitle(`Análise de eventos — ${periodLabel(year, month)}`)
        .setColor(0x5865f2)
        .setDescription(lines.join("\n").slice(0, 4000))
        .addFields({
        name: yearScope ? "Resumo do ano" : "Resumo do mês",
        value: [
            `Eventos no período: **${events.length}** (${ended} finalizado(s), ${active} ativo(s))`,
            aggregate
                ? [
                    `Agregado (finalizações): **${aggregate.events_finished}** evento(s)`,
                    `Participações (soma): **${aggregate.total_participations}**`,
                    `Mensagens (soma): **${aggregate.total_messages}**`,
                ].join("\n")
                : "_Sem dados agregados ainda._",
        ].join("\n"),
        inline: false,
    })
        .setFooter({
        text: yearScope
            ? "Ano inteiro. Informe mes:1–12 para filtrar um mês. /evento detalhes + ID."
            : "Use /evento detalhes com o ID. Omita mes para ver o ano inteiro.",
    });
    return {
        embeds: [embed],
        components: [
            buildViewRow(year, month, safePage, "lista"),
            buildNavRow("lista", year, month, safePage, totalPages),
        ],
    };
}
/**
 * Payload da aba ranking: mensagens por membro (paginado).
 */
function buildAnaliseRankPayload(params) {
    const { year, month, page, ranking } = params;
    const totalPages = Math.max(1, Math.ceil(ranking.length / exports.ANALISE_RANK_PER_PAGE));
    const safePage = Math.min(Math.max(0, page), totalPages - 1);
    const start = safePage * exports.ANALISE_RANK_PER_PAGE;
    const slice = ranking.slice(start, start + exports.ANALISE_RANK_PER_PAGE);
    const yearScope = month == null || month === 0;
    const lines = slice.length
        ? slice.map((r, i) => {
            const pos = start + i + 1;
            return `${pos}. <@${r.user_id}> — **${r.total_messages}** msgs em **${r.events_joined}** evento(s)`;
        })
        : ["_Sem dados de ranking neste período._"];
    const embed = new discord_js_1.EmbedBuilder()
        .setTitle(`Ranking de participação — ${periodLabel(year, month)}`)
        .setColor(0xfee75c)
        .setDescription(lines.join("\n").slice(0, 4000))
        .setFooter({
        text: yearScope
            ? "Base: eventos finalizados no ano. Troque de aba para a lista."
            : "Base: eventos finalizados no mês. Troque de aba para a lista.",
    });
    return {
        embeds: [embed],
        components: [
            buildViewRow(year, month, safePage, "rank"),
            buildNavRow("rank", year, month, safePage, totalPages),
        ],
    };
}
