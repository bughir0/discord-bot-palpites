"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logPointCreditsToChannel = logPointCreditsToChannel;
exports.replyPointCredits = replyPointCredits;
exports.buildPointCreditsEmbeds = buildPointCreditsEmbeds;
const discord_js_1 = require("discord.js");
const client_log_1 = require("./client-log");
const FIELD_MAX = 1024;
const LOG_BODY_MAX = 3900;
/** Discord: soma de todos os embeds na mesma mensagem ≤ 6000 caracteres */
const MESSAGE_EMBED_BUDGET = 5800;
const MAX_EMBEDS_PER_MESSAGE = 10;
const COMPACT_LIST_MIN = 20;
function creditLine(r, compact) {
    return compact
        ? `<@${r.userId}> +${r.added}`
        : `<@${r.userId}> — +${r.added} pts (${r.before} → **${r.after}**)`;
}
function creditLines(results, compact) {
    return results.map((r) => creditLine(r, compact));
}
function chunkLines(lines, maxLen) {
    const chunks = [];
    let current = [];
    let len = 0;
    for (const line of lines) {
        const add = line.length + (current.length > 0 ? 1 : 0);
        if (line.length > maxLen) {
            if (current.length > 0) {
                chunks.push(current);
                current = [];
                len = 0;
            }
            chunks.push([line.slice(0, maxLen)]);
            continue;
        }
        if (len + add > maxLen && current.length > 0) {
            chunks.push(current);
            current = [];
            len = 0;
        }
        current.push(line);
        len += add;
    }
    if (current.length > 0)
        chunks.push(current);
    return chunks;
}
function embedCharCount(embed) {
    const data = embed.toJSON();
    let total = 0;
    if (data.title)
        total += data.title.length;
    if (data.description)
        total += data.description.length;
    if (data.footer?.text)
        total += data.footer.text.length;
    if (data.author?.name)
        total += data.author.name.length;
    for (const field of data.fields ?? []) {
        total += (field.name?.length ?? 0) + (field.value?.length ?? 0);
    }
    return total;
}
function batchEmbedsForMessages(embeds) {
    const batches = [];
    let current = [];
    let currentSize = 0;
    for (const embed of embeds) {
        const size = embedCharCount(embed);
        const overBudget = current.length > 0 &&
            (current.length >= MAX_EMBEDS_PER_MESSAGE || currentSize + size > MESSAGE_EMBED_BUDGET);
        if (overBudget) {
            batches.push(current);
            current = [];
            currentSize = 0;
        }
        current.push(embed);
        currentSize += size;
    }
    if (current.length > 0)
        batches.push(current);
    return batches;
}
function buildDetailEmbeds(lines, adminTag) {
    if (lines.length === 0)
        return [];
    const fieldChunks = chunkLines(lines, FIELD_MAX);
    const embeds = [];
    let embed = new discord_js_1.EmbedBuilder().setColor(0x57f287);
    let embedSize = 0;
    let fieldCount = 0;
    const flush = () => {
        if (fieldCount === 0)
            return;
        embed.setFooter({ text: `Por ${adminTag}` }).setTimestamp();
        embeds.push(embed);
        embed = new discord_js_1.EmbedBuilder().setColor(0x57f287);
        embedSize = 0;
        fieldCount = 0;
    };
    for (let i = 0; i < fieldChunks.length; i++) {
        const value = fieldChunks[i].join('\n');
        const name = i === 0 ? 'Creditados' : `Creditados (${i + 1})`;
        const fieldSize = name.length + value.length + 40;
        if (fieldCount > 0 &&
            (embedSize + fieldSize > MESSAGE_EMBED_BUDGET || fieldCount >= 25)) {
            flush();
        }
        embed.addFields({ name, value });
        embedSize += fieldSize;
        fieldCount++;
    }
    flush();
    return embeds;
}
function buildSummaryEmbed(title, summary, results, adminTag, failures) {
    const totalAdded = results.reduce((s, r) => s + r.added, 0);
    let description = summary;
    if (results.length > 0) {
        description += `\n\n**${results.length}** membro(s) · **+${totalAdded}** pts no total`;
    }
    if (failures && failures.length > 0) {
        const failLines = failures.slice(0, 8);
        if (failures.length > 8)
            failLines.push(`… e mais ${failures.length - 8} erro(s)`);
        description += `\n\n**Falhas (${failures.length}):**\n${failLines.join('\n')}`;
    }
    return new discord_js_1.EmbedBuilder()
        .setTitle(title)
        .setDescription(description.slice(0, 4096))
        .setColor(0x57f287)
        .setFooter({ text: `Por ${adminTag}` })
        .setTimestamp();
}
/** Registra cada crédito no canal de logs (CO_LOG_CHANNEL_ID). */
async function logPointCreditsToChannel(client, action, adminTag, results) {
    if (results.length === 0)
        return;
    const chunks = chunkLines(creditLines(results, results.length > COMPACT_LIST_MIN), LOG_BODY_MAX);
    for (let i = 0; i < chunks.length; i++) {
        const suffix = chunks.length > 1 ? ` (${i + 1}/${chunks.length})` : '';
        await (0, client_log_1.postCoLog)(client, `${action}${suffix}`, chunks[i].join('\n'), `Por ${adminTag}`);
    }
}
/** Resposta pública: resumo primeiro; lista longa em follow-ups paginados. */
async function replyPointCredits(interaction, title, summary, results, adminTag, failures) {
    const summaryEmbed = buildSummaryEmbed(title, summary, results, adminTag, failures);
    const compact = results.length > COMPACT_LIST_MIN;
    const detailEmbeds = buildDetailEmbeds(creditLines(results, compact), adminTag);
    const batches = batchEmbedsForMessages(detailEmbeds);
    const sendFirst = async (embeds) => {
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ embeds });
        }
        else {
            await interaction.reply({ embeds });
        }
    };
    await sendFirst([summaryEmbed]);
    for (const batch of batches) {
        await interaction.followUp({ embeds: batch });
    }
}
/** @deprecated Use replyPointCredits — mantido para compatibilidade interna mínima */
function buildPointCreditsEmbeds(title, summary, results, adminTag) {
    const summaryEmbed = buildSummaryEmbed(title, summary, results, adminTag);
    const compact = results.length > COMPACT_LIST_MIN;
    return [summaryEmbed, ...buildDetailEmbeds(creditLines(results, compact), adminTag)];
}
