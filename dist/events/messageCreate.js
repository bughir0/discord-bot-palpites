"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerMessageEvent = registerMessageEvent;
const discord_js_1 = require("discord.js");
const registry_1 = require("../core/registry");
const maintenanceMode_1 = require("../services/maintenanceMode");
function registerMessageEvent(client) {
    client.on(discord_js_1.Events.MessageCreate, async (message) => {
        if ((0, maintenanceMode_1.isMaintenanceActive)())
            return;
        for (const mod of registry_1.modules) {
            if (mod.onMessage) {
                try {
                    await mod.onMessage(message);
                }
                catch (e) {
                    console.error(`[message:${mod.id}]`, e);
                }
            }
        }
    });
}
