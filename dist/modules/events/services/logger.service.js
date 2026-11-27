"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoggerService = void 0;
const discord_js_1 = require("discord.js");
const env_1 = require("../config/env");
const adminLog_repository_1 = require("../database/repositories/adminLog.repository");
const embedResponse_1 = require("../utils/embedResponse");
/**
 * Logs administrativos: PostgreSQL + canal Discord opcional.
 */
class LoggerService {
    client;
    pool;
    constructor(client, pool) {
        this.client = client;
        this.pool = pool;
    }
    repo() {
        return new adminLog_repository_1.AdminLogRepository(this.pool);
    }
    async log(entry) {
        await this.repo().insert(entry);
        const channelId = env_1.env.adminLogChannelId;
        if (!channelId)
            return;
        try {
            const ch = await this.client.channels.fetch(channelId);
            if (!ch?.isTextBased() || ch.isDMBased())
                return;
            const text = ch;
            const desc = [
                `**Ação:** ${entry.action}`,
                `**Servidor:** \`${entry.guildId}\``,
                `**Ator:** <@${entry.actorId}>`,
            ];
            if (entry.targetId)
                desc.push(`**Alvo:** \`${entry.targetId}\``);
            if (entry.payload) {
                desc.push(`\`\`\`json\n${JSON.stringify(entry.payload).slice(0, 1800)}\n\`\`\``);
            }
            const embed = new discord_js_1.EmbedBuilder()
                .setTitle("Log administrativo")
                .setDescription(desc.join("\n").slice(0, 4000))
                .setColor(embedResponse_1.EMBED.neutral)
                .setTimestamp(new Date());
            await text.send({ embeds: [embed] });
        }
        catch {
            // Canal inválido ou sem permissão: log só no DB
        }
    }
}
exports.LoggerService = LoggerService;
