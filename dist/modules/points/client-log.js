"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.postCoLog = postCoLog;
exports.attachClientLogAction = attachClientLogAction;
const discord_js_1 = require("discord.js");
const config_1 = require("../../config");
const logger_1 = require("../../utils/logger");
async function postCoLog(client, action, details, footer) {
    const channelId = config_1.env.coLogChannelId;
    if (!channelId)
        return;
    try {
        const ch = await client.channels.fetch(channelId);
        if (!ch?.isTextBased())
            return;
        const embed = new discord_js_1.EmbedBuilder()
            .setTitle(`📝 Log: ${action}`)
            .setDescription(details.slice(0, 4000))
            .setColor(0x0099ff)
            .setTimestamp();
        if (footer)
            embed.setFooter({ text: footer });
        await ch.send({ embeds: [embed] });
    }
    catch (e) {
        logger_1.log.error('[points] Falha ao enviar log:', e);
    }
}
function attachClientLogAction(client) {
    client.logAction = async (action, details, interaction) => {
        await postCoLog(client, action, details, `Por ${interaction.user.tag}`);
    };
}
