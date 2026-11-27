"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMessageCreateListener = createMessageCreateListener;
const eventAnnouncementRefresh_1 = require("../utils/eventAnnouncementRefresh");
/**
 * Conta mensagens de membros humanos no canal onde há evento ativo.
 * Ignora bots e DMs.
 */
function createMessageCreateListener(ctx) {
    return async (message) => {
        try {
            if (!message.guild || message.author.bot)
                return;
            if (message.channel.isDMBased())
                return;
            const result = await ctx.eventService.recordChannelMessage(message.channel.id, message.guild.id, message.author.id);
            if (!result.recorded || !result.eventId)
                return;
            if (result.wasNewParticipant) {
                await (0, eventAnnouncementRefresh_1.refreshEventAnnouncementEmbed)(ctx, message.guild.id, result.eventId);
            }
        }
        catch (e) {
            console.error("[messageCreate]", e);
        }
    };
}
