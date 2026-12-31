import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, mkdtempSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import { DesktopDrive } from "../.local/board/src/server/desktop-drive.mjs";
import { loadDriveClient } from "../.local/board/src/server/drive-client.mjs";
import {
  activateBackup,
  discardStage,
  preserveLocalConfiguration,
} from "../.local/board/src/server/backup-archive.mjs";
import { backupDatePrefix } from "../.local/board/src/server/drive-backups.mjs";
import { backupFolder, keepLocal } from "../pilot/local-backup.mjs";
import { legacyBackupTeachers } from "../pilot/roles.mjs";

export function driveSettings(resources, crypto) {
  // 教師權杖只用 Windows 目前使用者的加密服務，與共用登入服務、網頁分開。
  return {
    vault: {
      encrypt(value) {
        if (!crypto.isEncryptionAvailable())
          throw Error("Windows 無法保護授權。");
        return crypto.encryptString(value).toString("base64");
      },
      decrypt: (value) => crypto.decryptString(Buffer.from(value, "base64")),
    },
    driveOptions: loadDriveClient(resources),
  };
}

// 本機備份與雙份備份共用快照、校驗及臺灣日期編號，無須連接 Google。
async function exportLocal(drive, check, label) {
  const prefix = backupDatePrefix(new Date(), label);
  const directory = drive.store.directory;
  const parent = path.dirname(directory);
  const stage = mkdtempSync(path.join(parent, ".mypad-local-"));
  try {
    const source = path.join(stage, "backup.zip");
    await drive.exporter(directory, source, () => {});
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(source)) hash.update(chunk);
    check();
    const name = await keepLocal(directory, source, prefix, hash.digest("hex"));
    return { name };
  } finally {
    discardStage(stage, parent);
  }
}

export function desktopActions(app, shell, pickZip) {
  const { drive, store } = app;
  const open = (url) => shell.openExternal(url);
  const regular = new DesktopDrive(drive, open, () => store.setting("owner"));
  let manager = regular;

  // 僅舊版暫存擁有者使用此入口。每次核對原登入工作階段，登出、降權或
  // 停止看板後失效。即使 Google 回呼晚到，也不能切換成另一位教師。
  function selectTeacher(sub) {
    const selected = legacyBackupTeachers(store)?.get(sub);
    if (!selected || manager !== regular)
      throw Error("授課教師登入狀態已變更，請重新選擇。");
    const sessionId = selected.id;
    const resolve = () => legacyBackupTeachers(store, sessionId)?.get(sub)?.identity;
    const approved = new DesktopDrive(drive, open, resolve);
    manager = approved;
    // 僅接受主機選定的那一次登入。每次操作再查有效工作階段與角色，
    // 取消、改選及登出後，即使舊網頁仍開著也不能沿用前一次確認。
    drive.isConfirmedBackupSession = (id, subject) =>
      manager === approved && id === sessionId && subject === sub && !!resolve();
  }

  function status() {
    const state = manager.status();
    if (!state.setup) return state;
    if (manager !== regular) {
      manager.cancel();
      manager = regular;
    }
    const teachers = legacyBackupTeachers(store);
    if (!teachers) return state;
    return {
      setup: "legacy",
      available: drive.enabled(),
      teachers: [...teachers.values()].map(({ identity: t }) => ({
        sub: t.sub,
        name: t.name,
        email: t.email,
        provider: t.authProvider === "ntpc" ? "新北市教育帳號" : "Google",
      })),
    };
  }

  async function localZip(importing, label) {
    const session = manager;
    const { sub } = session.ownerFor(drive);
    const check = () => {
      if (drive.closed || manager !== session || session.ownerFor(drive).sub !== sub)
        throw Error("授課教師或教室已切換，請重新確認。");
    };
    function ensureIdle() {
      check();
      const state = session.status();
      if (state.busy || drive.restore?.status === "running" ||
          ["waiting", "processing"].includes(state.pending?.status))
        throw Error("正在處理授權或備份，請稍後重試。");
    }
    ensureIdle();
    if (!importing) {
      // 既有的備份工作表也會讓關閉服務時等候寫入完成。
      const job = exportLocal(drive, check, label);
      drive.jobs.set(sub, job);
      try {
        return await job;
      } finally {
        drive.jobs.delete(sub);
      }
    }
    // 僅接受主程序選檔視窗的結果。還原沿用 Drive 的擁有者驗證、隔離檢查和最終確認。
    const source = await pickZip(backupFolder(store.directory));
    if (!source) return { cancelled: true };
    ensureIdle();
    if (!path.isAbsolute(source) || path.extname(source).toLowerCase() !== ".zip")
      throw Error("請選擇完整備份 ZIP。");
    const previous = drive.restore;
    drive.restore = { sub, status: "running", message: "正在檢查本機 ZIP…" };
    try {
      const restored = await drive.restoreBackup({
        source, check, report: () => {}, discard: () => {},
      });
      return { cancelled: !restored };
    } finally {
      drive.restore = previous;
    }
  }

  return async (cmd, email, arg, checksum) => {
    switch (cmd) {
      case "driveExportZip":
      case "driveImportZip":
        return localZip(cmd === "driveImportZip", arg);
      case "driveStatus":
        return status();
      case "driveAuthorize": {
        if (arg !== undefined) {
          selectTeacher(arg);
          // 教師已從「我的看板」連接時，沿用同一帳號的授權。
          if (manager.status().email) return;
        }
        return manager.authorize(email);
      }
      case "driveCancel":
        manager.cancel();
        manager = regular;
        return;
      case "driveDisconnect":
        await manager.disconnect(email);
        manager = regular;
        return;
      case "driveBackup":
        return manager.backup(email, arg);
      case "driveFolder":
        return manager.openFolder(email);
      case "driveLocal": {
        manager.ownerFor(app.drive);
        const location = backupFolder(app.store.directory);
        mkdirSync(location, { recursive: true });
        if (await shell.openPath(location))
          throw Error("無法開啟本機備份資料夾。");
        return;
      }
      case "driveList":
        return manager.list(email, arg);
      case "drivePick":
        return manager.authorize(email, true);
      case "driveRestore":
        return manager.restore(email, arg, checksum);
      default:
        throw Error("未知的備份操作。");
    }
  };
}

