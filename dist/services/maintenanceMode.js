"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAINTENANCE_OWNER_ID = void 0;
exports.isMaintenanceOwner = isMaintenanceOwner;
exports.isMaintenanceActive = isMaintenanceActive;
exports.setMaintenanceActive = setMaintenanceActive;
exports.buildMaintenanceEmbed = buildMaintenanceEmbed;
exports.replyMaintenanceBlocked = replyMaintenanceBlocked;
exports.applyMaintenancePresence = applyMaintenancePresence;
const discord_js_1 = require("discord.js");
const database_1 = require("../db/database");
const logger_1 = require("../utils/logger");
const META_KEY = 'maintenance_mode';
/** Único usuário autorizado a usar /modo-manutencao */
// Dono do bot (único que liga/desliga a manutenção). Pode ser trocado por MAINTENANCE_OWNER_ID no .env.
exports.MAINTENANCE_OWNER_ID = (process.env.MAINTENANCE_OWNER_ID ?? '').trim() || '380475076174282753';
function ensureMetaTable() {
    (0, database_1.getDb)().exec(`
    CREATE TABLE IF NOT EXISTS bot_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}
function isMaintenanceOwner(userId) {
    return userId === exports.MAINTENANCE_OWNER_ID;
}
function isMaintenanceActive() {
    ensureMetaTable();
    const row = (0, database_1.getDb)()
        .prepare('SELECT value FROM bot_meta WHERE key = ?')
        .get(META_KEY);
    return row?.value === '1';
}
function setMaintenanceActive(active) {
    ensureMetaTable();
    const wasActive = isMaintenanceActive();
    (0, database_1.getDb)()
        .prepare(`INSERT INTO bot_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
        .run(META_KEY, active ? '1' : '0');
    if (active && !wasActive) {
        logger_1.log.warn('Modo manutenção ATIVADO — comandos, botões e automações pausados.');
    }
    else if (!active && wasActive) {
        logger_1.log.success('Modo manutenção DESATIVADO — bot voltou ao normal.');
    }
}
function buildMaintenanceEmbed() {
    return new discord_js_1.EmbedBuilder()
        .setColor(0xfaa61a)
        .setAuthor({ name: '🔧 Modo manutenção' })
        .setDescription('O **Palpito** está em manutenção temporária.\n\n' +
        'Comandos, botões e automações estão pausados. Tente novamente em breve.');
}
async function replyMaintenanceBlocked(interaction) {
    if (!interaction.isRepliable())
        return;
    try {
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp({
                embeds: [buildMaintenanceEmbed()],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
        }
        else {
            await interaction.reply({
                embeds: [buildMaintenanceEmbed()],
                flags: discord_js_1.MessageFlags.Ephemeral,
            });
        }
    }
    catch {
        // interação expirada ou já respondida
    }
}
function applyMaintenancePresence(client) {
    if (!client.user)
        return;
    if (isMaintenanceActive()) {
        void client.user.setActivity('🔧 Modo manutenção', { type: discord_js_1.ActivityType.Watching });
    }
    else {
        void client.user.setActivity('⚽ /palpite · dúvidas? /ajuda', { type: discord_js_1.ActivityType.Playing });
    }
}
