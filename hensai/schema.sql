CREATE TABLE IF NOT EXISTS ledgers (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  total INTEGER NOT NULL,
  monthly INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  ledger_id TEXT NOT NULL,
  amount INTEGER NOT NULL,
  paid_on TEXT NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS payments_ledger ON payments (ledger_id);
