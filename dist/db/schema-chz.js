"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initChzSchema = initChzSchema;
/**
 * Tabelas do saldo em CHZ (Chiliz Chain).
 * Todos os valores monetários ficam em wei, como TEXT decimal, e são manipulados
 * com BigInt — nunca com float, para não perder precisão de 18 decimais.
 */
function initChzSchema(database) {
    database.exec(`
    CREATE TABLE IF NOT EXISTS chz_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 0,
      deposit_address TEXT,
      min_deposit_wei TEXT NOT NULL DEFAULT '10000000000000000000',
      bet_min_wei TEXT NOT NULL DEFAULT '1000000000000000000',
      bet_max_wei TEXT NOT NULL DEFAULT '500000000000000000000',
      withdraw_min_wei TEXT NOT NULL DEFAULT '50000000000000000000',
      mult_exato TEXT NOT NULL DEFAULT '5',
      mult_vencedor TEXT NOT NULL DEFAULT '1.8',
      log_channel_id TEXT,
      panel_channel_id TEXT,
      panel_message_id TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chz_balances (
      user_id TEXT PRIMARY KEY,
      username TEXT,
      balance_wei TEXT NOT NULL DEFAULT '0',
      total_deposited_wei TEXT NOT NULL DEFAULT '0',
      total_withdrawn_wei TEXT NOT NULL DEFAULT '0',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chz_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      delta_wei TEXT NOT NULL,
      balance_after_wei TEXT NOT NULL,
      source TEXT NOT NULL,
      reference TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_chz_ledger_user ON chz_ledger (user_id, id DESC);

    CREATE TABLE IF NOT EXISTS chz_deposits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_hash TEXT NOT NULL UNIQUE,
      user_id TEXT,
      from_address TEXT NOT NULL,
      to_address TEXT NOT NULL,
      amount_wei TEXT NOT NULL,
      block_number INTEGER,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'credited', 'orphan', 'rejected', 'below_min')),
      note TEXT,
      detected_by TEXT NOT NULL DEFAULT 'watcher',
      credited_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_chz_deposits_status ON chz_deposits (status, id DESC);
    CREATE INDEX IF NOT EXISTS idx_chz_deposits_user ON chz_deposits (user_id, id DESC);

    CREATE TABLE IF NOT EXISTS chz_withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      username TEXT,
      to_address TEXT NOT NULL,
      amount_wei TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'rejected')),
      tx_hash TEXT,
      note TEXT,
      decided_by TEXT,
      decided_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_chz_withdrawals_status ON chz_withdrawals (status, id DESC);
    CREATE INDEX IF NOT EXISTS idx_chz_withdrawals_user ON chz_withdrawals (user_id, id DESC);

    CREATE TABLE IF NOT EXISTS chz_bets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      palpite_id INTEGER,
      rodada_id INTEGER NOT NULL,
      partida_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT,
      amount_wei TEXT NOT NULL,
      payout_wei TEXT NOT NULL DEFAULT '0',
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'won', 'lost', 'refunded')),
      tipo TEXT,
      settled_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_chz_bets_pending ON chz_bets (rodada_id, partida_id, status);
    CREATE INDEX IF NOT EXISTS idx_chz_bets_user ON chz_bets (user_id, id DESC);

    CREATE TABLE IF NOT EXISTS chz_scan_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      last_block INTEGER,
      last_run_at TEXT,
      last_error TEXT
    );

    INSERT OR IGNORE INTO chz_config (id) VALUES (1);
    INSERT OR IGNORE INTO chz_scan_state (id) VALUES (1);
  `);
}
