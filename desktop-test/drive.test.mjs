// Google 用本機測試替身。OAuth loopback、SQLite、ZIP worker、還原與校驗走正式程式。
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Store, hash, randomId } from "../.local/board/src/server/database.mjs";
import { BoardService } from "../.local/board/src/server/boards.mjs";
import {
  TeacherDrive,
  DRIVE_SCOPE,
} from "../.local/board/src/server/teacher-drive.mjs";
import { backupDatePrefix } from "../.local/board/src/server/drive-backups.mjs";
import {
  desktopActions,
  driveSettings,
  restoreClassroom,
} from "../desktop/drive.mjs";
import { backupFolder, keepLocal } from "../pilot/local-backup.mjs";

const email = "backup@example.test";
function fixture(t, authProvider = "google") {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mypad-zip-test-"));
  const store = new Store(path.join(root, "classroom")),
    boards = new BoardService(store);
  const owner = {
    sub: "owner1",
    name: "測試教師",
    email: "teacher@example.test",
    authProvider,
  };
  boards.initialize(owner);
  const auth = {
    session: (token) => ({
      identity: token === "owner" ? owner : { sub: token },
    }),
  };
  const local = backupFolder(store.directory);
  const remote = { files: [], opened: [], grant: true };
  const fetcher = async (url, options) => {
    const u = new URL(url);
    if (remote.offline) throw Error("offline");
    if (u.hostname === "oauth2.googleapis.com")
      return Response.json({
        access_token: "test-access",
        refresh_token: "test-refresh",
        scope: remote.grant ? DRIVE_SCOPE : "",
        expires_in: 3600,
      });
    if (u.pathname.endsWith("/about"))
      return Response.json({
        user: {
          permissionId: "fixture",
          emailAddress: email,
          displayName: "教材",
        },
      });
    if (u.pathname === "/drive/v3/files") {
      if (options.method === "POST") {
        remote.folder = {
          ...JSON.parse(options.body),
          id: JSON.parse(options.body).name === "MyPad" ? "private" : "host",
          ownedByMe: true,
          capabilities: { canAddChildren: true },
        };
        if (remote.folder.id === "private") remote.rootFolder = remote.folder;
        return Response.json(remote.folder);
      }
      return Response.json({
        files: u.searchParams.get("q").includes("mypadRole")
          ? [remote.rootFolder,remote.folder].filter(Boolean)
          : remote.files,
      });
    }
    if (u.pathname === "/upload/drive/v3/files") {
      if (options.method === "POST") {
        remote.meta = JSON.parse(options.body);
        remote.hasLocalBeforeUpload = fs.existsSync(
          path.join(local, remote.meta.name),
        );
        return Response.json(
          {},
          {
            headers: {
              location:
                "https://www.googleapis.com/upload/drive/v3/files?upload_id=fixture",
            },
          },
        );
      }
      remote.content = Buffer.from(options.body);
      const file = {
        ...remote.meta,
        id: "backup" + remote.files.length,
        ownedByMe: true,
        size: String(remote.content.length),
        sha256Checksum: remote.bad ? "0".repeat(64) : hash(remote.content),
      };
      remote.files.push(file);
      return Response.json({ id: file.id });
    }
    if (u.searchParams.get("alt") === "media")
      return new Response(remote.content);
    const file = remote.files.find((f) => u.pathname.endsWith("/" + f.id));
    if (file) return Response.json(file);
    throw Error("未預期的 Google API");
  };
  const { vault } = driveSettings(root, {
    isEncryptionAvailable: () => true,
    encryptString: (v) => Buffer.from(v),
    decryptString: (b) => b.toString(),
  });
  const drive = new TeacherDrive(store, boards, auth, vault, {
    clientId: "test.apps.googleusercontent.com",
    fetcher,
    restoreBackup: (input) =>
      restoreClassroom(
        app,
        input,
        async (summary) => {
          remote.summary = summary;
          return !!remote.confirm;
        },
        shutdown,
      ),
  });
  const app = {
    drive,
    store,
    prepareUpdate: async () => {},
    cancelUpdate: () => {},
  };
  async function shutdown() {
    await drive.close();
    store.close();
    remote.closed = true;
  }
  const run = desktopActions(app, {
    openExternal: (url) => remote.opened.push(url),
    openPath: (folder) => {
      remote.openFolder = folder;
      return "";
    },
  }, async () => remote.selectedZip);
  t.after(async () => {
    if (!remote.closed) await shutdown();
    if (
      path.dirname(root) === path.resolve(os.tmpdir()) &&
      path.basename(root).startsWith("mypad-zip-test-")
    )
      fs.rmSync(root, { recursive: true, force: true });
  });
  async function connect(teacher) {
    await run("driveAuthorize", "", teacher);
    const params = new URL(remote.opened.at(-1)).searchParams;
    assert.equal(
      params.get("scope"),
      "https://www.googleapis.com/auth/drive.file",
    );
    assert.equal(params.get("code_challenge_method"), "S256");
    const callback = new URL(params.get("redirect_uri"));
    assert.equal(callback.hostname, "127.0.0.1");
    callback.searchParams.set("state", params.get("state"));
    callback.searchParams.set("code", "fake");
    await (await fetch(callback, { redirect: "error" })).text();
    return run("driveStatus");
  }
  async function backup(label) {
    await run("driveBackup", email, label);
    await drive.jobs.get(owner.sub);
    return (await run("driveStatus")).backup;
  }
  return { run, drive, local, remote, store, connect, backup, root };
}

