"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.log = void 0;
exports.initLogger = initLogger;
const config_1 = require("../config");
const LEVEL_RANK = {
    debug: 0,
    info: 1,
    success: 1,
    warn: 2,
    error: 3,
};
const LEVEL_EMOJI = {
    debug: '🔍',
    info: 'ℹ️',
    success: '✅',
    warn: '⚠️',
    error: '❌',
};
const WEBHOOK_COLOR = {
    debug: 0x99aab5,
    info: 0x5865f2,
    success: 0x57f287,
    warn: 0xfaa61a,
    error: 0xed4245,
};
const WEBHOOK_MAX_PER_MINUTE = 40;
const WEBHOOK_FLUSH_MS = 2000;
const WEBHOOK_MAX_BATCH = 12;
const WEBHOOK_MAX_BODY = 3900;
const LEVEL_TAG = {
    debug: 'DEBUG',
    info: 'INFO ',
    success: 'OK   ',
    warn: 'WARN ',
    error: 'ERROR',
};
let consoleMinRank = LEVEL_RANK.info;
let webhookMinRank = LEVEL_RANK.warn;
let mirrorConsole = true;
let webhookUrl = null;
const throttleMap = new Map();
const webhookQueue = [];
let webhookFlushTimer = null;
let webhookSentThisMinute = 0;
let webhookMinuteStart = Date.now();
function initLogger() {
    const general = (config_1.env.logLevel ?? 'info').toLowerCase();
    const consoleLevel = (process.env.LOG_CONSOLE_LEVEL ?? general).toLowerCase();
    const webhookLevel = (process.env.LOG_WEBHOOK_MIN_LEVEL ??
        config_1.env.logWebhookMinLevel ??
        'warn').toLowerCase();
    consoleMinRank = LEVEL_RANK[consoleLevel] ?? LEVEL_RANK.info;
    webhookMinRank = LEVEL_RANK[webhookLevel] ?? LEVEL_RANK.warn;
    mirrorConsole =
        config_1.env.logWebhookMirrorConsole !== false &&
            process.env.LOG_WEBHOOK_MIRROR_CONSOLE !== 'false';
    webhookUrl = config_1.env.logWebhookUrl?.trim() || null;
}
function ts() {
    return new Date().toLocaleString('pt-BR', { hour12: false });
}
function formatError(err) {
    if (!err)
        return '';
    if (err instanceof Error)
        return `\n   ↳ ${err.message}`;
    return `\n   ↳ ${String(err)}`;
}
function shouldEmit(level) {
    return LEVEL_RANK[level] >= consoleMinRank;
}
function shouldWebhook(level) {
    if (!webhookUrl)
        return false;
    const minRank = mirrorConsole ? consoleMinRank : webhookMinRank;
    return LEVEL_RANK[level] >= minRank;
}
function writeConsole(level, msg, err) {
    if (!shouldEmit(level))
        return false;
    const prefix = `${LEVEL_EMOJI[level]} [${ts()}]`;
    const line = `${prefix} ${msg}${formatError(err)}`;
    if (level === 'error') {
        console.error(line);
        return true;
    }
    if (level === 'warn') {
        console.warn(line);
        return true;
    }
    console.log(line);
    return true;
}
function resetWebhookRateLimitIfNeeded() {
    const now = Date.now();
    if (now - webhookMinuteStart >= 60_000) {
        webhookMinuteStart = now;
        webhookSentThisMinute = 0;
    }
}
function enqueueWebhook(level, msg, err) {
    if (!shouldWebhook(level))
        return;
    const fullMsg = err ? `${msg}${formatError(err)}` : msg;
    webhookQueue.push({ level, msg: fullMsg, at: Date.now() });
    scheduleWebhookFlush();
}
function scheduleWebhookFlush() {
    if (webhookFlushTimer)
        return;
    webhookFlushTimer = setTimeout(() => {
        webhookFlushTimer = null;
        void flushWebhookQueue();
    }, WEBHOOK_FLUSH_MS);
}
function formatWebhookTime(at) {
    return new Date(at).toLocaleTimeString('pt-BR', { hour12: false });
}
function formatWebhookLine(entry) {
    const tag = LEVEL_TAG[entry.level] ?? 'LOG  ';
    const text = entry.msg.replace(/\n\s*↳\s*/g, '\n       │ ');
    return `[${formatWebhookTime(entry.at)}] ${tag} │ ${text}`;
}
function buildWebhookDescription(batch) {
    let body = batch.map(formatWebhookLine).join('\n');
    if (body.length > WEBHOOK_MAX_BODY) {
        body = `${body.slice(0, WEBHOOK_MAX_BODY - 24)}\n... (truncado)`;
    }
    return `\`\`\`log\n${body}\n\`\`\``;
}
function buildWebhookTitle(batch, highest) {
    if (batch.length === 1) {
        return `📋 Terminal · ${highest.toUpperCase()}`;
    }
    return `📋 Terminal · ${batch.length} linhas`;
}
async function flushWebhookQueue() {
    if (!webhookUrl || webhookQueue.length === 0)
        return;
    resetWebhookRateLimitIfNeeded();
    if (webhookSentThisMinute >= WEBHOOK_MAX_PER_MINUTE) {
        webhookQueue.length = 0;
        return;
    }
    const batch = webhookQueue.splice(0, WEBHOOK_MAX_BATCH);
    const highest = batch.reduce((max, e) => (LEVEL_RANK[e.level] > LEVEL_RANK[max] ? e.level : max), batch[0].level);
    const description = buildWebhookDescription(batch);
    try {
        const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: 'Palpito Logs',
                embeds: [
                    {
                        title: buildWebhookTitle(batch, highest),
                        description,
                        color: WEBHOOK_COLOR[highest],
                        timestamp: new Date().toISOString(),
                        footer: { text: 'Palpito · espelho do terminal' },
                    },
                ],
            }),
        });
        if (res.ok || res.status === 204) {
            webhookSentThisMinute++;
        }
    }
    catch {
        // Falha silenciosa — evita loop de erro quando webhook/console estão indisponíveis.
    }
    if (webhookQueue.length > 0) {
        scheduleWebhookFlush();
    }
}
function emit(level, msg, err) {
    const printed = writeConsole(level, msg, err);
    if (printed) {
        enqueueWebhook(level, msg, err);
    }
}
exports.log = {
    debug(msg) {
        emit('debug', msg);
    },
    info(msg) {
        emit('info', msg);
    },
    success(msg) {
        emit('success', msg);
    },
    warn(msg, err) {
        emit('warn', msg, err);
    },
    error(msg, err) {
        emit('error', msg, err);
    },
    /** Compatibilidade — equivalente a debug (não aparece no terminal por padrão). */
    detail(msg) {
        emit('debug', msg);
    },
    /** Cron/job — só aparece no terminal se LOG_LEVEL=debug. */
    job(emoji, nome, extra) {
        emit('debug', `${emoji} ${nome}${extra ? ` · ${extra}` : ''}`);
    },
    /** Emite no máximo uma vez por chave no intervalo (evita spam de crons). */
    once(key, intervalMs, level, msg, err) {
        const now = Date.now();
        const last = throttleMap.get(key) ?? 0;
        if (now - last < intervalMs)
            return;
        throttleMap.set(key, now);
        emit(level, msg, err);
    },
    /** Resumo de job: info no terminal quando houve ação; silencioso quando não. */
    jobResult(nome, acaoRealizada, resumo) {
        if (!acaoRealizada)
            return;
        emit('info', `${nome}: ${resumo}`);
    },
};
