"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.refreshEventAnnouncementEmbed = refreshEventAnnouncementEmbed;
const discord_js_1 = require("discord.js");
const embeds_1 = require("./embeds");
/**
 * Reconstrói o embed do anúncio com a lista atual de participantes e mantém o botão.
 */
async function refreshEventAnnouncementEmbed(ctx, guildId, eventId) {
    const event = await ctx.eventService.getEvent(guildId, eventId);
    if (!event || event.status !== "active" || !event.embed_message_id)
        return;
    const participants = await ctx.eventService.listParticipants(eventId);
    try {
        const ch = await ctx.client.channels.fetch(event.channel_id);
        if (!ch?.isTextBased() || ch.type === discord_js_1.ChannelType.DM)
            return;
        const msg = await ch.messages.fetch(event.embed_message_id);
        const embed = (0, embeds_1.buildEventAnnouncementEmbed)(event, `<@${event.organizer_id}>`, participants);
        await msg.edit({
            embeds: [embed],
            components: [(0, embeds_1.buildParticipateRow)(eventId)],
        });
    }
    catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        console.warn(`[eventAnnouncementRefresh] Falha ao atualizar anúncio eventId=${eventId} guildId=${guildId}: ${reason}`);
    }
}
