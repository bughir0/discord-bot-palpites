"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initCommunitySchema = initCommunitySchema;
/** Tabelas compartilhadas: pontos, loja, wallets, eventos, quiz */
function initCommunitySchema(database) {
    database.exec(`
    -- ========== PONTOS (chiliz bot) ==========
    CREATE TABLE IF NOT EXISTS community_users (
      user_id TEXT PRIMARY KEY,
      saldo INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shop_settings (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      title TEXT,
      description TEXT,
      image_url TEXT,
      color TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shop_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price INTEGER NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      image_url TEXT,
      delivery_type TEXT NOT NULL DEFAULT 'none',
      delivery_role_id TEXT,
      delivery_text TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_shop_items_guild ON shop_items (guild_id);

    CREATE TABLE IF NOT EXISTS shop_purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      item_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      total_price INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      purchase_code TEXT,
      staff_id TEXT,
      delivered_at TEXT,
      delivery_note TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (item_id) REFERENCES shop_items(id)
    );
    CREATE INDEX IF NOT EXISTS idx_shop_purchases_guild_user ON shop_purchases (guild_id, user_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_purchases_code ON shop_purchases (purchase_code);

    -- ========== WALLETS (RegistroDeCarteira + palpites) ==========
    CREATE TABLE IF NOT EXISTS registered_wallets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      discord_user_id TEXT NOT NULL,
      discord_username TEXT,
      wallet_address TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      signed_message TEXT,
      assinatura TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(discord_user_id, wallet_address)
    );
    CREATE INDEX IF NOT EXISTS idx_registered_wallets_user ON registered_wallets (discord_user_id);
    CREATE INDEX IF NOT EXISTS idx_registered_wallets_address ON registered_wallets (wallet_address);

    -- ========== EVENTOS ==========
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      organizer_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      embed_message_id TEXT,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      planned_duration_seconds INTEGER,
      actual_duration_seconds INTEGER,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_events_guild_status ON events (guild_id, status);
    CREATE INDEX IF NOT EXISTS idx_events_started ON events (started_at);

    CREATE TABLE IF NOT EXISTS event_participants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL REFERENCES events (id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      clicked_button_at TEXT,
      first_message_at TEXT,
      last_message_at TEXT,
      message_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (event_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_event_participants_event ON event_participants (event_id);

    CREATE TABLE IF NOT EXISTS event_snapshots (
      event_id INTEGER PRIMARY KEY REFERENCES events (id) ON DELETE CASCADE,
      count_button_only INTEGER NOT NULL DEFAULT 0,
      count_message_only INTEGER NOT NULL DEFAULT 0,
      count_both INTEGER NOT NULL DEFAULT 0,
      total_messages INTEGER NOT NULL DEFAULT 0,
      unique_participants INTEGER NOT NULL DEFAULT 0,
      computed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS monthly_aggregates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
      events_finished INTEGER NOT NULL DEFAULT 0,
      total_participations INTEGER NOT NULL DEFAULT 0,
      total_messages INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (guild_id, year, month)
    );

    CREATE TABLE IF NOT EXISTS admin_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      payload TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ========== QUIZ ==========
    -- Dados do quiz ficam em quiz-data.json (ver modules/quiz/store.ts)

    CREATE TABLE IF NOT EXISTS points_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      delta INTEGER NOT NULL,
      source TEXT NOT NULL,
      reference TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_points_ledger_user ON points_ledger (user_id);

    -- ========== SEASON (reset de pontos a cada 6 meses) ==========
    CREATE TABLE IF NOT EXISTS season_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      active INTEGER NOT NULL DEFAULT 0,
      duration_months INTEGER NOT NULL DEFAULT 6
    );
    INSERT OR IGNORE INTO season_settings (id, active, duration_months) VALUES (1, 0, 6);

    CREATE TABLE IF NOT EXISTS point_seasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number INTEGER NOT NULL UNIQUE,
      started_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      reset_at TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
      reset_by TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_point_seasons_status ON point_seasons (status);

    CREATE TABLE IF NOT EXISTS point_season_scores (
      season_id INTEGER NOT NULL REFERENCES point_seasons (id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      pontos INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (season_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_point_season_scores_season ON point_season_scores (season_id, pontos DESC);

    -- ========== BINGO (fichas numeradas, 1 vencedor, semanal ou mensal) ==========
    CREATE TABLE IF NOT EXISTS bingos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      message_id TEXT,
      host_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT 'Bingo',
      description TEXT,
      entry_cost INTEGER NOT NULL,
      pot INTEGER NOT NULL DEFAULT 0,
      ticket_count INTEGER NOT NULL DEFAULT 0,
      prize INTEGER NOT NULL DEFAULT 0,
      winning_number INTEGER,
      draw_at TEXT,
      period TEXT NOT NULL DEFAULT 'monthly' CHECK (period IN ('weekly', 'monthly')),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'finished', 'cancelled')),
      winner_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_bingos_guild_status ON bingos (guild_id, status);
    CREATE INDEX IF NOT EXISTS idx_bingos_channel ON bingos (channel_id, status);

    CREATE TABLE IF NOT EXISTS bingo_participants (
      bingo_id INTEGER NOT NULL REFERENCES bingos (id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      username TEXT,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (bingo_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_bingo_participants_bingo ON bingo_participants (bingo_id);

    CREATE TABLE IF NOT EXISTS bingo_tickets (
      bingo_id INTEGER NOT NULL REFERENCES bingos (id) ON DELETE CASCADE,
      number INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT,
      bought_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (bingo_id, number)
    );
    CREATE INDEX IF NOT EXISTS idx_bingo_tickets_bingo ON bingo_tickets (bingo_id);
    CREATE INDEX IF NOT EXISTS idx_bingo_tickets_user ON bingo_tickets (bingo_id, user_id);
  `);
    migrateBingoSchema(database);
}

function migrateBingoSchema(database) {
    const cols = new Set(database.prepare('PRAGMA table_info(bingos)').all().map((c) => c.name));
    const add = [
        ['ticket_count', 'INTEGER NOT NULL DEFAULT 0'],
        ['prize', 'INTEGER NOT NULL DEFAULT 0'],
        ['winning_number', 'INTEGER'],
        ['draw_at', 'TEXT'],
        ['period', "TEXT NOT NULL DEFAULT 'monthly'"],
    ];
    for (const [name, definition] of add) {
        if (!cols.has(name)) {
            database.exec(`ALTER TABLE bingos ADD COLUMN ${name} ${definition}`);
        }
    }
    database.exec(`
    CREATE TABLE IF NOT EXISTS bingo_tickets (
      bingo_id INTEGER NOT NULL REFERENCES bingos (id) ON DELETE CASCADE,
      number INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT,
      bought_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (bingo_id, number)
    );
    CREATE INDEX IF NOT EXISTS idx_bingo_tickets_bingo ON bingo_tickets (bingo_id);
    CREATE INDEX IF NOT EXISTS idx_bingo_tickets_user ON bingo_tickets (bingo_id, user_id);
  `);
}
