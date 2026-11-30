"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerReadyEvent = registerReadyEvent;
const discord_js_1 = require("discord.js");
const registry_1 = require("../core/registry");
const apiFutebol_1 = require("../services/apiFutebol");
const maintenanceMode_1 = require("../services/maintenanceMode");
const logger_1 = require("../utils/logger");
const node_crypto_1 = require("node:crypto");
const database_1 = require("../db/database");
function registerReadyEvent(client) {
    client.once(discord_js_1.Events.ClientReady, () => {
        const api = (0, apiFutebol_1.getApiUsageToday)();
        const labels = registry_1.modules.map((m) => m.id).join(', ');
        logger_1.log.success(`Palpito online como ${client.user?.tag}`);
        logger_1.log.info(`Módulos: ${labels}`);
        logger_1.log.info(`API Futebol hoje: ${api.count}/${api.limit} requisições`);
        if ((0, maintenanceMode_1.isMaintenanceActive)()) {
            logger_1.log.warn('Modo manutenção ATIVO — comandos e automações pausados.');
        }
        (0, maintenanceMode_1.applyMaintenancePresence)(client);
        void sincronizarComandos(client);
    });
}
/**
 * Registra os slash commands sozinho quando a lista muda (nome, opção, descrição…).
 * Antes era preciso rodar `npm run register` a cada atualização; sem isso, comandos
 * novos ou renomeados não apareciam. Desligue com AUTO_REGISTER_COMMANDS=false.
 */
async function sincronizarComandos(client) {
    if (process.env.AUTO_REGISTER_COMMANDS === 'false')
        return;
    try {
        const todos = (0, registry_1.allCommands)().map((c) => c.data.toJSON());
        // Liga pública: comandos que só o servidor oficial usa ficam registrados só nele (os outros servidores nem veem).
        const soOficial = require("../services/liga").COMANDOS_DO_OFICIAL;
        const guildId = process.env.DISCORD_GUILD_ID;
        const body = guildId ? todos.filter((c) => !soOficial.has(c.name)) : todos;
        const oficiais = guildId ? todos.filter((c) => soOficial.has(c.name)) : [];
        const hash = (0, node_crypto_1.createHash)('sha256').update(JSON.stringify([body, oficiais, guildId])).digest('hex');
        const db = (0, database_1.getDb)();
        db.exec(`CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT)`);
        const anterior = db.prepare(`SELECT v FROM app_kv WHERE k = 'commands_hash'`).get()?.v;
        if (anterior === hash)
            return;
        await client.application.commands.set(body);
        if (guildId) {
            const guild = await client.guilds.fetch(guildId).catch(() => null);
            await guild?.commands.set(oficiais);
        }
        db.prepare(`INSERT INTO app_kv (k, v) VALUES ('commands_hash', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run(hash);
        logger_1.log.info(`Slash commands atualizados: ${body.length} em todos os servidores e ${oficiais.length} só no servidor oficial. Pode levar alguns minutos para aparecer.`);
    }
    catch (error) {
        logger_1.log.error('Não consegui registrar os slash commands (rode `npm run register`):', error);
    }
}