function legacyClassroom(t) {
  const ctx = fixture(t);
  const { store } = ctx;
  const sub = "pilot:" + "b".repeat(64);
  const owner = { sub, name: "共學教室", email: "" };
  store.setSetting("owner", owner);
  const board = store.board("");
  board.data.ownerSub = sub;
  store.saveBoard(board);
  function login(id, role, { provider = "google", limited = false, ttl = 60000 } = {}) {
    store.setSetting("schoolRole:" + id, { sub: id, role });
    store.put("session", hash(id), {
      identity: { sub: id, authProvider: provider, name: "教師" + id },
      signedInAt: Date.now(),
      studentOnly: limited,
    }, ttl);
  }
  return { ...ctx, owner, login };
}

test("舊教室由主機確認授課教師，Drive 可授權、備份及還原，不移交教室或放行遠端網頁", async (t) => {
  const { run, owner, login, connect, store, remote, drive } = legacyClassroom(t);
  login("second", "teacher");
  assert.deepEqual((await run("driveStatus")).teachers.map(t => t.sub), ["second"]);
  await assert.rejects(run("driveAuthorize", ""), /教師/);
  assert.equal((await connect("second")).email, email);
  assert.equal(drive.status("second", false).canBackup, false);
  await assert.rejects(drive.startBackup("second", randomId(), email), /擁有者/);
  await run("driveBackup", email);
  await drive.jobs.get("second");
  const status = await run("driveStatus");
  assert.equal(status.backup.status, "done", status.backup.message);
  assert.deepEqual(store.setting("owner"), owner);
  assert.equal(store.board("").data.ownerSub, owner.sub);
  const { files: [file] } = await run("driveList", email);
  remote.confirm = true;
  await run("driveRestore", email, file.fileId, file.checksum);
  await drive.restoreTask;
  assert.equal(drive.restore.status, "done", drive.restore.message);
  const restored = new Store(store.directory);
  try {
    assert.deepEqual(restored.setting("owner"), owner);
    assert.equal(restored.board("").data.ownerSub, owner.sub);
  } finally {
    restored.close();
  }
});

test("舊教室主機確認後，本機同次登入能從我的看板備份、讀取 ZIP、取消或確認還原", async t => {
  const { owner, login, store, remote, local, drive, connect } = legacyClassroom(t);
  const token = "second";
  login(token, "teacher", { provider: "ntpc" });
  assert.equal(drive.status(token, true).canBackup, false);
  await connect(token);
  const enabled = drive.status(token, true);
  assert.ok(enabled.canBackup && enabled.canRestore && !enabled.needsHostConfirmation);
  await assert.rejects(drive.startBackup(token, randomId(), "wrong@example.test", true), /變更/);
  await drive.startBackup(token, randomId(), email, true);
  await drive.jobs.get(token);
  assert.equal(drive.status(token, true).backup.status, "done");
  assert.deepEqual(fs.readFileSync(path.join(local, remote.meta.name)), remote.content);
  const { files: [file] } = await drive.listBackups(token, true);
  const selected = { fileId: file.fileId, checksum: file.checksum };
  drive.startRestore(token, true, selected);
  await drive.restoreTask;
  assert.equal(drive.restore.status, "cancelled");
  assert.deepEqual(store.setting("owner"), owner);
  remote.confirm = true;
  drive.startRestore(token, true, selected);
  await drive.restoreTask;
  assert.equal(drive.restore.status, "done", drive.restore.message);
  const restored = new Store(store.directory);
  try {
    assert.deepEqual(restored.setting("owner"), owner);
    assert.equal(restored.board("").data.ownerSub, owner.sub);
  } finally {
    restored.close();
  }
});

