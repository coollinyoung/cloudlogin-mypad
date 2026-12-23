import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  existsSync,
  statSync,
  mkdirSync,
} from "node:fs";
import { randomBytes, X509Certificate } from "node:crypto";
import { get } from "node:https";
import { DatabaseSync } from "node:sqlite";
import QRCode from "qrcode";
import { startServer } from "../.local/board/src/server/server.mjs";
import {
  version as releaseVersion,
  schoolDisplay,
  roomDisplay,
  isLocalHost,
} from "../pilot/product.mjs";
import { Broker, proof } from "../pilot/broker.mjs";
import { createClassroom } from "../pilot/classroom.mjs";
import { boardURL, approved, PORT } from "../pilot/address.mjs";
import { prepareLan, dualTLS } from "./lan-https.mjs";
import { issue, inspect } from "./tls.mjs";
import {
  discover,
  restrict,
  connected,
  selectedInterface,
} from "./interfaces.mjs";
import { shareCertificate } from "./local-certificate.mjs";
import { classroomHost } from "./registration.mjs";
import { driveSettings, desktopActions, restoreClassroom } from "./drive.mjs";
import { exportProfile } from "./profile.mjs";

export const qr = (url) =>
  QRCode.toDataURL(url, {
    margin: 4,
    width: url.includes("/class#") ? 980 : 460,
    errorCorrectionLevel: "M",
    color: { dark: "#112d42", light: "#ffffff" },
  });
