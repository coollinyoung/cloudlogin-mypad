// Only the local launcher has a write interface. Browser roles come from
// the authenticated MyPad subject, never from a name, email or RPC argument.
import { randomBytes } from "node:crypto";
const firstKey = "workshopFirstTeacher";
const roleKey = (sub) => "schoolRole:" + sub;
const timeKey = "schoolStudentFrom";
const marker = Symbol.for("mypad.loginRole");
const limited = Symbol.for("mypad.studentSession");
const labels = { teacher: "授課教師", assistant: "協同教師", student: "學生" };
const provider = (identity) =>
  identity.authProvider === "ntpc" ? "新北市教育帳號" : "Google";

export function completeLogin(store, identity, now = Date.now()) {
  // 在建立工作階段的交易裡一併移交預設看板。首次認領須核對暫存擁有者與看板所有者，成功後才清除待認領標記。
  const from = store.setting(timeKey);
  const studentOnly = from !== null && now >= from;
  // Called after successful verification, in the same transaction as the session write.
  const pending = store.setting(firstKey);
  if (pending) {
    const row = store.board("");
    if (
      studentOnly ||
      !/^pilot:[a-f0-9]{64}$/.test(pending) ||
      store.setting("owner")?.sub !== pending ||
      row?.data.ownerSub !== pending ||
      !["ntpc", "google"].includes(identity.authProvider) ||
      !identity.sub
    )
      throw Error("無法核對首次登入，請回到主機確認教室設定。");
    row.data.ownerSub = identity.sub;
    row.data.ownerEmail = identity.emailVerified ? identity.email || "" : "";
    row.data.version++;
    store.saveBoard(row);
    store.setSetting("owner", identity);
    store.setSetting(roleKey(identity.sub), {
      sub: identity.sub,
      role: "teacher",
    });
    store.setSetting(firstKey, null);
  }
  // Do not create an additional permanent directory of unassigned students.
  const assigned = store.setting(roleKey(identity.sub));
  if (assigned)
    store.setSetting(roleKey(identity.sub), {
      ...assigned,
      name: identity.name || "",
      email: identity.email || "",
      provider: provider(identity),
      lastLogin: now,
    });
  return { identity, signedInAt: now, studentOnly };
}

// Symbols survive object spreads (including the display name layer), but
// never become permanent attributes in exported membership or linked profiles.
export function sessionRole(store, session) {
  // studentOnly 在登入當時決定。教師事後解除限制不會自動提升既有學生工作階段的權限。
  const identity = session.identity;
  const role = session.studentOnly
    ? "student"
    : store.setting(roleKey(identity.sub))?.role;
  return { ...identity, [marker]: role, [limited]: !!session.studentOnly };
}

export function roleLabel(boards, identity) {
  const role =
    identity[marker] ||
    (boards.canCreate(identity)
      ? "teacher"
      : boards.store
            .boards()
            .some(({ data }) =>
              data.coTeachers?.some((t) => t.sub === identity.sub),
            )
        ? "assistant"
        : "student");
  return labels[role] + (identity[limited] ? "（本次登入限定）" : "");
}

function knownAccounts(store) {
  // 帳號用 sub 區分。名單中的姓名與登入方式供核對，不可以名稱相同為由合併兩筆身分。
  const accounts = new Map();
  for (const { value } of store.db
    .prepare("SELECT value FROM settings WHERE key GLOB 'schoolRole:*'")
    .all()) {
    const account = JSON.parse(value);
    accounts.set(account.sub, { ...account, active: 0, limited: 0 });
  }
  // Include still valid sessions created before the upgrade.
  for (const { value } of store.db
    .prepare("SELECT value FROM records WHERE kind='session' AND expires>?")
    .all(Date.now())) {
    const { identity, studentOnly, signedInAt } = JSON.parse(value);
    const { sub, name, email } = identity;
    if (!accounts.has(sub))
      accounts.set(sub, {
        sub,
        name,
        email,
        provider: provider(identity),
        active: 0,
        limited: 0,
      });
    const account = accounts.get(sub);
    if (signedInAt > (account.lastLogin || 0))
      Object.assign(account, {
        lastLogin: signedInAt,
        name,
        email,
        provider: provider(identity),
      });
    account.active++;
    if (studentOnly) account.limited++;
  }
  return accounts;
}

const shared = (row, sub) =>
  row.data.coTeachers?.some((t) => t.sub === sub) || false;
const ready = (r) => r.meta.status === "ready";

// 舊主機在首位教師機制推出前，以暫存帳號建立教室。僅供 Windows 主程序
// 核對這次登入的授課教師，不把首次認領重新開放，也不更改任何看板擁有者。
export function legacyBackupTeachers(store, sessionId) {
  const owner = store.setting("owner");
  if (store.setting(firstKey) || !/^pilot:[a-f0-9]{64}$/.test(owner?.sub))
    return null;
  const teachers = new Map();
  const legacy = store.setting("pilotTeachers", []);
  const sessions = sessionId
    ? store.db.prepare("SELECT id,value FROM records WHERE kind='session' AND id=? AND expires>?")
        .all(sessionId, Date.now())
    : store.db.prepare("SELECT id,value FROM records WHERE kind='session' AND expires>?")
        .all(Date.now());
  for (const { id, value } of sessions) {
    const session = JSON.parse(value);
    const { identity, studentOnly, signedInAt } = session;
    const sub = identity?.sub;
    if (!sub || studentOnly || !["ntpc", "google"].includes(identity.authProvider))
      continue;
    const role = store.setting(roleKey(sub))?.role;
    if (role ? role !== "teacher" : !legacy.includes(sub)) continue;
    const prior = teachers.get(sub);
    if (!prior || signedInAt > prior.signedInAt)
      teachers.set(sub, { id, identity, signedInAt });
  }
  return teachers;
}

