"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerReadyEvent = registerReadyEvent;
exports.sincronizarComandos = sincronizarComandos;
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
        // Espera os módulos iniciarem (a configuração inicial do servidor oficial pode trocar a liga).
        setTimeout(() => void sincronizarComandos(client), 8000).unref?.();
    });
}
/**
 * Registra os slash commands sozinho quando a lista muda (nome, opção, descrição…).
 * Antes era preciso rodar `npm run register` a cada atualização; sem isso, comandos
 * novos ou renomeados não apareciam. Desligue com AUTO_REGISTER_COMMANDS=false.
 */
async function sincronizarComandos(client, forcar = false) {
    if (process.env.AUTO_REGISTER_COMMANDS === 'false' && !forcar)
        return;
    try {
        const todos = (0, registry_1.allCommands)().map((c) => c.data.toJSON());
        // Liga pública: comandos que só o servidor oficial usa ficam registrados só nele (os outros servidores nem veem).
        const L = require("../services/liga");
        const guildId = L.ligaId();
        const chzId = L.chzId();
        const restritos = new Set([...L.COMANDOS_DO_OFICIAL, ...L.COMANDOS_DO_CHZ]);
        const body = guildId ? todos.filter((c) => !restritos.has(c.name)) : todos;
        // Comandos por servidor: os da liga no oficial e os de CHZ no servidor do CHZ (podem ser o mesmo).
        const porServidor = new Map();
        const juntar = (g, nomes) => { if (g) porServidor.set(g, [...(porServidor.get(g) ?? []), ...todos.filter((c) => nomes.has(c.name))]); };
        juntar(guildId, L.COMANDOS_DO_OFICIAL);
        juntar(chzId, L.COMANDOS_DO_CHZ);
        const oficiais = porServidor.get(guildId) ?? [];
        const hash = (0, node_crypto_1.createHash)('sha256').update(JSON.stringify([body, [...porServidor], guildId, chzId])).digest('hex');
        const db = (0, database_1.getDb)();
        db.exec(`CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT)`);
        const anterior = db.prepare(`SELECT v FROM app_kv WHERE k = 'commands_hash'`).get()?.v;
        if (anterior === hash && !forcar)
            return;
        await client.application.commands.set(body);
        // Tira os comandos restritos de servidores que deixaram de ser o oficial ou o do CHZ.
        const antes = (db.prepare(`SELECT v FROM app_kv WHERE k = 'commands_guilds'`).get()?.v ?? '').split(',').filter(Boolean);
        for (const g of antes.filter((x) => !porServidor.has(x))) {
            const guild = await client.guilds.fetch(g).catch(() => null);
            await guild?.commands.set([]).catch(() => null);
        }
        for (const [g, lista] of porServidor) {
            const guild = await client.guilds.fetch(g).catch(() => null);
            await guild?.commands.set(lista);
        }
        db.prepare(`INSERT INTO app_kv (k, v) VALUES ('commands_guilds', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run([...porServidor.keys()].join(','));
        db.prepare(`INSERT INTO app_kv (k, v) VALUES ('commands_hash', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`).run(hash);
        logger_1.log.info(`Slash commands atualizados: ${body.length} em todos os servidores e ${oficiais.length} só no servidor oficial. Pode levar alguns minutos para aparecer.`);
    }
    catch (error) {
        logger_1.log.error('Não consegui registrar os slash commands (rode `npm run register`):', error);
    }
}
