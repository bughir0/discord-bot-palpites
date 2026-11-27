"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeClientIp = normalizeClientIp;
exports.resolveClientIp = resolveClientIp;
/** Normaliza IPs de loopback (::1, 127.0.0.1) para exibição consistente. */
function normalizeClientIp(ip) {
    if (!ip)
        return null;
    const trimmed = ip.trim();
    if (!trimmed)
        return null;
    if (trimmed === '::1' ||
        trimmed === '127.0.0.1' ||
        trimmed === 'localhost' ||
        trimmed === '0:0:0:0:0:0:0:1') {
        return '127.0.0.1 (localhost)';
    }
    if (trimmed.startsWith('::ffff:')) {
        const v4 = trimmed.slice(7);
        if (v4 === '127.0.0.1')
            return '127.0.0.1 (localhost)';
        return v4;
    }
    return trimmed;
}
function resolveClientIp(forwardedFor, fallback) {
    const raw = forwardedFor?.split(',')[0]?.trim() ||
        fallback?.trim() ||
        null;
    return normalizeClientIp(raw);
}
