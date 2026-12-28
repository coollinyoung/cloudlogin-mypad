import { networkInterfaces } from "node:os";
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
import { randomBytes } from "node:crypto";
import { get } from "node:https";
import { verifyConnection } from "../pilot/connection-retry.mjs";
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
import { boardURL, approved, PORT, classroomPublic, privateIP } from "../pilot/address.mjs";
import { requireDedicated, publicTLS, publicClassroom } from "./public-https.mjs";
import { prepareLan, addressMatches } from "./lan-https.mjs";
import { issue, inspect } from "./tls.mjs";
import {
  discover,
  restrict,
  connected,
  selectedInterface,
} from "./interfaces.mjs";
import { shareCertificate } from "./local-certificate.mjs";
import { classroomHost, classroomConnection, classroomLogin } from "./registration.mjs";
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
export async function checkHealth(origin, ca, expected, signal) {
  return new Promise((resolve, reject) => {
    const req = get(
      origin + "/health",
      { ca, agent: false, rejectUnauthorized: true,
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(4000)]) : AbortSignal.timeout(4000),
        // 解析結果已逐一核對。連線期間不再查第二次 DNS；仍以專屬名稱進行 TLS 及 Host 驗證。
        ...(expected ? { family:4, lookup: (_name, _opts, done) => done(null, expected.ip, 4) } : {}),
      },
      (res) => {
        res.on("error", reject);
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
            if (res.statusCode !== 200 || !v.ok || v.version !== releaseVersion) throw Error();
            resolve(v.version);
          } catch {
            reject(Error("看板健康檢查失敗。"));
          }
        });
      },
    );
    req.on("error", reject);
  });
}

