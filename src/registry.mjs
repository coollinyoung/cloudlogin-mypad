// Only the Cloudflare D1 operator can bootstrap a school. The manager and
// each classroom generate unrelated secrets on-device; D1 holds digests.
const deviceID = /^pc-[a-f0-9]{24}$/;
const campusID = /^sch-[a-f0-9]{24}$/;
const keyHash = /^[\w-]{43}$/;
const codePattern = /^(IT|PC)[A-HJ-NP-Z2-9]{24}$/;
const validLabel = (s) =>
  typeof s === "string" &&
  s.length >= 1 &&
  s.length <= 40 &&
  !/[\p{C}<>]/u.test(s);
const now = () => Math.floor(Date.now() / 1000);
const first = (db, sql, ...args) =>
  db
    .prepare(sql)
    .bind(...args)
    .first();

export async function registeredDevice(db, id) {
  if (!deviceID.test(id)) return null;
  const device = await first(
    db,
    `SELECT d.id,c.school,d.label,d.auth_hash AS hash
 FROM pilot_devices d JOIN pilot_campuses c ON d.campus=c.id
 WHERE d.id=? AND d.disabled IS NULL AND d.auth_hash IS NOT NULL AND c.enabled=1`,
    id,
  );
  if (!device) return null;
  return {
    id: device.id,
    school: device.school,
    label: device.label,
    hash: device.hash,
    desktop: true,
    enabled: true,
  };
}

// 保留已登記學校及裝置的管理路徑。新安裝的本機免碼教室走獨立身分規則。
export async function registry({ req, db, form, json, digest, path }) {
  const reject = () => json({ error: "registration_denied" }, 403);
  const invalid = () => json({ error: "fields" }, 400);
  const f = await form(req);
  if (!f) return invalid();
  const t = now();
  if (path === "/v3/manager" || path === "/v3/activate") {
    const code = f.get("code"),
      hash = f.get("hash");
    const manager = path === "/v3/manager";
    if (
      !codePattern.test(code) ||
      !code.startsWith(manager ? "IT" : "PC") ||
      !keyHash.test(hash)
    )
      return invalid();
    const setup = await digest("enrol-v1:" + code);
    const previous = f.get("replacement") || "";
    if (previous && (!manager || !campusID.test(previous))) return invalid();
    // One writer wins even when two clients submit the invitation simultaneously.
    // If the reply was lost, only the winning key may retry until the original deadline.
    const result = manager
      ? await first(
          db,
          `UPDATE pilot_campuses SET manager_hash=?
      WHERE setup_hash=? AND expires>? AND enabled=1 AND (manager_hash IS NULL OR manager_hash=?) AND (?='' OR id=?)
      RETURNING id,school`,
          hash,
          setup,
          t,
          hash,
          previous,
          previous,
        )
      : await first(
          db,
          `UPDATE pilot_devices SET auth_hash=?,activated=COALESCE(activated,?)
      WHERE setup_hash=? AND expires>? AND disabled IS NULL AND (auth_hash IS NULL OR auth_hash=?)
      AND campus IN (SELECT id FROM pilot_campuses WHERE enabled=1)
      RETURNING id,label,campus`,
          hash,
          t,
          setup,
          t,
          hash,
        );
    if (!result) return reject();
    if (manager) return json(result);
    const h = await registeredDevice(db, result.id);
    return h && h.hash === hash
      ? json({ ...result, school: h.school })
      : reject();
  }
  const campus = req.headers.get("X-MyPad-Campus");
  const key = req.headers
    .get("Authorization")
    ?.match(/^Bearer ([\w-]{43})$/)?.[1];
  if (!campusID.test(campus) || !key) return reject();
  const hash = await digest(key);
  const admin = await first(
    db,
    "SELECT school FROM pilot_campuses WHERE id=? AND enabled=1 AND manager_hash=?",
    campus,
    hash,
  );
  if (!admin) return reject();
  const id = f.get("id");
  if (path === "/v3/list") {
    const page = Number(f.get("page") || 0);
    if (!Number.isSafeInteger(page) || page < 0 || page > 10000)
      return invalid();
    const { results } = await db
      .prepare(
        `SELECT id,label,created,expires,activated,disabled FROM pilot_devices
     WHERE campus=? ORDER BY created DESC, id LIMIT 26 OFFSET ?`,
      )
      .bind(campus, page * 25)
      .all();
    return json({
      school: admin.school,
      items: results.slice(0, 25),
      more: results.length > 25,
      page,
      now: t,
    });
  }
  if (!deviceID.test(id)) return invalid();
  if (path === "/v3/invite") {
    const label = f.get("label")?.trim(),
      setup = f.get("setup");
    if (!validLabel(label) || !keyHash.test(setup)) return invalid();
    const expires = t + 86400;
    const created = await first(
      db,
      `INSERT OR IGNORE INTO pilot_devices(id,campus,label,setup_hash,created,expires)
    SELECT ?,id,?,?,?,? FROM pilot_campuses WHERE id=? AND enabled=1 AND manager_hash=?
    RETURNING id,label,expires`,
      id,
      label,
      setup,
      t,
      expires,
      campus,
      hash,
    );
    return created ? json(created) : json({ error: "conflict" }, 409);
  }
  if (path === "/v3/disable") {
    const hit = await first(
      db,
      `UPDATE pilot_devices SET disabled=? WHERE campus=? AND id=? AND disabled IS NULL
     AND campus IN (SELECT id FROM pilot_campuses WHERE enabled=1 AND manager_hash=?) RETURNING id`,
      t,
      campus,
      id,
      hash,
    );
    return hit ? json(hit) : reject();
  }
  return invalid();
}
