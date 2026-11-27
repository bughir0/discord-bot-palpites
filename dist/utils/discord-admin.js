"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isSiteAdmin = isSiteAdmin;
const discord_js_1 = require("discord.js");
function parseIdList(raw) {
    if (!raw)
        return [];
    return raw.split(',').map((s) => s.trim()).filter(Boolean);
}
const adminRoleIds = parseIdList(process.env.ADMIN_ROLE_IDS);
/** Admin do painel web: Administrador, Gerenciar servidor ou cargo em ADMIN_ROLE_IDS. */
function isSiteAdmin(member) {
    if (member.permissions.has(discord_js_1.PermissionFlagsBits.Administrator))
        return true;
    if (member.permissions.has(discord_js_1.PermissionFlagsBits.ManageGuild))
        return true;
    if (adminRoleIds.length > 0) {
        return adminRoleIds.some((id) => member.roles.cache.has(id));
    }
    return false;
}
