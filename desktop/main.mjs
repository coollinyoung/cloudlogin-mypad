// Electron 主程序掌管主機、憑證和更新。畫面從 preload.cjs 呼叫，實際服務生命週期由 service.mjs 管理。
import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  safeStorage,
  dialog,
  shell,
  session,
} from "electron";
import { mkdtempSync, writeFileSync, mkdirSync, readdirSync, lstatSync } from "node:fs";
import { backupFolder } from "../pilot/local-backup.mjs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchBoard, windowsTrust } from "./launcher.mjs";
import { desktopUpdates } from "./updates.mjs";
const classSmoke = process.argv.includes("--pilot-class-smoke");
const smoke = classSmoke || process.argv.includes("--pilot-smoke");
const networkCheck = !smoke && process.argv.includes("--pilot-network-check");
const directory = smoke
  ? mkdtempSync(path.join(os.tmpdir(), "MyPadLoginCheck-"))
  : path.join(process.env.LOCALAPPDATA, "MyPadLoginPilot");
const here = path.dirname(fileURLToPath(import.meta.url));
const profile = path.join(directory, "app-profile");
mkdirSync(profile, { recursive: true });
app.setPath("userData", profile);
app.setAppUserModelId("tw.mypad.school.login.pilot");
const selfTestFile = path.join(
  process.env.LOCALAPPDATA,
  "MyPadLoginPilot",
  networkCheck ? "network-test.json" : "self-test.json",
);
const report = (result) => {
  mkdirSync(path.dirname(selfTestFile), { recursive: true });
  writeFileSync(selfTestFile, JSON.stringify(result));
};
if (!app.requestSingleInstanceLock()) app.exit(0);
let win,
  host,
  quitting = false,
  busy = false;
