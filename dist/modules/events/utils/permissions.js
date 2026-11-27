"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.replyEphemeralCommand = replyEphemeralCommand;
exports.isStaff = isStaff;
exports.isAdmin = isAdmin;
exports.requireStaff = requireStaff;
exports.requireAdmin = requireAdmin;
const discord_js_1 = require("discord.js");
const env_1 = require("../config/env");
const embedResponse_1 = require("./embedResponse");
/**
 * Resposta ephemeral que funciona antes ou depois de `deferReply`
 * (evita "The application did not respond" e erros duplicados).
 */
async function replyEphemeralCommand(interaction, title, description, color = embedResponse_1.EMBED.error) {
    const embeds = [(0, embedResponse_1.embedResponse)(title, description, color)];
    if (interaction.deferred) {
        await interaction.editReply({ embeds });
    }
    else {
        await interaction.reply({ embeds, ephemeral: true });
    }
}
function memberHasAnyRole(member, roleIds) {
    if (roleIds.length === 0)
        return false;
    return roleIds.some((id) => member.roles.cache.has(id));
}
/** Staff: cargos em STAFF_ROLE_IDS ou permissão Gerenciar Servidor. */
function isStaff(member) {
    if (!member)
        return false;
    if (member.permissions.has(discord_js_1.PermissionFlagsBits.ManageGuild))
        return true;
    return memberHasAnyRole(member, [...env_1.env.staffRoleIds]);
}
/** Admin: cargos em ADMIN_ROLE_IDS ou Gerenciar Servidor (alinhado a operações sensíveis). */
function isAdmin(member) {
    if (!member)
        return false;
    if (member.permissions.has(discord_js_1.PermissionFlagsBits.ManageGuild))
        return true;
    if (env_1.env.adminRoleIds.length > 0)
        return memberHasAnyRole(member, [...env_1.env.adminRoleIds]);
    return false;
}
async function requireStaff(interaction) {
    const m = interaction.member;
    if (!m || typeof m === "string" || !("roles" in m)) {
        await replyEphemeralCommand(interaction, "Servidor necessário", "Este comando só pode ser usado em um **servidor**.", embedResponse_1.EMBED.error);
        return false;
    }
    if (!isStaff(m)) {
        await replyEphemeralCommand(interaction, "Sem permissão", "É necessário cargo de **staff** (configurado no bot) ou a permissão **Gerenciar servidor**.", embedResponse_1.EMBED.error);
        return false;
    }
    return true;
}
async function requireAdmin(interaction) {
    const m = interaction.member;
    if (!m || typeof m === "string" || !("roles" in m)) {
        await replyEphemeralCommand(interaction, "Servidor necessário", "Este comando só pode ser usado em um **servidor**.", embedResponse_1.EMBED.error);
        return false;
    }
    if (!isAdmin(m)) {
        await replyEphemeralCommand(interaction, "Sem permissão", "Apenas **administradores** (cargo configurado ou **Gerenciar servidor**) podem usar esta ação.", embedResponse_1.EMBED.error);
        return false;
    }
    return true;
}