test("整機權限不可沿用至遠端或同帳號的另一次登入，取消、登出、降權立即失效", async t => {
  const { drive, store, login, connect, run } = legacyClassroom(t);
  login("second", "teacher");
  login("other", "teacher");
  await connect("second");
  drive.auth.session = token => ({identity:{sub:token === "new" ? "second" : token}});
  assert.equal(drive.status("second", true).canBackup, true);
  async function denied(token, local) {
    const s = drive.status(token, local);
    assert.ok(!s.canBackup && !s.canRestore);
    await assert.rejects(drive.startBackup(token, randomId(), email, local), /擁有者/);
    await assert.rejects(drive.listBackups(token, local), /擁有者/);
    assert.throws(() => drive.startRestore(token, local, {}), /擁有者/);
    await assert.rejects(drive.begin(token, {local, pick:"backup"}), {
      code: local ? "FORBIDDEN" : "DRIVE_LOCAL",
    });
  }
  await denied("second", false);
  await denied("new", true);
  await denied("other", true);
  await run("driveCancel");
  await denied("second", true);
  await run("driveAuthorize", "", "second");
  assert.equal(drive.status("second", true).canRestore, true);
  store.setSetting("schoolRole:second", { role: "assistant" });
  assert.throws(() => drive.status("second", true), /教師/);
  await assert.rejects(drive.startBackup("second", randomId(), email, true), /擁有者/);
  store.setSetting("schoolRole:second", { role: "teacher" });
  store.remove("session", hash("second"));
  await denied("second", true);
});

test("舊教室不放行未登入、學生、限時學生、協同教師或過期帳號，取消及登出後必須重新選擇", async t => {
  const { run, login, store, remote } = legacyClassroom(t);
  login("student", "student");
  login("limited", "teacher", { limited: true });
  login("assistant", "assistant");
  login("expired", "teacher", { ttl: -1 });
  login("unknown", "teacher", { provider: "other" });
  for (const sub of ["student","limited","assistant","expired","unknown","absent"])
    await assert.rejects(run("driveAuthorize", "", sub), /登入狀態/);
  assert.deepEqual((await run("driveStatus")).teachers, []);
  assert.equal(remote.opened.length, 0);
  login("a", "teacher", { provider: "ntpc" });
  login("b", "teacher");
  assert.equal((await run("driveStatus")).teachers.length, 2);
  await run("driveAuthorize", "", "a");
  assert.equal((await run("driveStatus")).pending.status, "waiting");
  await run("driveCancel");
  assert.equal((await run("driveStatus")).setup, "legacy");
  await run("driveAuthorize", "", "b");
  store.setSetting("schoolRole:b", { role: "student" });
  await assert.rejects(run("driveBackup", email), /教師/);
  assert.equal((await run("driveStatus")).teachers.length, 1);
  await run("driveAuthorize", "", "a");
  store.remove("session", hash("a"));
  await assert.rejects(run("driveLocal"), /教師/);
  assert.deepEqual((await run("driveStatus")).teachers, []);
  store.setSetting("workshopFirstTeacher", store.setting("owner").sub);
  login("new", "teacher");
  await assert.rejects(run("driveAuthorize", "", "new"), /登入狀態/);
});

