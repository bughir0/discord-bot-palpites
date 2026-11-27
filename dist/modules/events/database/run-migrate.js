"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Script CLI: aplica migrações SQL pendentes (npm run migrate).
 */
const promises_1 = __importDefault(require("node:fs/promises"));
const node_path_1 = __importDefault(require("node:path"));
const node_url_1 = require("node:url");
const pool_1 = require("./pool");
const ensureMigrationsTable_1 = require("./ensureMigrationsTable");
const __dirname = node_path_1.default.dirname((0, node_url_1.fileURLToPath)(import.meta.url));
async function main() {
    await (0, ensureMigrationsTable_1.ensureMigrationsTable)();
    const migrationsDir = node_path_1.default.join(__dirname, "migrations");
    const files = (await promises_1.default.readdir(migrationsDir))
        .filter((f) => f.endsWith(".sql"))
        .sort();
    for (const file of files) {
        const applied = await pool_1.pool.query("SELECT 1 FROM schema_migrations WHERE filename = $1", [file]);
        if (applied.rowCount && applied.rowCount > 0) {
            console.log(`[migrate] Pulando (já aplicada): ${file}`);
            continue;
        }
        const sql = await promises_1.default.readFile(node_path_1.default.join(migrationsDir, file), "utf8");
        const client = await pool_1.pool.connect();
        try {
            await client.query("BEGIN");
            await client.query(sql);
            await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [
                file,
            ]);
            await client.query("COMMIT");
            console.log(`[migrate] Aplicada: ${file}`);
        }
        catch (e) {
            await client.query("ROLLBACK");
            throw e;
        }
        finally {
            client.release();
        }
    }
    await pool_1.pool.end();
}
main().catch((err) => {
    console.error(err);
    process.exit(1);
});
