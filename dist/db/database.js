"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDb = getDb;
exports.closeDb = closeDb;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const config_1 = require("../config");
const schema_community_1 = require("./schema-community");
const schema_site_admins_1 = require("./schema-site-admins");
const schema_tickets_1 = require("./schema-tickets");
const schema_chz_1 = require("./schema-chz");
const migrations_seguranca_1 = require("./migrations-seguranca");
let db = null;
function getDb() {
    if (db)
        return db;
    const dir = node_path_1.default.dirname(config_1.env.databasePath);
    if (!node_fs_1.default.existsSync(dir)) {
        node_fs_1.default.mkdirSync(dir, { recursive: true });
    }
    db = new better_sqlite3_1.default(config_1.env.databasePath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema(db);
    (0, schema_community_1.initCommunitySchema)(db);
    (0, schema_site_admins_1.initSiteAdminSchema)(db);
    (0, schema_tickets_1.initTicketSchema)(db);
    (0, schema_chz_1.initChzSchema)(db);
    (0, migrations_seguranca_1.runSecurityMigrations)(db);
    purgeLegacyCopaData(db);
    return db;
}
function initSchema(database) {
    database.exec(`
    CREATE TABLE IF NOT EXISTS guild_config (
      guild_id TEXT PRIMARY KEY,
      canal_palpites_id TEXT,
      canal_resultados_id TEXT,
      campeonato_id INTEGER DEFAULT 10,
      pontos_exato INTEGER DEFAULT 3,
      pontos_vencedor INTEGER DEFAULT 1,
      cor_embed TEXT DEFAULT '#5B4B8A',
      notificar_resultados INTEGER DEFAULT 1,
      auto_verificar INTEGER DEFAULT 1,
      auto_abrir_rodada INTEGER DEFAULT 0,
      cargo_palpites_id TEXT,
      canal_season_id TEXT,
      aposta_mult_exato INTEGER DEFAULT 3,
      aposta_mult_vencedor INTEGER DEFAULT 2
    );

    CREATE TABLE IF NOT EXISTS rodadas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      campeonato_id INTEGER NOT NULL,
      numero_rodada INTEGER NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT,
      status TEXT DEFAULT 'aberta',
      aberta_em TEXT NOT NULL,
      fechada_em TEXT,
      resultados_publicados INTEGER DEFAULT 0,
      modalidade TEXT DEFAULT 'free',
      UNIQUE(guild_id, campeonato_id, numero_rodada)
    );

    CREATE TABLE IF NOT EXISTS partidas_rodada (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rodada_id INTEGER NOT NULL,
      partida_id INTEGER NOT NULL,
      time_mandante TEXT NOT NULL,
      time_visitante TEXT NOT NULL,
      sigla_mandante TEXT,
      sigla_visitante TEXT,
      escudo_mandante TEXT,
      escudo_visitante TEXT,
      estadio TEXT,
      data_realizacao TEXT,
      hora_realizacao TEXT,
      data_realizacao_iso TEXT,
      status TEXT DEFAULT 'agendado',
      placar_mandante INTEGER,
      placar_visitante INTEGER,
      processada INTEGER DEFAULT 0,
      FOREIGN KEY (rodada_id) REFERENCES rodadas(id) ON DELETE CASCADE,
      UNIQUE(rodada_id, partida_id)
    );

    CREATE TABLE IF NOT EXISTS palpites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rodada_id INTEGER NOT NULL,
      partida_id INTEGER NOT NULL,
      discord_user_id TEXT NOT NULL,
      discord_username TEXT,
      palpite_mandante INTEGER NOT NULL,
      palpite_visitante INTEGER NOT NULL,
      pontos INTEGER DEFAULT 0,
      aposta INTEGER DEFAULT 0,
      aposta_status TEXT DEFAULT 'none',
      aposta_payout INTEGER DEFAULT 0,
      criado_em TEXT NOT NULL,
      atualizado_em TEXT,
      FOREIGN KEY (rodada_id) REFERENCES rodadas(id) ON DELETE CASCADE,
      UNIQUE(rodada_id, partida_id, discord_user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_palpites_rodada ON palpites(rodada_id);
    CREATE INDEX IF NOT EXISTS idx_partidas_rodada ON partidas_rodada(rodada_id);
    CREATE INDEX IF NOT EXISTS idx_rodadas_guild ON rodadas(guild_id, status);
  `);
    ensureColumns(database, 'partidas_rodada', [
        ['sigla_mandante', 'TEXT'],
        ['sigla_visitante', 'TEXT'],
        ['escudo_mandante', 'TEXT'],
        ['escudo_visitante', 'TEXT'],
        ['estadio', 'TEXT'],
        ['data_realizacao', 'TEXT'],
        ['hora_realizacao', 'TEXT'],
    ]);
    ensureColumns(database, 'guild_config', [
        ['auto_abrir_rodada', 'INTEGER DEFAULT 0'],
        ['cargo_palpites_id', 'TEXT'],
        ['canal_season_id', 'TEXT'],
        ['aposta_mult_exato', 'INTEGER DEFAULT 3'],
        ['aposta_mult_vencedor', 'INTEGER DEFAULT 2'],
    ]);
    ensureColumns(database, 'palpites', [
        ['aposta', 'INTEGER DEFAULT 0'],
        ['aposta_status', `TEXT DEFAULT 'none'`],
        ['aposta_payout', 'INTEGER DEFAULT 0'],
    ]);
    ensureColumns(database, 'rodadas', [
        ['resultados_publicados', 'INTEGER DEFAULT 0'],
        ['modalidade', `TEXT DEFAULT 'free'`],
    ]);
}
/**
 * Remove residual Copa/CHZ rows once on startup.
 * Related partidas/palpites cascade via FK when present; otherwise cleaned explicitly.
 */
function purgeLegacyCopaData(database) {
    try {
        const hasModalidade = database
            .prepare(`PRAGMA table_info(rodadas)`)
            .all()
            .some((c) => c.name === 'modalidade');
        if (!hasModalidade)
            return;
        const copaIds = database
            .prepare(`SELECT id FROM rodadas WHERE modalidade = 'copa'`)
            .all()
            .map((r) => r.id);
        if (copaIds.length === 0)
            return;
        const delPalpites = database.prepare(`DELETE FROM palpites WHERE rodada_id = ?`);
        const delPartidas = database.prepare(`DELETE FROM partidas_rodada WHERE rodada_id = ?`);
        const delRodada = database.prepare(`DELETE FROM rodadas WHERE id = ?`);
        database.transaction(() => {
            for (const id of copaIds) {
                delPalpites.run(id);
                delPartidas.run(id);
                delRodada.run(id);
            }
        })();
    }
    catch {
        // Schema antigo ou DB vazio — ignora.
    }
}
/** Adiciona colunas que faltam em uma tabela existente (migration leve). */
function ensureColumns(database, table, columns) {
    const existing = new Set(database.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const [name, definition] of columns) {
        if (!existing.has(name)) {
            database.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
        }
    }
}
function closeDb() {
    if (db) {
        db.close();
        db = null;
    }
}