app.on("second-instance", () => {
  win?.restore();
  win?.show();
  win?.focus();
});
app.on("window-all-closed", () => app.quit());
app.on("before-quit", (e) => {
  if (!quitting && host) {
    e.preventDefault();
    quitting = true;
    const timer = setTimeout(() => app.exit(0), 4500);
    host
      .stop()
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        app.exit(0);
      });
  }
});
const safeMessage = (e) => {
  // 錯誤會跨程序送到教師畫面。保留可操作的說明，避免把本機檔案路徑和底層憑證內容送出。
  if (e.code === "EADDRINUSE")
    return "8943 連接埠使用中。請先確認是否已啟動其他 MyPad 看板。";
  if (/^[\u3400-\u9fff]/.test(e.message || "") || /^DRIVE_/.test(e.code || "")) return e.message;
  return "操作未完成。請重新偵測網路，並確認 Windows 使用者能讀取主機設定。";
};
async function run() {
  await app.whenReady();
  const { controller, copyConnectionURL } = await import("./service.mjs");
  const start = path.join(here, "index.html");
  host = controller({
    directory,
    crypto: safeStorage,
    driveUI: {
      resources: app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(),"resources"),
      shell,
      async pickZip(folder) {
        const choice = await dialog.showOpenDialog(win, {
          title: "選擇 MyPad 完整備份 ZIP",
          defaultPath: folder,
          properties: ["openFile"],
          filters: [{ name: "MyPad 完整備份", extensions: ["zip"] }],
        });
        return choice.canceled ? undefined : choice.filePaths[0];
      },
      async confirm(summary) {
        if (quitting || win.isDestroyed()) return false;
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
        const choice = await dialog.showMessageBox(win, {
          type:"warning", title:"MyPad · 還原完整教材",
          message:"確定停止看板並還原這份 ZIP？",
          detail: "整機還原預演 · "+summary.before+"\n備份包含 " + summary.boards + " 個看板、" + summary.posts + " 篇貼文、" + summary.comments + " 則留言、" + summary.files + " 份附件與背景。請先結束授課。原教室將另外保留，還原後須重新登入及授權。",
          buttons:["取消","停止並還原"], cancelId:0, defaultId:0,
        });
        return choice.response === 1 && !quitting;
      },
    },
    base: path.dirname(here),
    simulate: classSmoke ? "classroom" : smoke ? "fresh" : false,
    notify: (data) => {
      if (win && !win.isDestroyed()) win.webContents.send("change", data);
    },
  });
  if (networkCheck) {
    // Check available interfaces without starting a listener or logging addresses.
    const { registered, rows, blocked } = await host.scan();
    report({
      ok: rows.length > 0,
      version: app.getVersion(),
      registered,
      local: rows.filter((row) => !row.restricted).length,
      approvedPublic: rows.filter((row) => row.restricted).length,
      blocked: blocked.length,
      at: new Date().toISOString(),
    });
    app.quit();
    return;
  }
  win = new BrowserWindow({
    title: "MyPad登入",
    icon: path.join(here, "host.png"),
    width: 1160,
    height: 840,
    minWidth: 760,
    minHeight: 610,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#f2f6f9",
    webPreferences: {
      preload: path.join(here, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: false,
    },
  });
  win.removeMenu();
  const updatesDirectory = path.join(directory, "updates");
  const describe = (data) => ({
    ...data,
    launcherVersion: app.getVersion(),
    updatesDirectory,
    dataDirectory: data.hasData ? host.dataDirectory() : "",
  });
  const updates = desktopUpdates({
    current: app.getVersion(),
    directory: updatesDirectory,
    running: () => host.running() || quitting || win.isDestroyed(),
    stop: async () => {
      if (quitting || win.isDestroyed()) throw Error("已取消安裝。");
      await host.stopForUpdate();
      if (!win.isDestroyed()) win.webContents.send("change", { updateStopped: true });
    },
    progress: (percent) => {
      if (!win.isDestroyed())
        win.webContents.send("change", { updateProgress: percent });
    },
    confirm: async (version) => {
      const result = await dialog.showMessageBox(win, {
        type: "question",
        title: "MyPad · 軟體更新",
        message: "安裝 MyPad v" + version + "？",
        detail:
          "確認後會自動停止看板、中斷全班連線，並開啟 Windows 安裝程式。使用相同的 Windows 帳戶覆蓋安裝，可保留主機設定、憑證與教室資料。請先備份重要資料。",
        buttons: ["稍後再說", "關閉並安裝"],
        defaultId: 0,
        cancelId: 0,
      });
      return result.response === 1;
    },
    launch: async (file) => {
      if (await shell.openPath(file))
        throw Error("無法啟動安裝程式，請確認 Windows 的安裝權限後再試。");
      app.quit();
    },
  });
  app.once("before-quit", () => updates.cancel());
  // 上課中關閉啟動器也會中斷學生連線。保留教師取消關閉的機會，已確認結束時則避免重複詢問。
  win.on("close", (event) => {
    if (quitting || smoke || !host.running()) return;
    const choice = dialog.showMessageBoxSync(win, {
      type: "question",
      title: "MyPad",
      message: "看板正在運作，確定要結束授課嗎？",
      detail: "結束會中斷全班連線並停止看板。上課時可將啟動器最小化。",
      buttons: ["繼續授課", "停止並結束"],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice !== 1) event.preventDefault();
  });
  win.webContents.on("before-input-event", (event, input) => {
    if (
      input.key === "F5" ||
      (input.control && input.key.toLowerCase() === "r")
    )
      event.preventDefault();
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  session.defaultSession.setPermissionRequestHandler((_w, _permission, reply) =>
    reply(false),
  );
  // 這是桌面操作的集中入口。擴充指令時需檢查呼叫來源、允許的狀態，以及能否與啟停或更新同時執行。
  ipcMain.handle("pilot", async (e, cmd, ip, ipad, managed, accessMode) => {
    if (
      e.sender !== win.webContents ||
      e.senderFrame !== win.webContents.mainFrame ||
      e.senderFrame.url !== pathToFileURL(start).href
    )
      return { error: "無法確認操作來源。" };
    // Checking and downloading must never block classroom controls.
    if(cmd==='classHealth'){
      try{
        const data=await host.scan();
        const room=data.hasData?host.dataDirectory():directory;
        let url;
        try{url=host.connectionURL();}catch{}
        const ips=data.rows.map(r=>r.ip);
        return await classHealth(room,backupFolder(room),url,
          url&&data.preferred?.ip&&ips.includes(data.preferred.ip)?[data.preferred.ip]:ips);
      }catch{return {error:true};}
    }
    if (cmd === "cancelDNS") {
      host.cancelDNS();
      return {};
    }
    if (cmd === "updateCancel") {
      if (!busy) updates.cancel();
      return {};
    }
    if (typeof cmd === "string" && cmd.startsWith("drive")) {
      try {
        if (busy && cmd !== "driveStatus") return {error:"啟動器正在處理其他操作，請稍後重試。"};
        return await host.drive(cmd, ip, ipad, managed);
      } catch (e) {
        return { error: safeMessage(e) };
      }
    }
    if (busy) return { error: "正在處理，請稍候。" };
    // 檢查和下載更新可在授課時進行。安裝會關閉啟動器，需由另一條路徑檢查服務狀態及取得確認。
    if (cmd === "updateCheck" || cmd === "updateDownload") {
      try {
        return await updates.run(cmd);
      } catch (e) {
        return { error: safeMessage(e) };
      }
    }
    busy = true;
    try {
      if (cmd === "updateInstall") return await updates.run(cmd);
      if (cmd === "updateFolder") return await updates.openFolder(shell);
      if (["roleList", "roleAssign", "roleSchedule"].includes(cmd))
        return host.roles(cmd, ip);
      if (cmd === "scan")
        return describe(await host.scan());
      if (cmd === "start") return await host.start(ip, ipad, managed === true, accessMode);
      if (cmd === "openBoard") {
        return await launchBoard(
          host,
          {
            open: (url) => {
              if (cmd === "openBoard" && ["save", "load"].includes(ip)) {
                const target = new URL(url);
                if (target.pathname === "/class") target.hash += "&vault=" + ip;
                else { target.searchParams.set("view", "home"); target.searchParams.set("vault", ip); }
                return shell.openExternal(target.href);
              }
              return shell.openExternal(url);
            },
          },
        );
      }
      if (cmd === "inventory")
        return describe(host.inventory());
      if (cmd === "contactAuthor") {
        // 僅開啟製作者的固定信箱，不讓網頁指定外部網址或郵件內容。
        try {
          await shell.openExternal("mailto:coollinyoung@gmail.com");
        } catch {
          return { error: "無法開啟郵件程式，請複製側欄的電子郵件地址。" };
        }
        return {};
      }
      if (cmd === "openWorkshop") {
        const deck = app.isPackaged
          ? path.join(process.resourcesPath, "MyPad-Workshop.html")
          : path.resolve(here, "../tools/workshop/lesson.html");
        if (await shell.openPath(deck))
          throw Error("無法開啟研習簡報。請用瀏覽器開啟部署包內的 MyPad-Workshop.html。");
        return {};
      }
      if (cmd === "openUpdateBackup") {
        // 課後停止看板仍可查看同一教室的 ZIP。路徑與教室均由主程序決定。
        if (host.running()) return await host.drive("driveLocal");
        const folder = host.inventory().hasData && backupFolder(host.dataDirectory());
        if (!folder || !lstatSync(folder, { throwIfNoEntry: false })?.isDirectory() || await shell.openPath(folder))
          throw Error("尚無可開啟的本機備份。請先啟動看板，前往「資料與備份」匯出完整備份 ZIP。");
        return {};
      }
      if (cmd === "openData") {
        if (
          !host.inventory().hasData ||
          (await shell.openPath(host.dataDirectory()))
        )
          throw Error("無法開啟教室資料夾，請先啟動一次看板。");
        return {};
      }
      if (cmd === "copyUrl") return copyConnectionURL(host, clipboard);
      if (cmd === "stop") {
        await host.stop();
        return {};
      }
      return { error: "無法使用這個功能。" };
    } catch (e) {
      return { error: safeMessage(e) };
    } finally {
      busy = false;
    }
  });
  await win.loadFile(start);
  if (!smoke) {
    win.show();
    return;
  }
  // The installed package checks only 127.0.0.1 with a disposable, separate data directory.
  const initial = await host.scan();
  const tested = await host.start(initial.rows[0], "");
  if (!classSmoke && (initial.registered || !tested.local || !(await host.scan()).registered))
    throw Error("首次啟動自測失敗。");
  if (
    host.roles("roleList").accounts.length !== 0 ||
    !tested.firstTeacher ||
    !host.roles("roleList").firstTeacher
  )
    throw Error("登入身分自測失敗。");
  const checked = await windowsTrust(host.activeCertificate());
  let opened;
  await launchBoard(host, {
    trust: async () => true,
    open: async (url) => {
      opened = url;
    },
  });
  if (
    !checked &&
    tested.boardCount === 1 &&
    opened === tested.url &&
    host.connectionURL() === tested.url &&
    tested.board?.startsWith("data:image/png;base64,") &&
    tested.version === app.getVersion()
  ) {
    if (
      classSmoke &&
      (!tested.classroom || !tested.url.includes("/class#") || tested.limited)
    )
      throw Error("班級入口自測失敗。");
    const ui = await win.webContents.executeJavaScript(
      'document.querySelector("h1").textContent',
    );
    await host.stop();
    const list = () => readdirSync(host.dataDirectory()).sort().join("|");
    const before = list();
    if (host.inventory().boardCount !== 1 || list() !== before)
      throw Error("待機看板數量或檔案核對失敗。");
    report({
      ok: true,
      localStartup: !!tested.local,
      idleInventory: true,
      loginRoles: true,
      ui,
      version: app.getVersion(),
      board: tested.version,
      https: "verified",
      qr: true,
      connectionURL: true,
      launcher: true,
      freshCertificateUntrusted: !checked,
      classroom: tested.classroom,
      at: new Date().toISOString(),
    });
  } else throw Error("自我檢查失敗");
  app.quit();
}
run().catch((e) => {
  if (networkCheck) report({ ok: false, error: safeMessage(e) });
  else if (smoke) report({ ok: false, error: String(e.message).slice(0, 320) });
  else dialog.showErrorBox("MyPad", safeMessage(e));
  app.exit(1);
});

// 僅核對主程序持有的教室網址。只傳固定狀態，絕不接受前端提供的測試目標。
async function classHealth(root,folder,url,ips){
  const fs=await import('node:fs'), dns=await import('node:dns/promises'), tls=await import('node:tls');
  const report={adapter:ips.length>0,free:null,last:0,host:!!url,dns:'unknown',tls:'unknown'};
  try{const s=fs.statfsSync(root);report.free=Math.floor(s.bavail*s.bsize/1048576);}catch{}
  try{
    for(const name of fs.readdirSync(folder)){
      if(!/\.zip$/i.test(name))continue;
      const stat=fs.lstatSync(path.join(folder,name));
      if(stat.isFile()&&stat.size>0)report.last=Math.max(report.last,stat.mtimeMs);
    }
  }catch{}
  if(!url||!ips.length)return report;
  let timer;
  try{
    const target=new URL(url);
    if(target.protocol!=='https:')return report;
    const answers=await Promise.race([dns.lookup(target.hostname,{family:4,all:true}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error()),4500);})]);
    const selected=answers.filter(a=>ips.includes(a.address));
    report.dns=selected.length===0?'old':selected.length===answers.length?'ready':'mixed';
    if(report.dns!=='ready')return report;
    report.tls=await new Promise(resolve=>{
      const sock=tls.connect({host:selected[0].address,port:Number(target.port||443),servername:target.hostname,
        rejectUnauthorized:true});
      const end=code=>{sock.destroy();resolve(code);};
      sock.setTimeout(4500,()=>end('slow'));
      sock.once('secureConnect',()=>end('ready'));
      sock.once('error',e=>end(e.code==='ECONNREFUSED'?'refused':e.code==='ETIMEDOUT'?'slow':'invalid'));
    });
  }catch{report.dns='slow';}finally{clearTimeout(timer);}
  return report;
}