export function loginManager(store, boards) {
  const pending = () => !!store.setting(firstKey);
  function initialize() {
    // Never infer eligibility from an old synthetic owner, a logout or an empty roster.
    if (store.setting("owner")) return;
    if (
      store.db.prepare("SELECT 1 FROM boards LIMIT 1").get() ||
      store.setting(timeKey) !== null ||
      store.db
        .prepare(
          "SELECT 1 FROM settings WHERE key GLOB 'schoolRole:*' OR key=? LIMIT 1",
        )
        .get(firstKey)
    )
      throw Error("教室已有資料，請先核對原主機備份。");
    boards.initialize(
      {
        sub: "pilot:" + randomBytes(32).toString("hex"),
        name: "共學教室",
        email: "",
        emailVerified: false,
      },
      true,
    );
  }
  function status() {
    const entries = store.boards();
    const rows = entries.filter(ready);
    const accounts = [...knownAccounts(store).values()].map((a) => {
      const assigned = rows.filter((r) => shared(r, a.sub)).map((r) => r.id);
      const owned = rows
        .filter((r) => r.data.ownerSub === a.sub)
        .map((r) => r.id);
      const joined = rows
        .filter((r) => r.data.members?.some((m) => m.sub === a.sub && m.status === "active"))
        .map((r) => r.id);
      const auto = boards.canCreate(a, entries)
        ? "teacher"
        : assigned.length
          ? "assistant"
          : "student";
      return {
        ...a,
        owned,
        joined,
        assigned,
        role: a.role || auto,
        automatic: !a.role,
      };
    });
    accounts.sort((a, b) => (b.lastLogin || 0) - (a.lastLogin || 0));
    return {
      firstTeacher: pending(),
      from: store.setting(timeKey),
      accounts,
      boards: rows.map((r) => ({ id: r.id, title: r.data.title })),
    };
  }
  function schedule(mode, at) {
    // 這個時間只影響往後建立的工作階段。永久角色設定由 assign 另外保存。
    if (pending() && mode !== "off")
      throw Error("請先在教師電腦登入授課教師帳號。");
    const now = Date.now();
    if (!["now", "schedule", "off"].includes(mode))
      throw Error("請選擇生效方式。");
    if (
      mode === "schedule" &&
      (!Number.isSafeInteger(at) || at <= now || at > 8640000000000000)
    )
      throw Error("請選擇未來的時間，或按「從現在起」。");
    store.setSetting(
      timeKey,
      mode === "off" ? null : mode === "now" ? now : at,
    );
    return status();
  }
  // 同時處理主機角色和可協同管理的看板。調整時要分清原本持有的看板與被指派的協作範圍。
  function assign({ sub, role, boardIds } = {}) {
    if (
      typeof sub !== "string" ||
      !Object.hasOwn(labels, role) ||
      typeof role !== "string" ||
      !Array.isArray(boardIds) ||
      boardIds.some((id) => typeof id !== "string") ||
      (role === "student" && boardIds.length) ||
      (role === "assistant" && !boardIds.length)
    )
      throw Error("請選擇登入帳號、身分與可協同管理的看板。");
    store.transaction(() => {
      const account = knownAccounts(store).get(sub);
      if (!account) throw Error("找不到此登入帳號，請重新整理。");
      const rows = store
        .boards()
        .filter((r) => ready(r) || r.meta.status === "deleted");
      if (
        boardIds.some(
          (id) =>
            !rows.some(
              (r) => ready(r) && r.id === id && r.data.ownerSub !== sub,
            ),
        )
      )
        throw Error("看板已變更，請重新整理後再選擇。");
      for (const row of rows) {
        const b = row.data;
        const add = boardIds.includes(row.id);
        const changed = add !== shared(row, sub);
        if (changed) {
          b.coTeachers = (b.coTeachers || []).filter((t) => t.sub !== sub);
          if (add) {
            if (b.coTeachers.length >= 20)
              throw Error("此看板的協同教師已達 20 位，請先調整名單。");
            b.coTeachers.push({
              sub,
              name: account.name,
              email: account.email || "",
              addedAt: new Date().toISOString(),
              addedBy: "desktop",
            });
          }
          b.teacherRevision = (b.teacherRevision || 1) + 1;
        }
        if (
          changed ||
          (ready(row) &&
            (add ||
              b.ownerSub === sub ||
              b.members?.some((m) => m.sub === sub)))
        ) {
          b.version++;
          for (const cloud of b.wordClouds || []) cloud.revision++;
          store.saveBoard(row);
        }
      }
      const { active, limited, ...saved } = account;
      store.setSetting(roleKey(sub), { ...saved, role });
      if (role !== "teacher")
        store.db
          .prepare(
            "DELETE FROM records WHERE kind='ai-grant' AND json_extract(value,'$.sub')=?",
          )
          .run(sub);
    });
    return status();
  }
  const canConnect = ({ localAddress, remoteAddress }) =>
    !!(localAddress && remoteAddress === localAddress) || !pending();
  return { status, schedule, assign, initialize, pending, canConnect };
}
