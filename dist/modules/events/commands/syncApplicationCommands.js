"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncApplicationCommands = syncApplicationCommands;
const discord_js_1 = require("discord.js");
const env_1 = require("../config/env");
const registerCommands_1 = require("./registerCommands");
/**
 * Registra comandos slash na API (guild ou global, conforme .env).
 * Usado na inicialização do bot e por `npm run deploy-commands`.
 */
async function syncApplicationCommands() {
    const commands = [(0, registerCommands_1.buildEventoSlashCommand)().toJSON()];
    const rest = new discord_js_1.REST({ version: "10" }).setToken(env_1.env.discordToken);
    const useGuild = Boolean(env_1.env.guildId) && !env_1.env.forceGlobalSlashCommands;
    if (useGuild) {
        await rest.put(discord_js_1.Routes.applicationGuildCommands(env_1.env.clientId, env_1.env.guildId), {
            body: commands,
        });
        console.log(`[slash] Comandos sincronizados no servidor ${env_1.env.guildId}.`);
    }
    else {
        await rest.put(discord_js_1.Routes.applicationCommands(env_1.env.clientId), { body: commands });
        console.log("[slash] Comandos globais sincronizados (propagação pode levar até ~1h).");
        console.log("[slash] Se não aparecerem na hora, aguarde ou confirme o scope applications.commands no convite do bot.");
    }
}
