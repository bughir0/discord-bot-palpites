"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bootstrapModules = bootstrapModules;
exports.registerModuleJobs = registerModuleJobs;
const registry_1 = require("../core/registry");
const logger_1 = require("../utils/logger");
async function bootstrapModules(client) {
    // Um módulo com erro no início não impede os outros (antes, o primeiro erro parava a fila).
    for (const mod of registry_1.modules) {
        if (mod.onReady) {
            try {
                await mod.onReady(client);
                logger_1.log.info(`[palpito] Módulo "${mod.label}" pronto`);
            }
            catch (error) {
                logger_1.log.error(`[palpito] Módulo "${mod.label}" falhou ao iniciar:`, error);
            }
        }
    }
}
function registerModuleJobs(client) {
    for (const mod of registry_1.modules) {
        mod.registerJobs?.(client);
    }
}
