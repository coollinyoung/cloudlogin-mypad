// 只修改 prepare-board 解出的固定上游副本，保留原來的 OAuth、Picker、ZIP 與 SHA-256 驗證。
export function patchDrive(edit) {
  edit("server/server.mjs", [
    [
      "drive.startBackup(args[0], args[1])",
      "drive.startBackup(args[0], args[1], args[2], localDrive)",
    ],
  ]);
  edit("server/desktop-drive.mjs", [
    [
      "constructor(drive, open) {",
      `#resolveTeacher;
  constructor(drive, open, resolveTeacher) {
    this.#resolveTeacher = resolveTeacher;`,
    ],
    [
      'const owner = this.#drive.store.setting("owner");',
      "const owner = this.#resolveTeacher();",
    ],
    [
      'const owner = drive.store.setting("owner");',
      "const owner = this.#resolveTeacher();",
    ],
    [
      "this.#drive.startBackup(this, randomId())",
      "this.#drive.startBackup(this, randomId(), email)",
    ],
    [
      '!drive.auth.links.providers(owner).includes("ntpc")',
      'drive.store.setting("workshopFirstTeacher") || !["google","ntpc"].includes(owner.authProvider) || !drive.boards.canCreate(owner)',
    ],
    [
      "請先在教學空間完成新北教師登入或舊帳號轉換。",
      "請先在教師主機完成授課教師登入。",
    ],
    ["請先完成新北教師登入。", "請先完成授課教師登入。"],
    [
      "message: backup.message,",
      "message: backup.message, localName: backup.localName,",
    ],
    [
      "  async openFolder(email) {",
      `  disconnect(email) {
    this.#check(email);
    return this.#drive.disconnect(this);
  }
  async openFolder(email) {`,
    ],
  ]);
  edit("server/teacher-drive.mjs", [
    // localDrive 來自伺服器的 TCP 來源。把來源保留到非同步 ZIP 工作結束，
    // 同時維持原瀏覽器的工作階段雜湊，讓選取檔案和還原都能核對同一筆登入。
    [
      "const sessionKey = (token) =>",
      `class LocalBackupSession {
  constructor(token) { this.token = token; }
}
const localSession = (token, local) =>
  local === true && typeof token === "string" ? new LocalBackupSession(token) : token;
const browserToken = (token) => token instanceof LocalBackupSession ? token.token : token;
const sessionKey = (token) =>`,
    ],
    ["token.sessionKey : hash(token);", "token.sessionKey : hash(browserToken(token));"],
    ["this.auth.session(token).identity", "this.auth.session(browserToken(token)).identity"],
    [
      "  teacher(token, boardId = null, ownerOnly = false) {",
      `  // 首頁、面板與實際操作共用判斷。一般教室沿用原擁有者規則。
  canManageBackup(token, identity) {
    if (!this.boards.canCreate(identity)) return false;
    if (token instanceof DesktopDrive || this.store.setting("owner")?.sub === identity.sub)
      return true;
    return token instanceof LocalBackupSession &&
      this.isConfirmedBackupSession?.(sessionKey(token), identity.sub) === true;
  }
  teacher(token, boardId = null, ownerOnly = false) {`,
    ],
    [
      'if (this.store.setting("owner")?.sub !== identity.sub)',
      "if (!this.canManageBackup(token, identity))",
    ],
    [
      'const backup = this.store.record("teacher-drive-backup", key(who.sub));',
      `const canManage = this.canManageBackup(localSession(token, local), who);
    const backup = this.store.record("teacher-drive-backup", key(who.sub));`,
    ],
    [
      'canBackup: this.store.setting("owner")?.sub === who.sub,',
      `canBackup: canManage,
      needsHostConfirmation: !canManage && !this.store.setting("workshopFirstTeacher") &&
        /^pilot:[a-f0-9]{64}$/.test(this.store.setting("owner")?.sub),`,
    ],
    [
      'this.restoreBackup &&\n        this.store.setting("owner")?.sub === who.sub',
      "this.restoreBackup && canManage",
    ],
    [
      'if (pick === "backup") this.restoreOwner(token, local);',
      `if (pick === "backup") {
      token = localSession(token, local);
      this.restoreOwner(token, local);
    }`,
    ],
    [
      "const who = this.restoreOwner(token, local);",
      "token = localSession(token, local);\n    const who = this.restoreOwner(token, local);",
    ],
    [
      "async startBackup(token, operationId) {",
      `async startBackup(token, operationId, expectedEmail, local = false) {
    token = localSession(token, local);`,
    ],
    ["新北 session 是 MyPad 的唯一登入來源", "Google 或新北登入由 MyPad 驗證"],
    [
      "import { DesktopDrive }",
      'import { keepLocal } from "../../../../pilot/local-backup.mjs";\nimport { DesktopDrive }',
    ],
    [
      "    this.starting.add(who.sub);\n    let grant;\n    try {\n      grant = await this.access(who.sub);",
      `    this.starting.add(who.sub);
    let grant;
    try {
      // 先核對本機授權。等完成 ZIP 才更新網路權杖，斷線時仍保留本機副本。
      grant = this.grant(who.sub);
      if (!grant) fail("DRIVE_RECONNECT", "請先連接 Google Drive。");
      if (grant.profile.email !== expectedEmail) fail("DRIVE_CHANGED", "備份帳號已變更，請確認後重試。");`,
    ],
    [
      'report(e.code ? e.message : "備份未完成；原本機資料保留，請稍後重試。");',
      `report(job.localName
          ? "已保留本機 " + job.localName + "。Google Drive 未確認完成，請檢查網路或重新授權後再試。"
          : "未完成本機 ZIP 備份，請確認可用空間與登入身分。");`,
    ],
    [
      `      grant = await this.access(who.sub);
      this.assertCurrent(token, who.sub, connectionId, null, true);
      const folder = await this.exportFolder(token, who, grant);
      const filename = await this.nextBackupName(
        token,
        who,
        grant,
        folder,
        job.startedAt,
      );
      job.filename = filename;`,
      `      const prefix = backupDatePrefix(new Date(job.startedAt));
      let folder, minimum = 1;
      try {
        grant = await this.access(who.sub);
        this.assertCurrent(token, who.sub, connectionId, null, true);
        folder = await this.exportFolder(token, who, grant);
        const remote = await this.nextBackupName(token, who, grant, folder, job.startedAt);
        minimum = Number(remote.slice(prefix.length + 1, -4));
      } finally {
        // 同時考慮兩端現有的最大序號。即使 Drive 斷線，已驗證的 ZIP 也不隨暫存檔消失。
        this.assertCurrent(token, who.sub, connectionId, null, true);
        job.localName = await keepLocal(this.store.directory, file, prefix, expected, minimum);
        report("已保存本機 " + job.localName + "，正在確認雲端備份…");
      }
      this.assertCurrent(token, who.sub, connectionId, null, true);
      const filename = job.filename = job.localName;`,
    ],
    [
      '"ZIP 已保存到 Google Drive／"',
      '"ZIP 已保存到本機備份資料夾及 Google Drive／"',
    ],
  ]);
  const hint =
    "請在教師主機授權要存放教材的 Google 帳號。匯出時會將同一份 ZIP 存到本機及 Google Drive 的 MyPad 資料夾。";
  const old =
    "先在親師生平台登入並開通 Google 服務，再按一次授權。老師不需 Google Cloud 設定；之後沿用有效授權，匯出自動存入您的 Drive／MyPad。";
  // Google Drive 是備份目的地，與登入來源分開標示。
  edit("web/teacher-home-client.js", [
    ["    visibility(true);", `    // 等伺服器確認這次登入身分，期間不顯示上次的教師工具。
    $('homeTeacherDrive').hidden = $('homeDriveBackups').hidden = $('homeDriveSetup').hidden = true;
    $('homeDriveAccount').textContent = '';
    visibility(true);`],
    [
      "' · 新北帳號登入'",
      "(identity.authProvider === 'google' ? ' · Google 帳號登入' : ' · 新北帳號登入')",
    ],
    [
      "profile?.email || '新北教育帳號登入'",
      "profile?.email || (identity?.authProvider === 'google' ? 'Google 帳號登入' : '新北教育帳號登入')",
    ],
  ]);
  edit("web/client.js", [
    [
      '" · 新北帳號登入"',
      '(identity.authProvider === "google" ? " · Google 帳號登入" : " · 新北帳號登入")',
    ],
    [
      'profile.email || "新北教育帳號登入"',
      'profile.email || (identity.authProvider === "google" ? "Google 帳號登入" : "新北教育帳號登入")',
    ],
  ]);
  edit("web/account-identity-client.js", [
    [
      "(profile?.email ? ' · 新北：' + profile.email : ' · 新北帳號登入')",
      "(' · 登入帳號 ' + (profile?.email || (identity?.authProvider === 'google' ? 'Google' : '新北')))",
    ],
  ]);
  edit("web/Index.html", [
    [old, hint],
    [
      "教師選用功能 · 新北帳號登入保持不變",
      "教師選用功能 · 連接 Drive 不會切換 MyPad 帳號",
    ],
    ["匯出備份 ZIP 到 Google Drive", "備份 ZIP 到本機與 Google Drive"],
  ]);
  edit("web/teacher-drive-client.js", [
    [
      "  function renderHomeSetup(r) {",
      `  function backupHint(r) {
    if (r.needsHostConfirmation) return r.local
      ? "舊教室請到啟動程式「資料與版本」確認本次登入的授課教師，再回到這個視窗。"
      : "請在教師主機上以啟動程式確認的授課教師登入，才能備份或還原整間教室。";
    return "僅教學空間擁有者可匯入或匯出全部看板。";
  }
  function renderHomeSetup(r) {`,
    ],
    ['? "僅教學空間擁有者可匯入或匯出全部看板。"', "? backupHint(r)"],
    [
      '? "完整備份包含全部看板，僅限本機教學空間擁有者操作。單一課程請使用「教師課程 ZIP」。"',
      '? backupHint(r) + " 單一課程請使用「教師課程 ZIP」。"',
    ],
    [
      ': "請在安裝 MyPad 的教師電腦還原";',
      ': $("homeDriveHint").textContent;\n    $("homeDriveExport").title = r.canBackup ? "" : backupHint(r);',
    ],
    [
      "if (!r.connected || before?.account?.email !== r.account?.email)",
      "if (!r.connected || !r.canRestore || before?.account?.email !== r.account?.email)",
    ],
    [
      '$("teacherDriveBackup").disabled = false;',
      "await refresh();",
    ],
    [
      'api("backupTeacherDrive", token, id())',
      'api("backupTeacherDrive", token, id(), snapshot.account.email)',
    ],
    [
      "先登入親師生平台並開通 Google 服務，再按一次連接及允許。老師不需 Google Cloud 設定。",
      hint,
    ],
    [
      "let homeGeneration = 0;",
      `let homeGeneration = 0;
  // 使用者可能剛從 Windows 主程式授權或解除連接，回到首頁時重新核對授權。
  window.addEventListener("focus", () => {
    if (!dialog.open && !$("teacherHome").hidden && !$("homeTeacherDrive").hidden)
      void syncHome(true);
  });`,
    ],
    [old, hint],
    ['      homeGeneration++;', `      homeGeneration++;
      $("homeTeacherDrive").hidden = true;
      $("homeDriveAccount").textContent = "";`],
    [
      "全部看板、貼文與附件會備份到雲端硬碟的 MyPad 資料夾。",
      "全部看板、貼文與附件會同時備份到本機及 Google Drive／MyPad。",
    ],
    [
      '? "此安裝包尚未啟用教師 Drive，請資訊組或維護者提供更新。老師不必建立 Google Cloud 專案。"',
      '? "缺少 Drive 授權設定，請使用完整的 MyPad 安裝程式。"',
    ],
    [
      '$("teacherDriveBackup").disabled = true;',
      `if (!snapshot?.account || !confirm("將全部看板、貼文與附件備份到教師電腦及 " + snapshot.account.email + " 的 Google Drive／MyPad？")) return;
    $("teacherDriveBackup").disabled = true;`,
    ],
  ]);
}
