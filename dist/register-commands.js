"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const config_1 = require("./config");
const registry_1 = require("./core/registry");
const logger_1 = require("./utils/logger");
/**
 * Registra os slash commands.
 *
 * Por padrão registra GLOBALMENTE (disponível em todos os servidores; o Discord
 * pode levar até 1h para propagar). Se quiser registro instantâneo só na guild
 * de teste, rode com `--guild` (usa DISCORD_GUILD_ID).
 */
async function registerCommands() {
    const rest = new discord_js_1.REST({ version: '10' }).setToken(config_1.env.discordToken);
    const body = (0, registry_1.allCommands)().map((cmd) => cmd.data.toJSON());
    const guildOnly = process.argv.includes('--guild');
    logger_1.log.info(`Registrando ${body.length} comandos...`);
    if (guildOnly) {
        if (!config_1.env.discordGuildId) {
            logger_1.log.error('--guild informado mas DISCORD_GUILD_ID está vazio no .env.');
            process.exit(1);
        }
        await rest.put(discord_js_1.Routes.applicationGuildCommands(config_1.env.discordClientId, config_1.env.discordGuildId), {
            body,
        });
        logger_1.log.success(`Comandos registrados (instantâneo) na guild ${config_1.env.discordGuildId}`);
        return;
    }
    await rest.put(discord_js_1.Routes.applicationCommands(config_1.env.discordClientId), { body });
    logger_1.log.success('Comandos registrados GLOBALMENTE (propagação pode levar até 1h).');
    // Limpa comandos antigos da guild para não aparecerem duplicados ao lado dos globais.
    if (config_1.env.discordGuildId) {
        try {
            await rest.put(discord_js_1.Routes.applicationGuildCommands(config_1.env.discordClientId, config_1.env.discordGuildId), {
                body: [],
            });
            logger_1.log.detail(`Comandos da guild ${config_1.env.discordGuildId} limpos (evita duplicatas).`);
        }
        catch (err) {
            logger_1.log.warn('Não foi possível limpar comandos da guild (siga normalmente).');
            logger_1.log.error('Detalhe:', err);
        }
    }
}
registerCommands().catch((error) => {
    logger_1.log.error('Erro ao registrar comandos:', error);
    process.exit(1);
});
