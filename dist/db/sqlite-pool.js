"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SqlitePool = void 0;
/** SQLite só aceita string, number, bigint, buffer e null nos binds. */
function bindParams(params) {
    return params.map((value) => (value instanceof Date ? value.toISOString() : value));
}
/**
 * Adaptador SQLite com API parecida com pg.Pool.
 * Permite reutilizar repositórios de eventos com mínimas alterações.
 */
class SqlitePool {
    db;
    constructor(db) {
        this.db = db;
    }
    async query(text, params = []) {
        const { sql, params: sqliteParams } = pgToSqlite(text, params);
        const upper = sql.trim().toUpperCase();
        const hasReturning = upper.includes(' RETURNING ');
        const isRead = upper.startsWith('SELECT') || upper.startsWith('WITH') || hasReturning;
        const bound = bindParams(sqliteParams);
        if (isRead) {
            const rows = this.db.prepare(sql).all(...bound);
            return { rows, rowCount: rows.length };
        }
        const result = this.db.prepare(sql).run(...bound);
        return { rows: [], rowCount: result.changes };
    }
    async connect() {
        return this;
    }
    release() {
        /* noop — sem pool de conexões no SQLite */
    }
    async end() {
        /* SQLite compartilhado com o bot — não fecha aqui */
    }
}
exports.SqlitePool = SqlitePool;
/**
 * Converte SQL estilo pg ($1, $2…) para SQLite (?).
 * Placeholders repetidos ($2 duas vezes) viram ? distintos com o mesmo valor — como no pg.
 */
function pgToSqlite(sql, params) {
    let out = sql
        .replace(/\bNOW\(\)/gi, "datetime('now')")
        .replace(/\bTIMESTAMPTZ\b/gi, 'TEXT')
        .replace(/\bJSONB\b/gi, 'TEXT')
        .replace(/\bBIGSERIAL\b/gi, 'INTEGER')
        .replace(/\bSMALLINT\b/gi, 'INTEGER');
    const sqliteParams = [];
    out = out.replace(/\$(\d+)/g, (_, num) => {
        sqliteParams.push(params[Number(num) - 1]);
        return '?';
    });
    return { sql: out, params: sqliteParams };
}