test("桌面與我的看板共用 Drive 連接，備份兩端同名且逐位元相同，保留既有 ZIP", async (t) => {
  const { run, drive, local, remote, connect, backup } = fixture(t);
  assert.equal((await connect()).email, email);
  assert.equal(drive.status("owner", true).account.email, email);
  assert.equal(remote.files.length, 0);
  await assert.rejects(run("driveBackup", "other@example.test"), /變更/);
  const prefix = backupDatePrefix();
  const result = await backup();
  assert.equal(result.status, "done", result.message);
  assert.equal(remote.rootFolder.name, "MyPad");
  assert.deepEqual(remote.rootFolder.parents, ["root"]);
  assert.deepEqual(remote.folder.parents, ["private"]);
  assert.equal(remote.folder.name, "Server");
  assert.deepEqual(remote.meta.parents, ["host"]);
  assert.ok(remote.hasLocalBeforeUpload);
  assert.equal(remote.meta.name, prefix + "-1.zip");
  const first = remote.content;
  assert.deepEqual(fs.readFileSync(path.join(local, remote.meta.name)), first);
  await assert.rejects(
    drive.startBackup("owner", randomId(), "stale@example.test"),
    /備份帳號已變更/,
  );
  await drive.startBackup("owner", randomId(), email);
  await drive.jobs.get("owner1");
  assert.equal(remote.meta.name, prefix + "-2.zip");
  assert.deepEqual(
    fs.readFileSync(path.join(local, remote.meta.name)),
    remote.content,
  );
  remote.files.push({ name: prefix + "-8.zip" });
  assert.equal((await backup()).localName, prefix + "-9.zip");
  fs.writeFileSync(path.join(local, prefix + "-12.zip"), "old");
  assert.equal((await backup()).localName, prefix + "-13.zip");
  assert.deepEqual(fs.readFileSync(path.join(local, prefix + "-1.zip")), first);
  await run("driveLocal");
  assert.equal(remote.openFolder, local);
  await run("driveDisconnect", email);
  assert.equal((await run("driveStatus")).email, "");
  assert.ok(fs.existsSync(path.join(local, prefix + "-1.zip")));
});
test("新北登入後可選用 Drive，離線或遠端校驗不符時保留本機 ZIP", async (t) => {
  const { connect, backup, remote, local, drive } = fixture(t, "ntpc");
  assert.equal((await connect()).email, email);
  drive.save("owner1", { ...drive.grant("owner1"), expiresAt: 0 });
  remote.offline = true;
  const saved = await backup();
  assert.equal(saved.status, "error");
  assert.match(saved.message, /保留本機/);
  assert.ok(fs.statSync(path.join(local, saved.localName)).size > 0);
  remote.offline = false;
  remote.bad = true;
  const bad = await backup();
  assert.equal(bad.status, "error");
  assert.match(bad.message, /保留本機/);
  assert.deepEqual(
    fs.readFileSync(path.join(local, bad.localName)),
    remote.content,
  );
});
test("授權可取消、拒絕或重試，學生及非擁有者無法匯出全部看板", async (t) => {
  const { run, connect, remote, drive, store } = fixture(t);
  store.setSetting("workshopFirstTeacher", "pending");
  await assert.rejects(run("driveAuthorize", ""), /教師/);
  store.setSetting("workshopFirstTeacher", null);
  await run("driveAuthorize", "");
  await run("driveCancel");
  assert.equal((await run("driveStatus")).pending, null);
  remote.grant = false;
  assert.equal((await connect()).pending.status, "error");
  remote.grant = true;
  assert.equal((await connect()).email, email);
  assert.throws(() => drive.status("student", true), /教師/);
  await assert.rejects(drive.begin("owner", { local: false }), /老師電腦/);
  store.setSetting("schoolRole:second", { role: "teacher" });
  await assert.rejects(
    drive.startBackup("second", randomId(), email),
    /擁有者/,
  );
  await assert.rejects(
    drive.startBackup("student", randomId(), email),
    /擁有者/,
  );
  assert.equal(remote.files.length, 0);
});
test("本機 ZIP 校驗不符只清除未通過的新檔，不能覆寫舊備份", async (t) => {
  const { local, store, root } = fixture(t);
  const source = path.join(root, "fixture.zip");
  fs.writeFileSync(source, "test");
  fs.mkdirSync(local, { recursive: true });
  const prefix = backupDatePrefix(),
    old = prefix + "-1.zip";
  fs.writeFileSync(path.join(local, old), "previous");
  await assert.rejects(
    keepLocal(store.directory, source, prefix, "0".repeat(64)),
    /校驗失敗/,
  );
  assert.deepEqual(fs.readdirSync(local), [old]);
  assert.equal(fs.readFileSync(path.join(local, old), "utf8"), "previous");
});
test("啟動器可離線匯出、取消或確認本機 ZIP 還原，保留先前的教室", async (t) => {
  const { run, store, remote, root, local } = fixture(t);
  const prefix = backupDatePrefix();
  const first = await run("driveExportZip");
  assert.equal(first.name, prefix + "-1.zip");
  assert.equal((await run("driveExportZip")).name, prefix + "-2.zip");
  assert.deepEqual(remote.opened, []);
  assert.deepEqual(remote.files, []);
  store.setSetting("afterBackup", "kept");
  // 網頁或 IPC 指定的路徑不能取代教師在原生對話框的選擇。
  assert.ok((await run("driveImportZip", "", path.join(local, first.name))).cancelled);
  assert.equal(remote.summary, undefined);
  remote.selectedZip = path.join(local, first.name);
  assert.ok((await run("driveImportZip")).cancelled);
  assert.equal(remote.summary.boards, 1);
  assert.equal(store.setting("afterBackup"), "kept");
  remote.confirm = true;
  assert.equal((await run("driveImportZip")).cancelled, false);
  assert.ok(fs.existsSync(remote.selectedZip));
  assert.ok(fs.readdirSync(root).some(s => s.startsWith("classroom-before-restore-")));
  const restored = new Store(store.directory);
  try {
    assert.equal(restored.setting("owner").sub, "owner1");
    assert.equal(restored.setting("afterBackup", null), null);
  } finally {
    restored.close();
  }
});
test("本機 ZIP 拒絕未確認教師、損壞檔、不同擁有者與重疊作業", async t => {
  const { run, store, drive, remote, root, local } = fixture(t);
  store.setSetting("workshopFirstTeacher", "pending");
  for (const cmd of ["driveImportZip", "driveExportZip"])
    await assert.rejects(run(cmd), /授課教師/);
  store.setSetting("workshopFirstTeacher", null);
  const exporting = run("driveExportZip");
  await assert.rejects(run("driveExportZip"), /稍後重試/);
  await assert.rejects(run("driveImportZip"), /稍後重試/);
  const {name} = await exporting;
  remote.selectedZip = path.join(root, "broken.zip");
  fs.writeFileSync(remote.selectedZip, "broken");
  await assert.rejects(run("driveImportZip"), /檢查失敗/);
  assert.equal(drive.restore, undefined);
  remote.selectedZip = path.join(local, name);
  store.setSetting("owner", {...store.setting("owner"), sub: "someoneElse"});
  await assert.rejects(run("driveImportZip"), /原教室擁有者/);
  assert.equal(remote.summary, undefined);
  assert.ok(!remote.closed);
});

