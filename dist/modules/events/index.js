"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Ponto de entrada: cliente Discord, migrações, registro de listeners.
 */
const discord_js_1 = require("discord.js");
process.on("unhandledRejection", (reason, promise) => {
    console.error("[unhandledRejection]", reason, promise);
});
process.on("uncaughtException", (err) => {
    console.error("[uncaughtException]", err);
    process.exit(1);
});
const env_1 = require("./config/env");
const pool_1 = require("./database/pool");
const migrate_1 = require("./database/migrate");
const context_1 = require("./context");
const ready_1 = require("./listeners/ready");
const interactionCreate_1 = require("./listeners/interactionCreate");
const messageCreate_1 = require("./listeners/messageCreate");
const syncApplicationCommands_1 = require("./commands/syncApplicationCommands");
async function bootstrap() {
    await (0, migrate_1.runMigrations)();
    const client = new discord_js_1.Client({
        intents: [
            discord_js_1.GatewayIntentBits.Guilds,
            discord_js_1.GatewayIntentBits.GuildMessages,
        ],
        partials: [discord_js_1.Partials.Channel],
    });
    const ctx = new context_1.BotContext(client, pool_1.pool);
    try {
        const activeEvents = await ctx.eventService.warmActiveEventCache();
        console.log(`[cache] ${activeEvents} evento(s) ativo(s) carregado(s)`);
    }
    catch (e) {
        console.error("[cache] Falha ao carregar eventos ativos:", e);
    }
    client.once("clientReady", (0, ready_1.createReadyListener)(client));
    client.on("interactionCreate", (0, interactionCreate_1.createInteractionCreateListener)(ctx));
    client.on("messageCreate", (0, messageCreate_1.createMessageCreateListener)(ctx));
    await client.login(env_1.env.discordToken);
    try {
        await (0, syncApplicationCommands_1.syncApplicationCommands)();
    }
    catch (e) {
        console.error("[slash] Falha ao registrar comandos na API do Discord:", e);
        throw e;
    }
    let shuttingDown = false;
    const shutdown = async () => {
        if (shuttingDown)
            return;
        shuttingDown = true;
        console.log("[shutdown] Encerrando…");
        try {
            client.destroy();
        }
        catch (e) {
            console.error("[shutdown] client.destroy:", e);
        }
        try {
            await pool_1.pool.end();
        }
        catch (e) {
            console.error("[shutdown] pool.end:", e);
        }
        process.exit(0);
    };
    process.on("SIGINT", () => void shutdown());
    process.on("SIGTERM", () => void shutdown());
}
bootstrap().catch((err) => {
    console.error("[fatal]", err);
    process.exit(1);
});
