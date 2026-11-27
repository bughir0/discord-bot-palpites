"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createReadyListener = createReadyListener;
const discord_js_1 = require("discord.js");
function createReadyListener(client) {
    return () => {
        console.log(`[ready] ${client.user?.tag} (${client.user?.id})`);
        // Status do bot é definido em services/maintenanceMode (um só para o bot todo).
    };
}