test("Drive 匯入先檢查 ZIP，取消保留原資料，確認後還原並另存原教室", async (t) => {
  const { run, connect, remote, drive, store, backup, local, root } =
    fixture(t);
  await connect();
  const saved = await backup();
  assert.equal(saved.status, "done", saved.message);
  const {
    files: [file],
  } = await run("driveList", email);
  store.setSetting("afterBackup", "kept");
  await run("driveRestore", email, file.fileId, file.checksum);
  await drive.restoreTask;
  assert.equal(drive.restore.status, "cancelled", drive.restore.message);
  assert.equal(store.setting("afterBackup"), "kept");
  assert.equal(remote.summary.boards, 1);
  remote.confirm = true;
  await run("driveRestore", email, file.fileId, file.checksum);
  await drive.restoreTask;
  assert.equal(drive.restore.status, "done", drive.restore.message);
  assert.ok(
    fs.readdirSync(root).some((s) => s.startsWith("classroom-before-restore-")),
  );
  const restored = new Store(store.directory);
  try {
    assert.equal(restored.setting("owner").sub, "owner1");
    assert.equal(restored.setting("afterBackup", null), null);
    assert.equal(restored.record("teacher-drive-grant", hash("owner1")), null);
    assert.ok(fs.existsSync(path.join(local, saved.localName)));
  } finally {
    restored.close();
  }
});

test("整機前綴按班級及日期分別編號，保留原名、拒絕路徑", async t=>{
  const {run,connect,backup,remote,local}=fixture(t);
  await connect();
  const base=backupDatePrefix();
  for(const bad of ["../612","a\\b","*?",".","a".repeat(41),123]) {
    await assert.rejects(run("driveExportZip","",bad));
    await assert.rejects(backup(bad));
  }
  const zip=label=>run("driveExportZip","",label);
  assert.equal((await zip(" 612 ")).name,"612-"+base+"-1.zip");
  assert.equal((await zip("613")).name,"613-"+base+"-1.zip");
  assert.equal((await zip("自然(一)")).name,"自然(一)-"+base+"-1.zip");
  assert.equal((await zip("自然(一)")).name,"自然(一)-"+base+"-2.zip");
  assert.equal((await zip(" ")).name,base+"-1.zip");
  const next=await backup("612");
  assert.equal(next.status,"done",next.message);
  assert.equal(next.localName,"612-"+base+"-2.zip");
  assert.equal(remote.meta.name,next.localName);
  assert.ok(fs.existsSync(path.join(local,next.localName)));
  remote.files.push({name:"612-"+base+"-9.zip"});
  assert.equal((await backup("612")).localName,"612-"+base+"-10.zip");
});