// 系統剛切換網址時可能短暫拒絕連線。只有暫時性失敗可以重試，
// 信任鏈、指紋、版本或回應內容錯誤一律停止。
export async function readyClassroom(info, ip, {matches = addressMatches, probe = checkHealth, ...options} = {}) {
  return verifyConnection(info, ip, {
    ...options, matches,
    probe: signal => probe(info.origin, undefined, {ip, fingerprint:info.fingerprint}, signal),
  });
}
// 僅在本次執行記住已成功開板的實體網卡，硬體位址不送到畫面或診斷。
function hardware(row, adapters) {
  const mac = adapters[row.name]?.find(n => !n.internal && n.address === row.ip && n.cidr === row.ip + "/" + row.bits)?.mac;
  return mac && mac !== "00:00:00:00:00:00" ? mac : undefined;
}
export function replacement(rows, previous, verified, adapters = networkInterfaces()) {
  if (!previous || rows.some(row => row.ip === previous.ip)) return;
  const matches = rows.filter(row => {
    const saved = verified.get(row.ip);
    return !row.hotspot && !row.restricted && saved?.mac && saved.name === row.name &&
      saved.bits === row.bits && hardware(row, adapters) === saved.mac;
  });
  if (matches.length === 1) return matches[0];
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
  let active = null, restoring = false, driveTasks = 0, pendingDNS;
  const verified = new Map();
  let closing, lostAdapter, classroomName, dnsRetry;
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
      : discover();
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
    if (closing) await closing;
    const h = host();
    const settings = secret.read("mode.bin");
    const { rows, blocked } = await networks(h);
    return {
      ...inventory(h),
      registered: !!h,
      school: schoolDisplay(h?.school),
      label: roomDisplay(h?.label),
      local: !h || isLocalHost(h.id),
      managed: false,
      accessMode: "dynv6",
      limitedIP: settings?.limitedIP || "",
      preferred: settings?.preferred,
      switchPending: !simulate && !!secret.read("lan-switch.bin")?.pending,
      reconnect: replacement(rows, lostAdapter, verified),
      blocked,
      rows,
    };
  }
  async function checkConnection(info, ip, options) {
    const controller = pendingDNS = new AbortController();
    try {
      return await readyClassroom(info, ip, {
        ...options, signal:controller.signal,
        onRetry: (attempt, total, confirming) => notify({attempt, total, confirming}),
      });
    } finally {
      if (pendingDNS === controller) pendingDNS = undefined;
    }
  }
  async function stop() {
    pendingDNS?.abort();
    dnsRetry = undefined;
    lostAdapter = undefined;
    const a = active;
    if (!a) return;
    active = null;
    clearInterval(a.watch);
    clearTimeout(a.browserTimer);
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
  // 讓首次網卡偵測及登記期間的取消也能阻止後續位址更新。
  async function start(...args) {
    const controller = pendingDNS = new AbortController();
    try {
      return await startOnAdapter(controller, ...args);
    } finally {
      if (pendingDNS === controller) pendingDNS = undefined;
    }
  }
  async function startOnAdapter(controller, selection, ipad, managed = false, accessMode = simulate ? "original" : undefined) {
    // 網卡清單可能已過期，啟動前重新取得介面並核對選項。確認位址後才建立該 IP 的 HTTPS 端點。
    if (closing) await closing;
    if (restoring) throw Error("還原中，請稍候。");
    if (active) throw Error("請先停止目前看板。");
    const previousRetry = dnsRetry;
    dnsRetry = undefined;
    const progress = (stage, seconds) => {
      if (!simulate) notify({startup:stage, seconds});
    };
    progress("adapter");
    const { rows, extraIP } = await networks(host());
    if (controller.signal.aborted) throw Error("已取消等待。");
    const row = selectedInterface(rows, selection);
    // 自動換卡也要重新偵測，不能以過期的清單、索引或同 IP 的另一張卡啟動。
    const previous = lostAdapter;
    lostAdapter = undefined;
    if (selection.automatic && replacement(rows, previous, verified) !== row)
      throw Error("可用網卡已變更，請重新偵測並選擇網卡。");
    const { ip, name, bits } = row;
    const mac = !simulate && hardware(row, networkInterfaces());
    const presentOnAdapter = () => connected(row) && (!mac || hardware(row, networkInterfaces()) === mac);
    // 自測只能使用回送位址，正式教室一律使用專屬網址。
    if (simulate) {
      if (ip !== "127.0.0.1" || accessMode !== "original" || managed)
        throw Error("自測限本機回送位址。");
    } else {
      const current = host();
      requireDedicated(accessMode, managed, row, !current || current.desktop === true);
    }
    const h = host(true);
    const ipOrigin = new URL(boardURL(ip)).origin;
    if (!simulate && !row.publicAddress && !approved({ ...h, extraIP }, ipOrigin))
      throw Error("網路位址已變動，請重新偵測。");
    if (row.publicAddress && ipad && (ipad === ip || !(privateIP(ipad) || classroomPublic(ipad))))
      throw Error("請核對指定 iPad 的 IPv4 位址。");
    // 公網一律走當次班級邀請，單台限定仍只接受教師及指定裝置。
    const legacy = row.publicAddress ? remote => remote === ip || (!!ipad && remote === ipad)
      : row.restricted ? null : restrict(row, ipad);
    // 專屬網址由部署方統一管理，不替個別教師建立同意紀錄。
    progress("registration");
    const connection = simulate ? h : await classroomConnection(h, secret);
    const ipBroker = new Broker({ ...connection, origin:ipOrigin });
    const preferred = !simulate && secret.read("mode.bin")?.preferred;
    const previousIP = preferred?.ip;
    const switched = !simulate && !!(selection.automatic || secret.read("lan-switch.bin")?.pending ||
      (previousIP && (previousIP !== ip || (preferred.name && preferred.name !== name) ||
        (preferred.bits != null && preferred.bits !== bits))));
    let lan = null;
    if (!simulate && !presentOnAdapter()) {
      progress("adapter");
      throw Error("網卡已變動，請重新偵測。");
    }
    if (!simulate) {
      if (controller.signal.aborted) throw Error("已取消等待。");
      // 僅限這台主機、同一實體網卡和同一個已獲確認的私人位址。每次嘗試先消耗舊狀態。
      const canResume = previousRetry && previousRetry.host === h.id && previousRetry.mac === mac &&
        previousRetry.ip === ip && previousRetry.name === name && previousRetry.bits === bits &&
        performance.now() < previousRetry.until;
      const retry = !selection.automatic && mac && privateIP(ip) ? {
        resume: canResume ? previousRetry.domain : undefined,
        remember(domain) {
          dnsRetry = {domain, host:h.id, mac, ip, name, bits, until:performance.now() + 120000};
        },
      } : undefined;
      try {
        lan = await prepareLan({
          broker:ipBroker, ip, secret, signal:controller.signal,
          previousIP, switched,
          expectedName:classroomName || retry?.resume,
          retry, sameAdapter: mac ? presentOnAdapter : undefined,
          progress(stage, seconds, addressAttempt) {
            if (controller.signal.aborted) return;
            const cancellable = stage === "waiting" || stage === "addressReconnect" ||
              (switched && ["plan", "dns", "address"].includes(stage));
            pendingDNS = cancellable ? controller : undefined;
            notify({startup:stage, seconds, switched, addressAttempt, cancellable});
          },
        });
      } finally {
        pendingDNS = undefined;
      }
    }
    const transport = simulate ? null : publicTLS(lan);
    const origin = simulate ? ipOrigin : lan.info.origin;
    const broker = simulate ? ipBroker : classroomLogin(h, connection, origin);
    const classroom = simulate
      ? (row.restricted ? createClassroom(origin) : null)
      : publicClassroom(createClassroom(origin, {localIP:ip, legacy, single:!!ipad}),lan.info, () => {
          if (active?.url !== url) return;
          clearTimeout(active.browserTimer);
          active.switched = false;
          notify({browserConnected:true});
        });
    const url = classroom?.url ?? boardURL(ip);
    const access = classroom ? {classroom, dedicated:!simulate} : {allow:legacy};
    let info = lan?.info, fixture;
    if (simulate) {
      fixture = secret.read("loopback-test.bin");
      if (!fixture) {
        fixture = await issue(ip);
        secret.write("loopback-test.bin", fixture);
      }
      info = {...inspect(fixture, ip), serverCert:fixture.cert, simulated:true};
    }
    if (!simulate && !presentOnAdapter()) {
      progress("adapter");
      throw Error("位址已變動，請重新偵測。");
    }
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
    progress("service");
    const app = await startServer({
      ...drive,
      directory: root,
      dist: path.join(base, ".local/board/dist"),
      port: PORT,
      host: ip,
      tls: simulate ? {cert:fixture.cert, key:fixture.key, minVersion:"TLSv1.2"} : transport.options,
      authOptions: {
        pilot: broker,
        workshop: true,
        ...access,
        onSignedIn: (provider) => notify({ provider, at: Date.now() }),
      },
    });
    try {
      let version;
      if (simulate) version = await checkHealth(ipOrigin, fixture.ca);
      else {
        version = await checkConnection(info, ip, {
          progress, valid:presentOnAdapter,
          switched,
        });
        const present = presentOnAdapter();
        if (!present || Date.now() >= info.expiry) {
          progress(present ? "certificate" : "adapter");
          throw Error("網卡或公開憑證已變動，請重新偵測。");
        }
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
      if (!simulate && (!presentOnAdapter() || Date.now() >= info.expiry)) {
        progress(Date.now() >= info.expiry ? "certificate" : "adapter");
        throw Error("網卡或公開憑證已變動，請重新偵測。");
      }
      if (!simulate && !row.restricted) {
        secret.write("mode.bin", { managed, accessMode, limitedIP: accessMode === "original" ? "" : ipad, preferred: { name, ip, bits } });
        if (secret.read("lan-switch.bin")?.pending) secret.write("lan-switch.bin", null);
      }
      // The public listener has no raw-IP endpoint.
      let nextRenewal = Date.now() + (lan?.warning ? 3600000 : 12*3600000);
      // 非同步檢查可能在重新啟動後才返回。停止前要確認 active.app 仍是當時檢查的實例。
      const watch = setInterval(async () => {
        let offline =
          (!simulate && !presentOnAdapter()) || Date.now() >= info.expiry;
        // 長時間授課不換班級邀請。只在驗證完整新鏈後替換未來連線的 SNI 憑證。
        if (!offline && lan && Date.now() >= nextRenewal && active?.app === app) {
          nextRenewal=Date.now()+12*3600000;
          try {
            if (!isLocalHost(h.id)) await new Broker(h).network();
            if (active?.app !== app) return;
            const next = await prepareLan({broker:ipBroker,ip,secret,expectedName:classroomName});
            if(active?.app !== app) return;
            transport.replace(next);
            if (next.warning) nextRenewal=Date.now()+3600000;
            Object.assign(info,next.info);
            notify({lanCertificate:next.info,warning:next.warning});
          } catch {
            nextRenewal=Date.now()+3600000;
            if(active?.app === app) notify({warning:"專屬網址暫時無法更新，請檢查網路及憑證效期。"});
          }
        }
        if (Date.now() >= info.expiry) offline = true;
        if (offline && active?.app === app) {
          // 先清除舊邀請，再等舊服務完全關閉。不因憑證到期或還原而換卡。
          const adapterLost = !simulate && !restoring && !driveTasks && !!lan &&
            info.expiry > Date.now() && !presentOnAdapter();
          closing = stop();
          if (adapterLost) lostAdapter = row;
          closing.catch(() => { lostAdapter = undefined; }).finally(() => { closing = undefined; });
          notify({ offline: true, restricted: row.restricted, adapterLost });
        }
      }, 5000);
      info.ip = ip;
      if (lan && !simulate) {
        classroomName = info.name;
        if (mac) verified.set(ip, {name, bits, mac});
        else verified.delete(ip);
      }
      active = {
        app, presentOnAdapter, switched,
        driveActions: driveUI && desktopActions(app, driveUI.shell, driveUI.pickZip),
        info,
        broker,
        watch,
        certFile: null,
        ip,
        host: h,
        row,
        url,
        allow: access.allow ?? legacy,
      };
      Object.assign(result, inventory(h));
      // A new classroom starts locally even when the login service is offline.
      if (!simulate || isLocalHost(h.id)) return { ...result, local: true };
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
    cancelDNS() { pendingDNS?.abort(); },
    async beforeOpen() {
      const a = active;
      if (!a?.info.publicTLS) throw Error("請先啟動專屬網址。");
      clearTimeout(a.browserTimer);
      const progress = stage => {
        if (a === active) notify({openingStage: stage});
      };
      await checkConnection(a.info, a.ip, {
        switched:a.switched,
        progress, valid:() => a === active && a.presentOnAdapter(),
      });
      progress("browser");
      if (a !== active || a.url !== connectionURL()) throw Error("連線已變更，請重新啟動看板。");
      // 作業系統接受網址不代表 Chrome 已連上。只提示重開，避免自動開出重複分頁。
      a.browserTimer = setTimeout(() => {
        if (a === active) notify({browserConnected:false});
      }, a.switched ? 40000 : 8000);
      return () => clearTimeout(a.browserTimer);
    },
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
