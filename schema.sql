CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY NOT NULL,
  flow TEXT UNIQUE,
  poll TEXT UNIQUE,
  expires INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1))
);
CREATE INDEX IF NOT EXISTS attempts_expiry ON attempts(expires);
CREATE TABLE IF NOT EXISTS pilot (
 id TEXT PRIMARY KEY NOT NULL, host TEXT NOT NULL, registration TEXT NOT NULL,
 launch TEXT NOT NULL UNIQUE, claim TEXT NOT NULL, binding TEXT NOT NULL,
 purpose TEXT NOT NULL, pub TEXT NOT NULL, flow TEXT UNIQUE, receipt TEXT UNIQUE,
 expires INTEGER NOT NULL, stage TEXT NOT NULL DEFAULT 'new'
 CHECK(stage IN ('new','started','confirm','approved'))
);
CREATE INDEX IF NOT EXISTS pilot_expiry ON pilot(expires);
CREATE TABLE IF NOT EXISTS pilot_ca (
 host TEXT PRIMARY KEY NOT NULL,
 token TEXT NOT NULL UNIQUE,
 registration TEXT NOT NULL,
 der TEXT NOT NULL,
 expires INTEGER NOT NULL
);