export function copyConnectionURL(host, clipboard) {
  const url = host.connectionURL();
  try {
    clipboard.writeText(url);
    return { copied: true };
  } catch {
    return { copied: false };
  }
}
export function vault(directory, crypto) {
  // 主機身分與憑證都需要跨啟動保存。讀取失敗與尚未建立要分開處理，前者不能直接產生新身分。
  mkdirSync(directory, { recursive: true });
  if (!crypto.isEncryptionAvailable())
    throw Error("無法使用 Windows 使用者加密，未啟動看板服務。");
  function write(file, value) {
    const encrypted = crypto.encryptString(JSON.stringify(value));
    const dest = path.join(directory, file),
      temp = dest + "." + randomBytes(8).toString("hex");
    writeFileSync(temp, encrypted, { flag: "wx" });
    renameSync(temp, dest);
  }
  function read(file) {
    const dest = path.join(directory, file);
    if (!existsSync(dest)) return null;
    return JSON.parse(crypto.decryptString(readFileSync(dest)));
  }
  function enrol(source) {
    const h = JSON.parse(readFileSync(source, "utf8"));
    if (
      !h?.desktop ||
      !proof(h.key) ||
      !/^[a-z][a-z0-9-]{2,39}$/.test(h.id) ||
      !h.school ||
      !h.label
    )
      throw Error("請使用教師主機專用登記檔。");
    const old = read("host.bin");
    if (old) throw Error("此電腦已登記，不能覆蓋現有主機。");
    write("host.bin", {
      desktop: true,
      id: h.id,
      key: h.key,
      school: h.school,
      label: h.label,
    });
  }
  const seed = path.join(directory, "enrol.json");
  if (existsSync(seed) && !read("host.bin")) {
    enrol(seed);
    if (read("host.bin")) unlinkSync(seed);
  }
  return { read, write };
}
export async function checkHealth(origin, ca, expected) {
  return new Promise((resolve, reject) => {
    const req = get(
      origin + "/health",
      { ca, agent: false, rejectUnauthorized: true, timeout: 6000 },
      (res) => {
        if(expected && (res.socket.remoteAddress?.replace(/^::ffff:/,"")!==expected.ip ||
            res.socket.getPeerCertificate().fingerprint256!==expected.fingerprint)){
          res.resume();
          return reject(Error("網址未連到這台教師電腦，請確認網卡及校園 DNS。"));
        }
        let data = "";
        res.on("data", (b) => (data += b));
        res.on("end", () => {
          try {
            const v = JSON.parse(data);
            if (!v.ok || v.version !== releaseVersion) throw Error();
            resolve(v.version);
          } catch {
            reject(Error("看板健康檢查失敗。"));
          }
        });
      },
    );
    req.on("timeout", () => req.destroy(Error("看板連線逾時。")));
    req.on("error", reject);
  });
}
export function controller({
  directory,
  crypto,
  notify,
  driveUI,
  base,
  simulate = false,
}) {
  // 控制器的生命週期跟著桌面程式，active 只代表本次執行的教室。停止服務不等於刪除教室資料。
  const secret = vault(directory, crypto);
  let active = null, restoring = false, driveTasks = 0;
  const host = (create = false) =>
    simulate && simulate !== "fresh"
      ? {
          id: "smoke-lab",
          key: randomBytes(32).toString("base64url"),
          school: "本機自動檢測",
          desktop: true,
        }
      : classroomHost(secret, directory, create);
  const networks = (h) =>
    simulate
      ? {
          rows: [
            {
              ip: "127.0.0.1",
              bits: 24,
              name: "本機自動檢測",
              restricted: simulate === "classroom",
            },
          ],
          blocked: [],
        }
      : discover(h && !isLocalHost(h.id) && new Broker(h));
  function dataDirectory(h = host()) {
    // 教室資料跟著主機識別碼，IP 只決定這次監聽的介面。換網卡應能看到同一批課程。
    if (!h || !/^[a-z][a-z0-9-]{2,39}$/.test(h.id))
      throw Error("請先啟動看板。");
    return path.join(directory, "boards", h.id);
  }
  function inventory(h = host()) {
    if (!h) return { boardCount: 0, hasData: false };
    const file = path.join(dataDirectory(h), "mypad.sqlite");
    if (!existsSync(file)) return { boardCount: 0, hasData: false };
    let reader;
    try {
      // The single-instance pilot is the only writer. While stopped, even a
      // read-only WAL connection would create -wal/-shm in the user's folder.
      // Defer the count if a previous session needs journal recovery.
      if (!active) {
        if (
          ["-wal", "-journal"].some(
            (suffix) =>
              existsSync(file + suffix) && statSync(file + suffix).size > 0,
          )
        )
          return { boardCount: null, hasData: true };
        const source = pathToFileURL(file);
        source.searchParams.set("immutable", "1");
        reader = new DatabaseSync(source.href, { readOnly: true });
      }
      const db = active?.app.store.db ?? reader;
      const { n } = db.prepare("SELECT COUNT(*) AS n FROM boards").get();
      return { boardCount: n, hasData: true };
    } catch {
      return { boardCount: null, hasData: true };
    } finally {
      reader?.close();
    }
  }
  async function scan() {
    const h = host();
    const settings = secret.read("mode.bin");
    const { rows, blocked } = await networks(h);
    return {
      ...inventory(h),
      registered: !!h,
      school: schoolDisplay(h?.school),
      label: roomDisplay(h?.label),
      local: !h || isLocalHost(h.id),
      managed: settings?.managed === true,
      lanAccepted: !!h && secret.read("lan-consent.bin")?.host === h.id + ":1.8",
      accessMode: settings?.accessMode || "original",
      limitedIP: settings?.limitedIP || "",
      preferred: settings?.preferred,
      blocked,
      rows,
    };
  }
  async function stop() {
    const a = active;
    if (!a) return;
    active = null;
    clearInterval(a.watch);
    a.download?.close();
    await a.app.close();
    if (a.ticket) await a.broker.revokeCA(a.ticket).catch(() => {});
  }
  async function renew() {
    // 更新下載入口和重新簽發憑證是兩件事。更換短期下載碼時，已信任的憑證不應因此失效。
    const a = active;
    if (!a) throw Error("請先啟動看板。");
    if (a.info.publicTLS) throw Error("專屬網址無需安裝憑證。");
    if (simulate && simulate !== "fresh") return {};
    if (isLocalHost(a.host.id)) {
      const entry = await shareCertificate(a.ip, a.allow, a.info.der);
      try {
        const certificate = await qr(entry.url);
        if (a !== active || (!simulate && !connected(a.row)))
          throw Error("連線已變更，請重新啟動看板。");
        a.download?.close();
        a.download = entry;
        return { certificate, until: entry.until };
      } catch (e) {
        entry.close();
        throw e;
      }
    }
    const published = await a.broker.publishCA(a.info.der);
    if (a !== active) {
      await a.broker.revokeCA(published.ticket).catch(() => {});
      throw Error("看板已停止。");
    }
    a.ticket = published.ticket;
    return {
      certificate: await qr(published.url),
      until: published.expires * 1000,
    };
  }
  async function start(selection, ipad, managed = false, accessMode = "original", consent = false) {
    // 網卡清單可能已過期，啟動前重新取得介面並核對選項。確認位址後才建立該 IP 的 HTTPS 端點。
    if (restoring) throw Error("還原中，請稍候。");
    if (active) throw Error("請先停止目前看板。");
    const { rows, extraIP } = await networks(host());
    const row = selectedInterface(rows, selection);
    const { ip, name, bits } = row;
    const h = host(true);
    const ipOrigin = new URL(boardURL(ip)).origin;
    if (!simulate && !approved({ ...h, extraIP }, ipOrigin))
      throw Error("網路位址已變動，請重新偵測。");
    // 公網以班級邀請進入，內網才套用子網或單機限制。全班共用邀請，各瀏覽器仍須各自登入。
    if (!["original","invite","dynv6"].includes(accessMode) ||
        (row.restricted && accessMode !== "original") ||
        (accessMode === "dynv6" && (managed || simulate || !isLocalHost(h.id))))
      throw Error("請確認專屬模式、網卡與憑證選項。");
    const legacy = row.restricted ? null : restrict(row, ipad);
    if (accessMode === "dynv6") {
      if (row.hotspot) throw Error("專屬網址請選擇校內實體網卡。");
      const accepted = h.id + ":1.8";
      if (secret.read("lan-consent.bin")?.host !== accepted) {
        if (consent !== true) throw Error("請先閱讀並同意訂戶協議。");
        secret.write("lan-consent.bin", {host:accepted});
      }
    }
    const ipBroker = new Broker({ ...h, origin:ipOrigin });
    const lan = accessMode === "dynv6" ? await prepareLan({broker:ipBroker, ip, secret}) : null;
    const origin = lan?.info.origin ?? ipOrigin;
    const broker = lan ? new Broker({...h, origin}) : ipBroker;
    const classroom = row.restricted ? createClassroom(origin) :
      accessMode === "original" ? null :
        createClassroom(origin, { localIP:ip, legacy, single:!!ipad });
    const url = classroom?.url ?? boardURL(ip);
    const access = classroom ? { classroom, legacyBroker:lan ? ipBroker : undefined } : { allow: legacy };
    if (managed && (row.restricted || simulate))
      throw Error("180 天憑證只適用固定內網 IP。");
    // 同一 IP 的集中管理憑證與一般憑證分開保存，避免切換模式後沿用不同有效期的憑證。
    const file = (managed ? "mdm-tls-" : "tls-") + ip + ".bin";
    let material = secret.read(file),
      info;
    try {
      if (material) info = inspect(material, ip);
    } catch {}
    if (!info) {
      material = await issue(ip, managed);
      info = inspect(material, ip);
      secret.write(file, material);
    }
    const dual = lan && dualTLS(material,lan);
    const certFile = path.join(directory, info.name + ".cer");
    writeFileSync(certFile, new X509Certificate(material.ca).raw);
    if (!simulate && !connected(row)) throw Error("位址已變動，請重新偵測。");
    const root = dataDirectory(h);
    const drive = driveUI ? driveSettings(driveUI.resources, crypto) : {};
    if (driveUI) drive.driveOptions.restoreBackup = async input => {
      if (restoring || active?.app !== app) throw Error("教室已切換。");
      restoring = true;
      let stopped = false, restored = false;
      try {
        restored = await restoreClassroom(app, input, driveUI.confirm, async () => {
          if (active?.app !== app) throw Error("教室已切換。");
          await stop();
          stopped = true;
        });
        return restored;
      } finally {
        restoring = false;
        if (stopped) notify({ driveRestored: restored });
      }
    };
    const app = await startServer({
      ...drive,
      directory: root,
      dist: path.join(base, ".local/board/dist"),
      port: PORT,
      host: ip,
      tls: dual?.options ?? { cert: material.cert, key: material.key, minVersion: "TLSv1.2" },
      authOptions: {
        pilot: broker,
        workshop: true,
        ...access,
        onSignedIn: (provider) => notify({ provider, at: Date.now() }),
      },
    });
    try {
      // 監聽成功不代表能連線。用本次簽發的 CA 檢查實際 HTTPS 服務，再把網址與 QR 碼交給介面。
      const version = await checkHealth(ipOrigin, material.ca);
      if(lan){
        info = lan.info;
        try { await checkHealth(origin,undefined,{ip,fingerprint:info.fingerprint}); }
        catch { throw Error("專屬網址無法驗證，請確認網卡、DNS 及系統時間。請勿忽略憑證警告。"); }
      }
      const result = {
        origin,
        adapter: name,
        version,
        firstTeacher: app.pilot.roles.pending(),
        studentFrom: app.store.setting("schoolStudentFrom"),
        ip,
        url,
        board: await qr(url),
        name: info.name,
        fingerprint: info.fingerprint,
        expiry: info.expiry,
        code: app.store.board("").meta.joinCode,
        managed,
        limited: !row.restricted && !!ipad,
        publicTLS: !!lan, warning:lan?.warning,
        classroom: !!classroom,
        canExport: !simulate && !lan,
      };
      if (!simulate && !row.restricted)
        secret.write("mode.bin", { managed, accessMode, limitedIP: accessMode === "original" ? "" : ipad, preferred: { name, ip, bits } });
      let recheckAt = Date.now() + 120000;
      let nextRenewal = Date.now() + (lan?.warning ? 3600000 : 12*3600000);
      const legacyExpiry=inspect(material,ip).expiry;
      // 非同步檢查可能在重新啟動後才返回。停止前要確認 active.app 仍是當時檢查的實例。
      const watch = setInterval(async () => {
        let offline =
          (!simulate && !connected(row)) || Date.now() >= info.expiry || (!lan && Date.now() >= legacyExpiry);
        // 長時間授課不換班級邀請。只在驗證完整新鏈後替換未來連線的 SNI 憑證。
        if (!offline && lan && Date.now() >= nextRenewal && active?.app === app) {
          nextRenewal=Date.now()+12*3600000;
          try {
            const next = await prepareLan({broker:ipBroker,ip,secret});
            if(active?.app !== app) return;
            dual.replace(next);
            if (next.warning) nextRenewal=Date.now()+3600000;
            Object.assign(info,next.info);
            notify({lanCertificate:next.info,warning:next.warning});
          } catch {
            nextRenewal=Date.now()+3600000;
            if(active?.app === app) notify({warning:"專屬網址暫時無法更新，請檢查網路及憑證效期。"});
          }
        }
        if (
          !simulate &&
          !offline &&
          row.restricted &&
          Date.now() >= recheckAt
        ) {
          recheckAt = Date.now() + 120000;
          offline = (await broker.network().catch(() => null)) !== ip;
        }
        if (offline && active?.app === app) {
          void stop().catch(() => {});
          notify({ offline: true, restricted: row.restricted });
        }
      }, 5000);
      info.ip = ip;
      active = {
        app,
        driveActions: driveUI && desktopActions(app, driveUI.shell, driveUI.pickZip),
        info,
        broker,
        watch,
        certFile: lan ? null : certFile,
        ip,
        host: h,
        row,
        url,
        allow: access.allow ?? legacy,
      };
      Object.assign(result, inventory(h));
      // A new classroom starts locally even when the login service is offline.
      if (isLocalHost(h.id)) return { ...result, local: true };
      try {
        Object.assign(result, await renew());
      } catch {
        result.failed = true;
      }
      if (active?.app !== app) throw Error("網卡連線已變更，請重新偵測。");
      return result;
    } catch (e) {
      await app.close();
      throw e;
    }
  }
  function profile() {
    if (!active || active.info.publicTLS || !connected(active.row) || simulate)
      throw Error("請先啟動看板。");
    return exportProfile(directory, active);
  }
  function connectionURL() {
    if (
      !active ||
      Date.now() >= active.info.expiry ||
      (!simulate && !connected(active.row))
    )
      throw Error("看板尚未啟動或網卡已變動，請重新偵測。");
    return active.url;
  }
  return {
    connectionURL,
    async drive(command, email, arg, checksum) {
      if (!active?.driveActions) throw Error("請先啟動看板，再連接 Google Drive。");
      if (restoring && command !== "driveStatus") throw Error("正在還原，請稍候。");
      if (command !== "driveStatus") driveTasks++;
      try { return (await active.driveActions(command, email, arg, checksum)) ?? {}; }
      finally { if (command !== "driveStatus") driveTasks--; }
    },
    roles(command, data) {
      if (!active) throw Error("請先啟動看板，再管理登入身分。");
      const roles = active.app.pilot.roles;
      if (command === "roleList") return roles.status();
      if (command === "roleAssign") return roles.assign(data);
      if (command === "roleSchedule") return roles.schedule(data.mode, data.at);
      throw Error("無法使用此功能。");
    },
    running: () => !!active || restoring,
    async stopForUpdate() {
      if (restoring || driveTasks) throw Error("正在處理教材，請完成後再安裝更新。");
      const a = active;
      if (!a) return;
      try {
        await a.app.prepareUpdate();
        if (active !== a || restoring || driveTasks) throw Error("教室狀態已變更，請重新檢查更新。");
        await stop();
      } catch (error) {
        if (active === a) a.app.cancelUpdate();
        throw error;
      }
    },
    activeCertificate() {
      connectionURL();
      return active.info;
    },
    inventory,
    dataDirectory,
    start,
    scan,
    stop,
    renew,
    profile,
    certificate: () => active?.certFile,
  };
}
