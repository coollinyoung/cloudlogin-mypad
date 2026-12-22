CREATE TABLE IF NOT EXISTS lan_sites (
  host TEXT PRIMARY KEY NOT NULL,
  label TEXT UNIQUE NOT NULL,
  created INTEGER NOT NULL,
  window_start INTEGER NOT NULL DEFAULT 0,
  operations INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS lan_sites_created ON lan_sites(created);
