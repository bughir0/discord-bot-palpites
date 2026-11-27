"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createClient = createClient;
const discord_js_1 = require("discord.js");
const registry_1 = require("../core/registry");
function createClient() {
    const client = new discord_js_1.Client({
        intents: [
            discord_js_1.GatewayIntentBits.Guilds,
            discord_js_1.GatewayIntentBits.GuildMessages,
            discord_js_1.GatewayIntentBits.MessageContent,
            discord_js_1.GatewayIntentBits.GuildMembers,
        ],
        partials: [discord_js_1.Partials.Channel],
    });
    client.commands = new discord_js_1.Collection();
    for (const command of (0, registry_1.allCommands)()) {
        client.commands.set(command.data.name, command);
    }
    return client;
}
