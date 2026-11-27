"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEventInGuild = getEventInGuild;
exports.listEventParticipantUserIds = listEventParticipantUserIds;
const event_repository_1 = require("./database/repositories/event.repository");
const participant_repository_1 = require("./database/repositories/participant.repository");
const pool_1 = require("./database/pool");
async function getEventInGuild(guildId, eventId) {
    return new event_repository_1.EventRepository(pool_1.pool).findByIdAndGuild(eventId, guildId);
}
async function listEventParticipantUserIds(eventId) {
    const participants = await new participant_repository_1.ParticipantRepository(pool_1.pool).listByEvent(eventId);
    return participants.map((p) => p.user_id);
}
