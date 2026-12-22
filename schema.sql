CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY NOT NULL,
  flow TEXT UNIQUE,
  poll TEXT UNIQUE,
  expires INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1))
);
CREATE INDEX IF NOT EXISTS attempts_expiry ON attempts(expires);
-- 單次主機登入流程由 new 進到 started、confirm、approved。以條件更新限制每次轉換，避免同一請求被領取兩次。
CREATE TABLE IF NOT EXISTS pilot (
 id TEXT PRIMARY KEY NOT NULL, host TEXT NOT NULL, registration TEXT NOT NULL,
 launch TEXT NOT NULL UNIQUE, claim TEXT NOT NULL, binding TEXT NOT NULL,
 purpose TEXT NOT NULL, pub TEXT NOT NULL, flow TEXT UNIQUE, receipt TEXT UNIQUE,
 expires INTEGER NOT NULL, stage TEXT NOT NULL DEFAULT 'new'
 CHECK(stage IN ('new','started','confirm','approved'))
);
CREATE INDEX IF NOT EXISTS pilot_expiry ON pilot(expires);
-- 僅保存供下載的公開憑證和有效期限。下載入口、登入工作階段及主機私鑰分開管理。
CREATE TABLE IF NOT EXISTS pilot_ca (
 host TEXT PRIMARY KEY NOT NULL,
 token TEXT NOT NULL UNIQUE,
 registration TEXT NOT NULL,
 der TEXT NOT NULL,
 expires INTEGER NOT NULL
);
-- 保留既有學校與裝置的登記關係。一般本機免碼教室啟動不依賴這兩張表的新增紀錄。
CREATE TABLE IF NOT EXISTS pilot_campuses (
 id TEXT PRIMARY KEY NOT NULL, school TEXT NOT NULL,
 setup_hash TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL,
 manager_hash TEXT UNIQUE, enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS pilot_devices (
 id TEXT PRIMARY KEY NOT NULL,
 campus TEXT NOT NULL REFERENCES pilot_campuses(id),
 label TEXT NOT NULL, setup_hash TEXT UNIQUE NOT NULL,
 created INTEGER NOT NULL, expires INTEGER NOT NULL,
 auth_hash TEXT UNIQUE, activated INTEGER, disabled INTEGER
);
CREATE INDEX IF NOT EXISTS pilot_device_campus ON pilot_devices(campus,created);

CREATE TABLE IF NOT EXISTS lan_sites (
  host TEXT PRIMARY KEY NOT NULL,
  label TEXT UNIQUE NOT NULL,
  created INTEGER NOT NULL,
  window_start INTEGER NOT NULL DEFAULT 0,
  operations INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS lan_sites_created ON lan_sites(created);
