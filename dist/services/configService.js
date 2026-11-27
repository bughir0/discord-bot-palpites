"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.configService = exports.ConfigService = void 0;
exports.getCanalPalpites = getCanalPalpites;
exports.getCanalResultados = getCanalResultados;
const config_1 = require("../config");
const database_1 = require("../db/database");
function getCanalPalpites(config) {
    return config.canal_palpites_id;
}
function getCanalResultados(config) {
    return config.canal_resultados_id;
}
class ConfigService {
    getOrCreate(guildId) {
        const db = (0, database_1.getDb)();
        let config = db
            .prepare('SELECT * FROM guild_config WHERE guild_id = ?')
            .get(guildId);
        if (!config) {
            db.prepare(`
        INSERT INTO guild_config (
          guild_id, canal_palpites_id, canal_resultados_id,
          campeonato_id, pontos_exato, pontos_vencedor,
          cor_embed, notificar_resultados, auto_verificar,
          auto_abrir_rodada, cargo_palpites_id
        ) VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(guildId, config_1.DEFAULT_GUILD_CONFIG.campeonato_id, config_1.DEFAULT_GUILD_CONFIG.pontos_exato, config_1.DEFAULT_GUILD_CONFIG.pontos_vencedor, config_1.DEFAULT_GUILD_CONFIG.cor_embed, config_1.DEFAULT_GUILD_CONFIG.notificar_resultados, config_1.DEFAULT_GUILD_CONFIG.auto_verificar, config_1.DEFAULT_GUILD_CONFIG.auto_abrir_rodada, config_1.DEFAULT_GUILD_CONFIG.cargo_palpites_id);
            config = db
                .prepare('SELECT * FROM guild_config WHERE guild_id = ?')
                .get(guildId);
        }
        return config;
    }
    update(guildId, fields) {
        this.getOrCreate(guildId);
        const db = (0, database_1.getDb)();
        const entries = Object.entries(fields).filter(([, v]) => v !== undefined);
        if (entries.length === 0)
            return this.getOrCreate(guildId);
        const setClause = entries.map(([key]) => `${key} = ?`).join(', ');
        const values = entries.map(([, value]) => value);
        db.prepare(`UPDATE guild_config SET ${setClause} WHERE guild_id = ?`).run(...values, guildId);
        return this.getOrCreate(guildId);
    }
    listAutoAbrirGuilds() {
        return (0, database_1.getDb)()
            .prepare(`SELECT * FROM guild_config WHERE auto_abrir_rodada = 1 AND canal_palpites_id IS NOT NULL`)
            .all();
    }
    /** Cargo a marcar ao abrir rodada — primeiro o da guild, depois o padrão do .env. */
    getCargoPalpitesId(config) {
        return config.cargo_palpites_id ?? config_1.env.palpiteCargoId ?? null;
    }
    listSeasonChannels() {
        return (0, database_1.getDb)()
            .prepare(`SELECT guild_id, canal_season_id, cor_embed FROM guild_config WHERE canal_season_id IS NOT NULL`)
            .all();
    }
    getApostaMultipliers(config) {
        return {
            exato: config.aposta_mult_exato ?? config_1.env.apostaMultExato ?? 3,
            vencedor: config.aposta_mult_vencedor ?? config_1.env.apostaMultVencedor ?? 2,
        };
    }
}
exports.ConfigService = ConfigService;
exports.configService = new ConfigService();
