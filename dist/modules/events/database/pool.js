"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.runMigrations = runMigrations;
const database_1 = require("../../../db/database");
const sqlite_pool_1 = require("../../../db/sqlite-pool");
let poolInstance = null;
function getPoolInstance() {
    if (!poolInstance) {
        poolInstance = new sqlite_pool_1.SqlitePool((0, database_1.getDb)());
    }
    return poolInstance;
}
/** Pool SQLite usado pelos repositórios de eventos (compatível com pg.Pool). */
exports.pool = {
    query: (text, params) => getPoolInstance().query(text, params ?? []),
    connect: () => getPoolInstance().connect(),
    release: () => getPoolInstance().release(),
    end: () => getPoolInstance().end(),
};
/** Migrações PG substituídas pelo schema unificado em initCommunitySchema. */
async function runMigrations() {
    /* noop */
}
