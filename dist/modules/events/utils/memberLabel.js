"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveMemberLabel = resolveMemberLabel;
/** Nome de exibição do membro (ou username / ID como fallback). */
async function resolveMemberLabel(guild, userId) {
    try {
        const m = await guild.members.fetch({ user: userId, force: false });
        return m.displayName || m.user.username;
    }
    catch {
        try {
            const u = await guild.client.users.fetch(userId);
            return u.username;
        }
        catch {
            return userId;
        }
    }
}
