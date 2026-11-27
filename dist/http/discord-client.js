"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setHttpDiscordClient = setHttpDiscordClient;
exports.getHttpDiscordClient = getHttpDiscordClient;
let discordClient = null;
function setHttpDiscordClient(client) {
    discordClient = client;
}
function getHttpDiscordClient() {
    return discordClient;
}
