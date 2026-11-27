"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureMigrationsTable = ensureMigrationsTable;
const pool_1 = require("./pool");
/** Tabela de controle; criada antes de qualquer arquivo .sql numerado. */
async function ensureMigrationsTable() {
    await pool_1.pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}
