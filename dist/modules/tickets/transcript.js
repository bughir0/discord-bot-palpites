"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { env } = require("../../config");
const { log } = require("../../utils/logger");
const MAX_MESSAGES = 2000;
const AVATAR_MAX_BYTES = 250_000;
const TZ = 'America/Sao_Paulo';
const transcriptsDir = path.join(path.dirname(env.databasePath), 'transcripts');
function ensureDir() {
    if (!fs.existsSync(transcriptsDir)) {
        fs.mkdirSync(transcriptsDir, { recursive: true });
    }
    return transcriptsDir;
}
/** `datetime('now')` do SQLite vem em UTC sem timezone; sem o Z o Node lê como hora local. */
function normalizeStamp(value) {
    const raw = String(value ?? '');
    return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw;
}
function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function formatDate(value) {
    const date = value instanceof Date ? value : new Date(normalizeStamp(value));
    if (Number.isNaN(date.getTime()))
        return '—';
    return date.toLocaleString('pt-BR', {
        timeZone: TZ,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}
function formatBytes(size) {
    if (!size)
        return '';
    if (size < 1024)
        return `${size} B`;
    if (size < 1024 * 1024)
        return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
}
function colorToHex(color) {
    if (typeof color !== 'number' || color <= 0)
        return '#4f545c';
    return `#${color.toString(16).padStart(6, '0')}`;
}
/** Converte markdown do Discord em HTML, preservando blocos de código. */
function renderMarkdown(text, ctx) {
    if (!text)
        return '';
    const blocks = [];
    let out = escapeHtml(text);
    out = out.replace(/```(?:[a-zA-Z0-9+#-]*)\n?([\s\S]*?)```/g, (_match, code) => {
        blocks.push(`<pre class="code"><code>${code.replace(/\n$/, '')}</code></pre>`);
        return `\u0000CB${blocks.length - 1}\u0000`;
    });
    out = out.replace(/`([^`\n]+)`/g, '<code class="inline">$1</code>');
    out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    out = out.replace(/__([^_]+)__/g, '<u>$1</u>');
    out = out.replace(/~~([^~]+)~~/g, '<s>$1</s>');
    out = out.replace(/\|\|([\s\S]+?)\|\|/g, '<span class="spoiler">$1</span>');
    out = out.replace(/^&gt;\s?(.*)$/gm, '<blockquote>$1</blockquote>');
    out = out.replace(/&lt;(a)?:([a-zA-Z0-9_]+):(\d+)&gt;/g, (_match, animated, name, id) => `<img class="emoji" src="https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}" alt=":${name}:" title=":${name}:">`);
    out = out.replace(/&lt;t:(\d+)(?::[tTdDfFR])?&gt;/g, (_match, ts) => `<span class="mention">${escapeHtml(formatDate(new Date(Number(ts) * 1000)))}</span>`);
    out = out.replace(/&lt;@!?(\d+)&gt;/g, (_match, id) => `<span class="mention">@${escapeHtml(ctx.users.get(id) ?? id)}</span>`);
    out = out.replace(/&lt;@&amp;(\d+)&gt;/g, (_match, id) => `<span class="mention">@${escapeHtml(ctx.roles.get(id) ?? 'cargo')}</span>`);
    out = out.replace(/&lt;#(\d+)&gt;/g, (_match, id) => `<span class="mention">#${escapeHtml(ctx.channels.get(id) ?? 'canal')}</span>`);
    out = out.replace(/(https?:\/\/[^\s"'<]+)/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>');
    out = out.replace(/\n/g, '<br>');
    return out.replace(/\u0000CB(\d+)\u0000/g, (_match, index) => blocks[Number(index)]);
}
/** Baixa o avatar e embute como data URI (transcript funciona offline). */
async function avatarDataUri(user, cache) {
    if (cache.has(user.id))
        return cache.get(user.id);
    let value = null;
    try {
        const url = user.displayAvatarURL({ extension: 'png', size: 64 });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        if (response.ok) {
            const buffer = Buffer.from(await response.arrayBuffer());
            if (buffer.length <= AVATAR_MAX_BYTES) {
                value = `data:image/png;base64,${buffer.toString('base64')}`;
            }
        }
    }
    catch {
        value = null;
    }
    cache.set(user.id, value);
    return value;
}
async function fetchAllMessages(channel) {
    const collected = [];
    let before;
    while (collected.length < MAX_MESSAGES) {
        const batch = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
        if (batch.size === 0)
            break;
        const page = [...batch.values()];
        collected.push(...page);
        before = page[page.length - 1].id;
        if (batch.size < 100)
            break;
    }
    return collected.reverse();
}
function buildMentionContext(guild, messages) {
    const users = new Map();
    const roles = new Map();
    const channels = new Map();
    for (const [id, role] of guild.roles.cache)
        roles.set(id, role.name);
    for (const [id, channel] of guild.channels.cache)
        channels.set(id, channel.name);
    for (const message of messages) {
        users.set(message.author.id, message.member?.displayName ?? message.author.username);
        for (const [id, user] of message.mentions.users) {
            if (!users.has(id))
                users.set(id, user.username);
        }
    }
    return { users, roles, channels };
}
function renderEmbed(embed, ctx) {
    const parts = [];
    parts.push(`<div class="embed" style="border-color:${colorToHex(embed.color)}">`);
    if (embed.author?.name)
        parts.push(`<div class="embed-author">${escapeHtml(embed.author.name)}</div>`);
    if (embed.title)
        parts.push(`<div class="embed-title">${renderMarkdown(embed.title, ctx)}</div>`);
    if (embed.description)
        parts.push(`<div class="embed-desc">${renderMarkdown(embed.description, ctx)}</div>`);
    if (embed.fields?.length) {
        parts.push('<div class="embed-fields">');
        for (const field of embed.fields) {
            parts.push(`<div class="embed-field${field.inline ? ' inline' : ''}">` +
                `<div class="embed-field-name">${renderMarkdown(field.name, ctx)}</div>` +
                `<div class="embed-field-value">${renderMarkdown(field.value, ctx)}</div>` +
                '</div>');
        }
        parts.push('</div>');
    }
    if (embed.image?.url)
        parts.push(`<img class="embed-image" src="${escapeHtml(embed.image.url)}" alt="imagem">`);
    if (embed.footer?.text)
        parts.push(`<div class="embed-footer">${escapeHtml(embed.footer.text)}</div>`);
    parts.push('</div>');
    return parts.join('');
}
function renderAttachments(message) {
    if (message.attachments.size === 0)
        return '';
    const parts = ['<div class="attachments">'];
    for (const attachment of message.attachments.values()) {
        const isImage = (attachment.contentType ?? '').startsWith('image/');
        if (isImage) {
            parts.push(`<a href="${escapeHtml(attachment.url)}" target="_blank" rel="noreferrer">` +
                `<img class="attachment" src="${escapeHtml(attachment.url)}" alt="${escapeHtml(attachment.name)}"></a>`);
            continue;
        }
        parts.push(`<a class="file" href="${escapeHtml(attachment.url)}" target="_blank" rel="noreferrer">` +
            `📎 ${escapeHtml(attachment.name)} <span class="size">${formatBytes(attachment.size)}</span></a>`);
    }
    parts.push('</div>');
    return parts.join('');
}
function renderAvatar(name, dataUri) {
    if (dataUri)
        return `<img class="avatar" src="${dataUri}" alt="${escapeHtml(name)}">`;
    const initial = escapeHtml((name || '?').slice(0, 1).toUpperCase());
    return `<div class="avatar fallback">${initial}</div>`;
}
function styles() {
    return `
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin:0; background:#1a1b1e; color:#dcddde; font-family:"gg sans","Segoe UI",Roboto,Helvetica,Arial,sans-serif; font-size:15px; line-height:1.45; }
    .wrap { max-width:920px; margin:0 auto; padding:24px 18px 64px; }
    .head { background:#232428; border:1px solid #2f3136; border-radius:12px; padding:20px 22px; margin-bottom:24px; }
    .head h1 { margin:0 0 4px; font-size:20px; color:#fff; }
    .head .sub { color:#96989d; font-size:13px; margin-bottom:16px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:10px 18px; }
    .item .k { color:#96989d; font-size:11px; text-transform:uppercase; letter-spacing:.04em; }
    .item .v { color:#f2f3f5; font-size:14px; word-break:break-word; }
    .msg { display:flex; gap:14px; padding:8px 6px; border-radius:8px; }
    .msg:hover { background:#232428; }
    .msg.same { padding-top:0; }
    .avatar { width:40px; height:40px; border-radius:50%; flex:0 0 40px; object-fit:cover; }
    .avatar.fallback { background:#5865f2; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:600; }
    .avatar.spacer { visibility:hidden; }
    .body { min-width:0; flex:1; }
    .meta { display:flex; align-items:baseline; gap:8px; }
    .author { color:#fff; font-weight:600; }
    .author.bot { color:#a8b6ff; }
    .tag { background:#5865f2; color:#fff; font-size:10px; padding:1px 4px; border-radius:4px; text-transform:uppercase; }
    .time { color:#72767d; font-size:11px; }
    .content { white-space:pre-wrap; word-wrap:break-word; }
    .mention { background:rgba(88,101,242,.24); color:#c9cdfb; border-radius:4px; padding:0 2px; }
    .emoji { width:20px; height:20px; vertical-align:-4px; }
    a { color:#00a8fc; text-decoration:none; }
    a:hover { text-decoration:underline; }
    blockquote { margin:4px 0; padding-left:10px; border-left:4px solid #4f545c; color:#b9bbbe; }
    code.inline { background:#2b2d31; padding:1px 4px; border-radius:4px; font-family:Consolas,Monaco,monospace; font-size:13px; }
    pre.code { background:#2b2d31; border:1px solid #1f2023; border-radius:6px; padding:10px 12px; overflow-x:auto; }
    pre.code code { font-family:Consolas,Monaco,monospace; font-size:13px; color:#d6d8db; }
    .spoiler { background:#202225; color:transparent; border-radius:4px; }
    .spoiler:hover { color:#dcddde; }
    .embed { border-left:4px solid #4f545c; background:#2b2d31; border-radius:6px; padding:10px 14px; margin:6px 0; max-width:520px; }
    .embed-author { font-size:13px; font-weight:600; color:#fff; }
    .embed-title { font-weight:600; color:#fff; margin-bottom:4px; }
    .embed-desc { font-size:14px; color:#dbdee1; }
    .embed-fields { display:flex; flex-wrap:wrap; gap:8px 16px; margin-top:8px; }
    .embed-field { flex:1 1 100%; }
    .embed-field.inline { flex:1 1 30%; }
    .embed-field-name { font-size:13px; font-weight:600; color:#fff; }
    .embed-field-value { font-size:13px; color:#dbdee1; }
    .embed-image { max-width:100%; border-radius:6px; margin-top:8px; }
    .embed-footer { color:#96989d; font-size:11px; margin-top:8px; }
    .attachments { display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; }
    .attachment { max-width:340px; max-height:280px; border-radius:8px; }
    .file { background:#2b2d31; border:1px solid #1f2023; border-radius:8px; padding:8px 12px; display:inline-block; }
    .file .size { color:#96989d; font-size:11px; }
    .sys { color:#96989d; font-style:italic; font-size:13px; }
    .foot { margin-top:32px; text-align:center; color:#72767d; font-size:12px; }
  `;
}
function buildHeader(info) {
    const items = [
        ['Ticket', `#${String(info.number).padStart(4, '0')}`],
        ['Tipo', info.typeLabel ?? '—'],
        ['Aberto por', info.openedBy],
        ['Aberto em', formatDate(info.createdAt)],
        ['Atendente', info.claimedBy ?? 'Ninguém assumiu'],
        ['Prioridade', info.priority],
        ['Fechado por', info.closedBy ?? '—'],
        ['Fechado em', info.closedAt ? formatDate(info.closedAt) : '—'],
        ['Mensagens', String(info.messageCount)],
        ['Participantes', info.participants || '—'],
    ];
    if (info.reason)
        items.push(['Motivo', info.reason]);
    const grid = items
        .map(([k, v]) => `<div class="item"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(v)}</div></div>`)
        .join('');
    return `<div class="head">
    <h1>${escapeHtml(info.channelName)}</h1>
    <div class="sub">${escapeHtml(info.guildName)} · transcript gerado em ${escapeHtml(formatDate(new Date()))}</div>
    <div class="grid">${grid}</div>
  </div>`;
}
async function renderMessages(messages, ctx) {
    const cache = new Map();
    const parts = [];
    let lastAuthor = null;
    let lastStamp = 0;
    for (const message of messages) {
        const stamp = message.createdTimestamp;
        const sameAuthor = lastAuthor === message.author.id && stamp - lastStamp < 7 * 60 * 1000;
        lastAuthor = message.author.id;
        lastStamp = stamp;
        const name = message.member?.displayName ?? message.author.username;
        const content = renderMarkdown(message.content, ctx);
        const embeds = message.embeds.map((embed) => renderEmbed(embed, ctx)).join('');
        const attachments = renderAttachments(message);
        if (!content && !embeds && !attachments)
            continue;
        if (sameAuthor) {
            parts.push('<div class="msg same">' +
                '<div class="avatar spacer"></div>' +
                `<div class="body"><div class="content">${content}</div>${embeds}${attachments}</div>` +
                '</div>');
            continue;
        }
        const avatar = renderAvatar(name, await avatarDataUri(message.author, cache));
        parts.push('<div class="msg">' +
            avatar +
            '<div class="body">' +
            '<div class="meta">' +
            `<span class="author${message.author.bot ? ' bot' : ''}">${escapeHtml(name)}</span>` +
            (message.author.bot ? '<span class="tag">bot</span>' : '') +
            `<span class="time">${escapeHtml(formatDate(message.createdAt))}</span>` +
            '</div>' +
            `<div class="content">${content}</div>${embeds}${attachments}` +
            '</div></div>');
    }
    if (parts.length === 0)
        parts.push('<div class="sys">Nenhuma mensagem registrada neste atendimento.</div>');
    return parts.join('\n');
}
/**
 * Gera o transcript HTML do canal do ticket e grava em data/transcripts.
 * Retorna caminho, nome do arquivo e link público (se TICKET_TRANSCRIPT_BASE_URL estiver definido).
 */
async function generateTranscript({ ticket, channel, guild, openedByLabel, claimedByLabel, closedByLabel, reason, participantsLabel }) {
    const messages = await fetchAllMessages(channel);
    const ctx = buildMentionContext(guild, messages);
    const header = buildHeader({
        number: ticket.number,
        typeLabel: ticket.type_label,
        openedBy: openedByLabel,
        claimedBy: claimedByLabel,
        closedBy: closedByLabel,
        closedAt: ticket.closed_at ?? new Date(),
        createdAt: ticket.created_at,
        priority: ticket.priority,
        messageCount: messages.length,
        participants: participantsLabel,
        reason,
        channelName: `#${channel.name}`,
        guildName: guild.name,
    });
    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ticket #${String(ticket.number).padStart(4, '0')} — ${escapeHtml(guild.name)}</title>
<style>${styles()}</style>
</head>
<body>
<div class="wrap">
${header}
${await renderMessages(messages, ctx)}
<div class="foot">Transcript gerado automaticamente pelo Palpito · ${messages.length} mensagem(ns)</div>
</div>
</body>
</html>`;
    ensureDir();
    const filename = `ticket-${String(ticket.number).padStart(4, '0')}-${randomBytes(4).toString('hex')}.html`;
    const filePath = path.join(transcriptsDir, filename);
    fs.writeFileSync(filePath, html, 'utf8');
    const base = env.ticketTranscriptBaseUrl;
    const url = base ? `${base.replace(/\/+$/, '')}/transcripts/${filename}` : null;
    log.debug(`[tickets] Transcript gerado: ${filename} (${messages.length} mensagens)`);
    return { filename, filePath, url, messageCount: messages.length };
}
function resolveTranscriptPath(filename) {
    if (!/^[a-zA-Z0-9._-]+\.html$/.test(filename))
        return null;
    const filePath = path.join(transcriptsDir, filename);
    if (!filePath.startsWith(transcriptsDir))
        return null;
    return fs.existsSync(filePath) ? filePath : null;
}
module.exports = {
    generateTranscript,
    resolveTranscriptPath,
    transcriptsDir,
};
