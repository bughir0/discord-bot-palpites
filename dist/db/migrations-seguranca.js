"use strict";
/**
 * Migrações da revisão de segurança (onda 1). Idempotentes: rodam a cada boot.
 *
 * - registered_wallets.verified_at: carteira só recebe depósito/saque depois de
 *   provar posse por assinatura (site /palpites → Minha carteira).
 * - Carteiras antigas com histórico de depósito creditado para o mesmo membro, e
 *   registradas por um único membro, são consideradas verificadas (legado).
 * - Uma carteira verificada pertence a um único membro (índice único parcial).
 * - payout_claims: trava genérica "isto só pode ser pago uma vez" (quiz, eventos…).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.runSecurityMigrations = runSecurityMigrations;
function columns(db, table) {
    return new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
}
function runSecurityMigrations(db) {
    db.exec(`
    CREATE TABLE IF NOT EXISTS app_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS payout_claims (
      kind TEXT NOT NULL,
      ref TEXT NOT NULL,
      claimed_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (kind, ref)
    );
    CREATE INDEX IF NOT EXISTS idx_points_ledger_source_ref ON points_ledger (source, reference);
    CREATE TABLE IF NOT EXISTS event_saidas (
      event_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (event_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS quiz_pending_rewards (
      token TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
    if (!columns(db, 'registered_wallets').has('verified_at')) {
        db.exec(`ALTER TABLE registered_wallets ADD COLUMN verified_at TEXT`);
    }
    const jaAplicada = db.prepare(`SELECT 1 FROM app_migrations WHERE id = ?`);
    if (!jaAplicada.get('wallets_verified_v1')) {
        db.transaction(() => {
            const temDepositos = db
                .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'chz_deposits'`)
                .get();
            if (temDepositos) {
                db.exec(`
          UPDATE registered_wallets
          SET verified_at = datetime('now'), source = 'legado'
          WHERE verified_at IS NULL
            AND wallet_address IN (
              SELECT wallet_address FROM registered_wallets
              GROUP BY wallet_address HAVING COUNT(DISTINCT discord_user_id) = 1
            )
            AND EXISTS (
              SELECT 1 FROM chz_deposits d
              WHERE d.status = 'credited'
                AND d.from_address = registered_wallets.wallet_address
                AND d.user_id = registered_wallets.discord_user_id
            )
        `);
            }
            db.prepare(`INSERT INTO app_migrations (id) VALUES (?)`).run('wallets_verified_v1');
        })();
    }
    db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_registered_wallets_verified
      ON registered_wallets (wallet_address) WHERE verified_at IS NOT NULL;
  `);
}
