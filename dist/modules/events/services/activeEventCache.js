"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activeEventCache = void 0;
/**
 * Cache em memória de eventos ativos por canal.
 * Evita consulta ao PostgreSQL em cada messageCreate quando não há evento no canal.
 */
class ActiveEventCache {
    byChannel = new Map();
    key(guildId, channelId) {
        return `${guildId}:${channelId}`;
    }
    setFromEvent(event) {
        if (event.status !== "active")
            return;
        this.byChannel.set(this.key(event.guild_id, event.channel_id), {
            eventId: event.id,
            guildId: event.guild_id,
            channelId: event.channel_id,
            organizerId: event.organizer_id,
        });
    }
    get(guildId, channelId) {
        return this.byChannel.get(this.key(guildId, channelId)) ?? null;
    }
    removeChannel(guildId, channelId) {
        this.byChannel.delete(this.key(guildId, channelId));
    }
    removeGuild(guildId) {
        for (const [key, value] of this.byChannel) {
            if (value.guildId === guildId)
                this.byChannel.delete(key);
        }
    }
    clear() {
        this.byChannel.clear();
    }
    size() {
        return this.byChannel.size;
    }
}
exports.activeEventCache = new ActiveEventCache();
