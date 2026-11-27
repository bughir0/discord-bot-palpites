"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initTicketSchema = initTicketSchema;
/** Tabelas do sistema de atendimento (tickets, tipos, notas, blacklist) */
function initTicketSchema(database) {
    database.exec(`
    CREATE TABLE IF NOT EXISTS ticket_settings (
      guild_id TEXT PRIMARY KEY,
      panel_channel_id TEXT,
      panel_message_id TEXT,
      open_category_id TEXT,
      closed_category_id TEXT,
      log_channel_id TEXT,
      transcript_channel_id TEXT,
      staff_role_ids TEXT NOT NULL DEFAULT '',
      panel_title TEXT NOT NULL DEFAULT '🎫 Central de Atendimento',
      panel_description TEXT,
      panel_color TEXT NOT NULL DEFAULT '#5B4B8A',
      panel_image TEXT,
      panel_footer TEXT,
      welcome_message TEXT,
      ticket_limit INTEGER NOT NULL DEFAULT 1,
      claim_enabled INTEGER NOT NULL DEFAULT 1,
      close_confirm INTEGER NOT NULL DEFAULT 1,
      dm_transcript INTEGER NOT NULL DEFAULT 1,
      auto_close_hours INTEGER NOT NULL DEFAULT 0,
      auto_close_warn_hours INTEGER NOT NULL DEFAULT 6,
      name_format TEXT NOT NULL DEFAULT 'ticket-{numero}',
      next_number INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ticket_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      label TEXT NOT NULL,
      emoji TEXT,
      description TEXT,
      category_id TEXT,
      staff_role_ids TEXT NOT NULL DEFAULT '',
      questions TEXT NOT NULL DEFAULT '[]',
      color TEXT,
      priority TEXT NOT NULL DEFAULT 'media',
      position INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_ticket_types_guild ON ticket_types (guild_id, enabled, position);

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      number INTEGER NOT NULL,
      channel_id TEXT,
      message_id TEXT,
      type_id INTEGER REFERENCES ticket_types (id) ON DELETE SET NULL,
      type_label TEXT,
      user_id TEXT NOT NULL,
      username TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'deleted')),
      priority TEXT NOT NULL DEFAULT 'media',
      locked INTEGER NOT NULL DEFAULT 0,
      claimed_by TEXT,
      claimed_at TEXT,
      answers TEXT NOT NULL DEFAULT '[]',
      close_reason TEXT,
      closed_by TEXT,
      closed_at TEXT,
      transcript_file TEXT,
      transcript_url TEXT,
      message_count INTEGER NOT NULL DEFAULT 0,
      last_message_at TEXT,
      warned_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_tickets_guild_status ON tickets (guild_id, status);
    CREATE INDEX IF NOT EXISTS idx_tickets_user ON tickets (guild_id, user_id, status);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_tickets_channel ON tickets (channel_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_tickets_number ON tickets (guild_id, number);

    CREATE TABLE IF NOT EXISTS ticket_participants (
      ticket_id INTEGER NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      added_by TEXT,
      added_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (ticket_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS ticket_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
      author_id TEXT NOT NULL,
      author_tag TEXT,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_ticket_notes_ticket ON ticket_notes (ticket_id);

    CREATE TABLE IF NOT EXISTS ticket_blacklist (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reason TEXT,
      added_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (guild_id, user_id)
    );
  `);
    ensureColumns(database, 'ticket_settings', [
        ['auto_close_warn_hours', 'INTEGER NOT NULL DEFAULT 6'],
        ['dm_transcript', 'INTEGER NOT NULL DEFAULT 1'],
        ['panel_footer', 'TEXT'],
    ]);
    ensureColumns(database, 'tickets', [
        ['transcript_url', 'TEXT'],
        ['warned_at', 'TEXT'],
        ['locked', 'INTEGER NOT NULL DEFAULT 0'],
    ]);
}
/** Adiciona colunas que faltam em bases criadas por versões anteriores. */
function ensureColumns(database, table, columns) {
    const existing = new Set(database.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const [name, definition] of columns) {
        if (!existing.has(name)) {
            database.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
        }
    }
}