function prepare(source, parent, report) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../.local/board/src/desktop/backup-worker.mjs", import.meta.url),
      { workerData: { action: "prepare", source, parent } },
    );
    let result;
    worker.on("message", (msg) => {
      if (msg.progress) report(msg.progress);
      if (msg.result) result = msg.result;
    });
    worker.on("error", reject);
    worker.on("exit", (code) =>
      code || !result ? reject(Error("備份檔檢查失敗。")) : resolve(result),
    );
  });
}

export async function restoreClassroom(app, input, confirm, shutdown) {
  const directory = app.store.directory,
    parent = path.dirname(directory);
  let prepared,
    drained = false;
  try {
    prepared = await prepare(input.source, parent, input.report);
    input.discard();
    input.check();
    // Google 登入識別碼與主機綁定，切勿以顯示名稱或同名 Email 授權整機覆寫。
    const db = new DatabaseSync(path.join(prepared.stage, "mypad.sqlite"), {
      readOnly: true,
    });
    try {
      db.exec("PRAGMA trusted_schema=OFF");
      const owner = JSON.parse(
        db.prepare("SELECT value FROM settings WHERE key='owner'").get()
          ?.value || "null",
      );
      if (!owner?.sub || owner.sub !== app.store.setting("owner")?.sub)
        throw Object.assign(
          Error("僅能還原原教室擁有者的完整備份。換機時請先用同一擁有者登入，再匯入整機 ZIP。"),
          { code: "DRIVE_OWNER" },
        );
    } finally {
      db.close();
    }
    input.report("ZIP 已驗證，請回教師主機確認還原。");
    prepared.before=classTotals(app.store);
    if (!(await confirm(prepared))) return false;
    input.check();
    await app.prepareUpdate();
    drained = true;
    input.check();
    preserveLocalConfiguration(
      prepared.stage,
      { shareOrigin: app.store.setting("shareOrigin") },
      null,
      prepared.ownerEmail,
    );
    await shutdown();
    drained = false;
    activateBackup(prepared.stage, directory);
    prepared = null;
    return true;
  } finally {
    if (drained) app.cancelUpdate();
    if (prepared) discardStage(prepared.stage, parent);
  }
}

function classTotals(store) {
  const data=store.db.prepare('SELECT data FROM boards').all();
  const posts=data.flatMap(row=>JSON.parse(row.data).posts||[]);
  return '目前有 '+data.length+' 個看板、'+posts.length+' 篇貼文、'+
    posts.reduce((n,p)=>n+(p.comments?.length||0),0)+' 則留言、'+
    store.db.prepare('SELECT COUNT(*) AS n FROM files').get().n+' 份附件／背景。';
}
