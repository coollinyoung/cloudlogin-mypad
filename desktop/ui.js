// 看板服務與啟動器各自有狀態。切換左側頁面不代表停止主機，操作結果須以主程序回覆為準。
const $ = (id) => document.getElementById(id);
let snapshot,
  live = false,
  busy = false;
let choice,
  copyTimer,
  hasData = false,
  initialized = false;
const driveUI = createDrivePanel();
const pages = {
  Home: ["READY FOR YOUR CLASS", "登入，開始教學。"],
  Roles: ["CLASSROOM ACCESS", "登入身分", "設定授課教師、協同教師與學生的權限。"],
  Https: ["SECURE CLASSROOM", "確認看板的安全連線。", "每台 MyPad 使用獨立憑證，師生以 HTTPS 存取看板。"],
  Data: ["LOCAL & INDEPENDENT", "資料留在您的電腦", "SQLite 保存課程，附件與背景保存為本機檔案。"],
  Updates: ["READY WHEN YOU ARE", "更新，照您的步調。", "課程、附件、登入設定與 HTTPS 憑證繼續保留。"],
  Help: ["QUICK START", "安裝與使用說明", "第一次使用時，請先在教師電腦完成登入。"],
};
function navigate(id) {
  if (!pages[id]) return;
  for (const panel of document.querySelectorAll(".panel"))
    panel.hidden = panel.id !== id;
  for (const link of document.querySelectorAll("[data-panel]")) {
    if (link.dataset.panel === id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  $("eyebrow").textContent = pages[id][0];
  $("headline").textContent =
    id === "Home" && live ? "我的教學空間" : pages[id][1];
  $("school").hidden = id !== "Home";
  $("lead").hidden = id === "Home";
  $("lead").textContent = pages[id][2] || "";
  driveUI.view(id === "Data", live);
  window.scrollTo(0, 0);
}
for (const link of document.querySelectorAll("[data-panel],[data-go]"))
  link.onclick = () => {
    const id = link.dataset.panel || link.dataset.go;
    error("");
    notice();
    navigate(id);
    if (id === "Data") execute("inventory");
    if (id === "Roles" && live) execute("roleList");
  };
function inventory(data) {
  if (data.launcherVersion)
    $("installedVersion").textContent = $("version").textContent = "v" + data.launcherVersion;
  if (data.updatesDirectory) $("updatesDirectory").textContent = data.updatesDirectory;
  if ("dataDirectory" in data)
    $("dataDirectory").textContent =
      data.dataDirectory || "首次啟動看板後會顯示教室資料夾。";
  if (data.version) $("boardVersion").textContent = "v" + data.version;
  if ("hasData" in data) hasData = data.hasData;
  if ("boardCount" in data)
    $("count").textContent = $("saved").textContent = Number.isInteger(
      data.boardCount,
    )
      ? "本機已保存 " + data.boardCount + " 個看板"
      : "暫時無法讀取看板數量";
}
// 切換前有開啟教師瀏覽器才重開，僅供掃碼的看板維持原操作方式。
let switching = false, teacherBrowser;
const selectedRow = () =>
  snapshot?.rows.find(
    (r) =>
      r.ip === choice?.ip && r.name === choice.name && r.bits === choice.bits,
  );
function showNetworks(data) {
  // 重新偵測可能使上次選項失效。畫面選中項目必須對應實際可用的網卡，不能只比清單位置。
  const container = $("ip");
  container.replaceChildren();
  const previous = choice || data.preferred;
  choice =
    previous ||
    (data.rows.length === 1 && !data.rows[0].restricted
      ? data.rows[0]
      : undefined);
  if (selectedRow()?.restricted || selectedRow()?.hotspot) choice = undefined;
  const hint = $("selectionHint");
  const prompt = "請選擇可連上網際網路、學生也能連到的網卡（真實 IP 或虛擬 IP）。";
  hint.textContent =
    previous &&
    !selectedRow() &&
    !data.rows.some((r) => r.ip === previous.ip && r.restricted)
      ? "上次選用的網卡或 IP 已變更，請重新選擇。"
      : prompt;
  for (const row of data.rows) {
    const label = document.createElement("label"),
      radio = document.createElement("input"),
      text = document.createElement("span"),
      address = document.createElement("strong"),
      detail = document.createElement("small");
    label.className = "adapter";
    radio.type = "radio";
    radio.name = "adapter";
    radio.value = row.ip;
    radio.dataset.unavailable = String(!!(row.restricted || row.hotspot));
    radio.checked = selectedRow() === row;
    radio.addEventListener("change", () => {
      choice = row;
      resetStartup("等待啟動");
      hint.textContent = prompt;
      input();
      if (switching && !$("start").disabled) execute("start", "switch");
    });
    address.textContent = row.ip;
    detail.textContent = [
      row.hotspot || row.restricted ? "不支援，請選實體網卡" : row.publicAddress ? "真實 IP · 公網 IPv4" : "虛擬 IP · 私有 IPv4",
      row.bits ? "網段 /" + row.bits : "",
      !row.restricted &&
      row.ip === data.preferred?.ip &&
      row.name === data.preferred?.name
        ? "上次使用"
        : "",
    ]
      .filter(Boolean)
      .join(" · ");
    text.append(row.name, address, detail);
    label.append(radio, text);
    container.append(label);
  }
  const blocked = $("blocked");
  blocked.hidden = !data.blocked?.length;
  blocked.replaceChildren(
    ...(data.blocked || []).map((row) => {
      const text = document.createElement("div");
      text.textContent = [row.name, row.ip, row.reason].join(" · ");
      return text;
    }),
  );
}
function notice(message = "") {
  $("notice").hidden = !message;
  $("notice").textContent = message;
}
const stamp = (n) => new Date(n).toLocaleTimeString("zh-TW", { hour12: false });
function error(message) {
  $("error").hidden = !message;
  $("error").textContent = message || "";
}
// 以單調時鐘累計整次啟動。背景視窗的計時回呼可能延遲，不能靠次數計秒。
const diagnosis = createStartupDiagnostics("Windows 免啟用碼版",
  () => snapshot?.launcherVersion, text => navigator.clipboard.writeText(text));
let waitStart, waitTimer;
function updateWaitTime() {
  const seconds = Math.floor((window.performance.now() - waitStart) / 1000);
  $("waitTime").textContent = "已等待 " + seconds + " 秒";
}
function beginWait() {
  if (waitStart !== undefined) return;
  waitStart = window.performance.now();
  $("startup").dataset.phase = "working";
  $("waitTime").hidden = false;
  function tick() {
    updateWaitTime();
    waitTimer = setTimeout(tick, 1000);
  }
  tick();
}
function endWait(phase) {
  if (waitStart !== undefined) {
    clearTimeout(waitTimer);
    updateWaitTime();
    waitStart = undefined;
  }
  $("startup").dataset.phase = phase;
  $("cancelDNS").hidden = true;
}
// 離開上次啟動流程時，文字、燈號和計時必須一起重設。
function resetStartup(text, phase = "idle") {
  diagnosis.reset();
  endWait(phase);
  $("waitTime").hidden = true;
  $("waitTime").textContent = "";
  state(text);
}
function state(text) {
  $("startupText").textContent = text;
}
const startupText = {
  adapter: "確認實體網卡…",
  registration: "核對教師主機登記…",
  plan: "取得教室連線設定…",
  dns: "核對網路位址…",
  address: "更新專屬網址位址…",
  addressReconnect: "連線尚未建立，正在重新連線…",
  waiting: "等待 DNS 更新…",
  certificate: "檢查安全連線…",
  issue: "準備安全連線…",
  cleanup: "核對網域驗證紀錄…",
  service: "啟動看板服務…",
  verifyDNS: "再次確認 DNS 指向…",
  https: "測試 HTTPS 連線…",
  refused: "看板服務拒絕連線",
  timeout: "HTTPS 連線逾時",
};
const switchMessage = "換網卡重新連線，自動嘗試3次，可以按取消。第一次連接成功後，往後可加快速度，請耐心等待...";
let switchingConnection = false, switchingAddress = false, addressAttempt;
function showSwitch(stage, seconds) {
  const detail = stage === "addressReconnect"
    ? seconds + " 秒後進行第 " + addressAttempt + "／3 次連線"
    : "第 " + addressAttempt + "／3 次 · " + startupText[stage];
  state(switchMessage + "\n" + detail);
}
$("cancelDNS").onclick = async () => {
  if ($("switchText")) $("switchText").textContent = "正在取消等待…";
  $("cancelDNS").disabled = true;
  state("正在取消等待…");
  await window.pilot.call("cancelDNS");
};
function input() {
  roles.controls();
  updateButtons();
  const row = selectedRow();
  for (const radio of $("ip").querySelectorAll("input"))
    radio.disabled = busy || radio.dataset.unavailable === "true";
  const eligible = !!row && !row.hotspot && !row.restricted;
  $("mode").hidden = !eligible;
  $("singleDevice").hidden = !eligible;
  $("ipad").disabled = busy || !eligible;
  $("launch").disabled = $("start").disabled =
    busy || live || !eligible;
  $("padSave").disabled = $("padLoad").disabled = busy || !live;
  $("openData").disabled = busy || !hasData;
  $("openUpdateBackup").disabled = busy || !hasData;
}
function setup(data) {
  snapshot = data;
  inventory(data);
  $("school").textContent = data.school && !data.local
    ? [data.school, data.label].filter(Boolean).join(" · ")
    : "選擇連線網路，啟動後用 Google 或新北市教育帳號登入。";
  if (!initialized) {
    $("ipad").value = data.limitedIP || "";
    $("mode").open = !!data.limitedIP;
    initialized = true;
  }
  showNetworks(data);
  $("offline").hidden = !!data.rows.length;
  $("startup").dataset.phase = "idle";
  state(data.rows.length ? "等待啟動" : "等待網路");
  if (waitStart === undefined && !data.rows.some(r => !r.restricted && !r.hotspot))
    diagnosis.show("adapter", "failed");
  input();
}
function firstTeacher(pending) {
  // 全新教室會把授課權交給首位成功登入者。提醒教師先登入再分享入口，避免學生先取得授課權。
  $("firstTeacher").hidden = !pending;
  $("shareQr").hidden = $("shareLink").hidden = !!pending;
  $("roleFirst").hidden = !pending;
  if (pending) $("roleLive").hidden = true;
}
function view(on) {
  $("browserHint").hidden = true;
  firstTeacher(false);
  $("tlsLive").hidden = !on;
  $("needLive").hidden = on;
  live = on;
  // Browser handoff happens after the network selection panel has been hidden.
  if (on) $("live").prepend($("startupDiagnostics"));
  else $("startup").after($("startupDiagnostics"));
  roles.view(on);
  updateButtons();
  navigate("Home");
  $("setup").hidden = $("guide").hidden = on;
  $("stop").hidden = $("live").hidden = !on;
  if (!on) {
    snapshot = undefined;
    $("ip").replaceChildren();
    $("blocked").hidden = true;
    $("selectionHint").textContent = "";
    $("code").textContent = "";
    $("projection").close();
    $("projectQR").removeAttribute("src");
    $("projectCode").textContent = "";
    clearTimeout(copyTimer);
    $("copyUrl").textContent = "複製連線網址";
    $("connectionUrl").value = "";
    $("origin").textContent = $("network").textContent = "";
    $("trustState").textContent = "";
    $("board").removeAttribute("src");
  }
}
$("padSave").onclick = () => execute("openBoard", "save");
$("padLoad").onclick = () => execute("openBoard", "load");
// 停板通知可先於啟動或開瀏覽器的 IPC 回覆。舊命令不可再更新畫面或解鎖下一次啟動。
let commandId = 0;
function setBusy(pending) {
  busy = pending;
  for (const b of document.querySelectorAll("button:not(#drivePanel button, .backupGrid button),input,select:not(#drivePanel select)"))
    if (b.id !== "copyDiagnostics") b.disabled = pending;
  if (!pending) {
    $("cancelDNS").hidden = true;
    $("startup").append($("cancelDNS"));
    switchingConnection = switchingAddress = false;
    addressAttempt = undefined;
    $("switchStatus")?.remove();
    $("cancelDNS").textContent = "取消等待";
    input();
  }
}
async function execute(cmd, value) {
  if (busy) return;
  const id = ++commandId;
  const resuming = cmd === "start" && (value === "switch" || value === "automatic");
  const openAfterStart = cmd === "launch" || (resuming && !!teacherBrowser);
  const browser = resuming ? teacherBrowser : undefined;
  if (openAfterStart) cmd = "start";
  if (cmd === "start") {
    switching = false;
    diagnosis.start();
    beginWait();
    const previous = snapshot?.preferred, row = selectedRow();
    switchingAddress = !!(resuming || snapshot?.switchPending || (previous?.ip && row &&
      (previous.ip !== row.ip || (previous.name && previous.name !== row.name) ||
        (previous.bits != null && previous.bits !== row.bits))));
    if (switchingAddress) {
      addressAttempt = 1;
      showSwitch("adapter");
    } else state("正在啟動看板…");
  }
  if (cmd === "scan") resetStartup("偵測中…", "working");
  if (cmd === "stop") resetStartup("停止中…", "working");
  error("");
  notice();
  setBusy(true);
  if (switchingAddress) $("cancelDNS").hidden = $("cancelDNS").disabled = false;
  try {
    const invoke = async (action, ...args) => {
      const reply = await window.pilot.call(action, ...args);
      if (id !== commandId) throw Error("看板已停止。");
      if (reply.error) {
        if (action === "start" && (reply.error.includes("重新偵測") || !snapshot?.registered)) {
          setup(await invoke("scan"));
        }
        throw Error(reply.error);
      }
      return reply;
    };
    if (cmd === "openWorkshop" || cmd === "contactAuthor") return await invoke(cmd);
    if (cmd === "inventory") {
      inventory(await invoke("inventory"));
      return;
    }
    if (["roleList", "roleAssign", "roleSchedule"].includes(cmd)) {
      const result = await invoke(cmd, value);
      if (live) roles.render(result, cmd, value);
      return;
    }
    if (cmd === "openBoard") {
      $("browserHint").hidden = true;
      diagnosis.start("browser");
      const result = await invoke("openBoard", value);
      teacherBrowser = ["safari", "chrome"].includes(value) ? value : "default";
      if (diagnosis.result === "running") diagnosis.show("browser", "pending");
      return result;
    }
    const row = selectedRow();
    let r = cmd === "start"
      ? await invoke("start", value === "automatic" ? {...row, automatic:true} : row, $("ipad").value.trim(), false, "dynv6")
      : await invoke(cmd);
    if (cmd === "copyUrl") {
      clearTimeout(copyTimer);
      if (r.copied) {
        $("copyUrl").textContent = "已複製";
        copyTimer = setTimeout(() => {
          $("copyUrl").textContent = "複製連線網址";
        }, 2000);
      } else {
        $("connectionUrl").disabled = false;
        $("connectionUrl").focus();
        $("connectionUrl").select();
        notice("已選取看板網址，請按 Ctrl+C 複製。");
      }
    }
    if (cmd === "stop") {
      switching = value === "switch";
      const fromUpdates = !$("Updates").hidden;
      view(false);
      if (fromUpdates) navigate("Updates");
      r = await invoke("scan");
    }
    if (r.rows) setup(r);
    if (cmd === "scan" && value === "lost") {
      const next = r.rows.find(row => row.ip === r.reconnect?.ip &&
        row.name === r.reconnect.name && row.bits === r.reconnect.bits);
      if (next && !next.restricted && !next.hotspot) {
        choice = next;
        showNetworks(r);
        setBusy(false);
        return execute("start", "automatic");
      }
      resetStartup("已停止，請重新偵測網路", "error");
      diagnosis.show("adapter", "failed");
      switching = true;
    }
    if (switching && r.rows) {
      notice("看板已停止。選擇另一張網卡後會自動恢復連線。學生請重掃新 QR 碼。");
      $("ip").querySelector("input:checked, input")?.focus();
    }
    if (cmd === "start") {
      if (!r.publicTLS || !r.classroom) throw Error("未取得專屬網址，請重新啟動。");
      teacherBrowser = openAfterStart ? browser || "default" : undefined;
      view(true);
      firstTeacher(r.firstTeacher);
      roles.setTime(r.studentFrom);
      inventory(r);
      $("present").hidden = !!r.limited;
      $("projectCode").textContent = r.code;
      $("trustState").textContent = "專屬網址已驗證，無需安裝憑證。";
      if (r.warning) notice(r.warning);
      $("boardTitle").textContent = r.limited ? "單台 iPad 連線" : "全班掃碼登入";
      $("board").src = r.board;
      $("connectionUrl").value = r.url || "";
      $("name").textContent = r.name;
      $("origin").textContent = r.origin;
      $("fingerprint").textContent = r.fingerprint;
      $("valid").textContent =
        "有效至 " + new Date(r.expiry).toLocaleString("zh-TW");
      $("code").textContent = "班級代碼 " + r.code;
      $("network").textContent =
        "連線網卡　" +
        (r.adapter || row.name) +
        (r.limited ? "　專屬網址已驗證，限指定 iPad。" : "　專屬網址已驗證，請掃當次邀請碼。");
      $("google").textContent = $("ntpc").textContent = "尚未登入";
      if (openAfterStart) {
        state("開啟瀏覽器…");
        diagnosis.show("browser");
        await invoke("openBoard", browser === "default" ? undefined : browser);
        if (diagnosis.result === "running") diagnosis.show("browser", "pending");
      } else diagnosis.show("https", "ready");
      endWait("ready");
      state("看板運作中");
      if (resuming && !r.warning) notice("已恢復連線。教師請使用原帳號，學生請重掃本次 QR 碼。");
    }
  } catch (e) {
    if (id !== commandId) return;
    const message = e.message || "請稍後重試。";
    if (cmd === "start") {
      const cancelled = message.includes("取消");
      if (cancelled) diagnosis.show("waiting", "cancelled");
      else diagnosis.fail();
      endWait(live ? "ready" : cancelled ? "idle" : "error");
      state(live ? "看板運作中" : cancelled ? "已取消等待，可重新啟動" : "啟動未完成，請查看上方提示");
    } else if (cmd === "openBoard") {
      if (message.includes("取消")) diagnosis.show("browser", "cancelled");
      else diagnosis.fail();
    } else if (cmd === "scan" || cmd === "stop") {
      resetStartup(live ? "看板運作中" : "偵測未完成，請重新偵測", live ? "ready" : "error");
    }
    if (cmd === "scan") diagnosis.show("adapter", "failed");
    error(message);
    $("error").scrollIntoView({ block: "nearest" });
  } finally {
    if (id === commandId) setBusy(false);
  }
}
let updating = "",
  updateState = "idle";
function updateButtons() {
  // 下載、安裝及啟動看板會互相影響。新增更新狀態時要同步檢查每一個可點擊的動作。
  const pending = !!updating,
    ready = updateState === "ready";
  $("dataCheck").disabled = busy || pending;
  $("updateCheck").disabled = busy || pending;
  $("updateCheck").classList.toggle(
    "secondary",
    ready || updateState === "available",
  );
  $("updateDownload").hidden = updateState !== "available" || pending;
  $("updateInstall").hidden = !ready || pending;
  $("updateInstall").disabled = busy;
  $("updateCancel").hidden = !["updateCheck", "updateDownload"].includes(
    updating,
  );
  $("updateBar").hidden = updating !== "updateDownload";
  $("updateHint").textContent = live
    ? "看板運作中。建議課後先匯出完整備份 ZIP，確認安裝後會自動停止看板及全班連線。"
    : "請先核對本機備份。按「安裝更新」並確認後，啟動器才會關閉並開啟安裝程式。";
}
function updateMessage(message, result = "") {
  $("updateStatus").textContent = message;
  $("updateStatus").dataset.result = result;
}
async function update(cmd) {
  if (busy || updating) return;
  updating = cmd;
  if (cmd === "updateCheck") {
    updateState = "idle";
    $("latestVersion").textContent = "檢查中…";
    updateMessage("正在檢查 MyPad 最新版本…");
  } else if (cmd === "updateDownload") {
    $("updateBar").value = 0;
    updateMessage("正在下載更新…");
  } else updateMessage("等待確認安裝…");
  updateButtons();
  try {
    const r = await window.pilot.call(cmd);
    if (r.error) throw Error(r.error);
    if (r.state === "cancelled") {
      if (cmd === "updateCheck") $("latestVersion").textContent = "尚未檢查";
      updateMessage(
        cmd === "updateCheck" ? "已取消檢查。" : "已取消下載，可重新下載。",
      );
      return;
    }
    updateState = r.state;
    $("latestVersion").textContent = r.version ? "v" + r.version : "尚未發布";
    updateMessage(
      {
        current: "目前已是最新正式版。",
        empty:
          "目前沒有可下載的 MyPad 安裝檔。可繼續使用目前版本，或稍後重新檢查。",
        available:
          "有新版 v" + r.version + " 可下載，約 " +
          Math.ceil(r.size / 1048576) +
          " MB。下載完成後會自動核對檔案。",
        ready: "已下載並核對 SHA-256，請在課後安裝 v" + r.version + "。",
        installing: "正在開啟 Windows 安裝程式…",
      }[r.state],
      r.state,
    );
  } catch (e) {
    if (cmd === "updateCheck") $("latestVersion").textContent = "無法確認";
    if (cmd === "updateInstall") updateState = "idle";
    updateMessage(e.message || "操作未完成，請重新檢查更新。", "error");
  } finally {
    updating = "";
    updateButtons();
  }
}
function showUpdates() {
  if (busy || $("confirm").open || $("projection").open) return;
  notice();
  error("");
  navigate("Updates");
  update("updateCheck");
}
$("dataCheck").onclick = showUpdates;
for (const cmd of ["updateCheck", "updateDownload", "updateInstall"])
  $(cmd).onclick = () => update(cmd);
$("updateCancel").onclick = () => window.pilot.call("updateCancel");
window.pilot.change((m) => {
  if (busy && Number.isInteger(m.attempt) && Number.isInteger(m.total)) {
    if (m.total === 3) {
      switchingConnection = true;
      const text = switchMessage + "（第 " + m.attempt + "／3 次）";
      if (live) {
        if (!$("switchStatus")) {
          const box = document.createElement("div");
          box.id = "switchStatus";
          box.className = "connection-status";
          const label = document.createElement("span");
          label.id = "switchText";
          label.className = "phase";
          label.setAttribute("role", "status");
          box.append(label, $("cancelDNS"));
          $("live").prepend(box);
        }
        $("switchText").textContent = text;
      } else {
        $("startup").dataset.phase = "waiting";
        state(text);
      }
      $("cancelDNS").hidden = false;
      $("cancelDNS").disabled = false;
      return;
    }
    const label = m.confirming ? "換卡後再次確認連線" : "正在重試 DNS 與 HTTPS";
    const text = label + "（第 " + m.attempt + "／" + m.total + " 次）";
    if (live) $("startupDiagnostics").append($("cancelDNS"));
    else state(text);
    $("cancelDNS").textContent = live ? text + " · 取消等待" : "取消等待";
    $("cancelDNS").hidden = false;
    $("cancelDNS").disabled = false;
  }
  if (waitStart !== undefined && !live && diagnosis.knows(m.startup)) {
    diagnosis.show(m.startup);
    if (switchingConnection && ["verifyDNS", "https"].includes(m.startup)) return;
    if (!Object.hasOwn(startupText, m.startup)) return;
    const waiting = m.startup === "waiting" || m.startup === "addressReconnect";
    $("startup").dataset.phase = waiting ? "waiting" : "working";
    if (typeof m.switched === "boolean") switchingAddress = m.switched;
    const showingSwitch = switchingAddress &&
      ["adapter","registration","plan","dns","address","addressReconnect","waiting"].includes(m.startup);
    if (showingSwitch) {
      if (snapshot && m.startup === "address") snapshot.switchPending = true;
      addressAttempt = m.addressAttempt ?? addressAttempt ?? 1;
      showSwitch(m.startup, m.seconds);
    } else {
      state(m.startup === "waiting" && Number.isFinite(m.seconds)
        ? "等待 DNS 更新… 最多再等 " + m.seconds + " 秒"
        : startupText[m.startup]);
    }
    const cancellable = m.cancellable ?? (waiting || showingSwitch);
    $("cancelDNS").hidden = $("cancelDNS").disabled = !cancellable;
  }
  if (live && busy && m.openingStage && diagnosis.result === "running")
    diagnosis.show(m.openingStage);
  if (live && typeof m.browserConnected === "boolean") {
    $("browserHint").hidden = m.browserConnected;
    diagnosis.browser(m.browserConnected);
  }
  if(m.warning) notice(m.warning);
  if(m.lanCertificate && live){
    $("fingerprint").textContent=m.lanCertificate.fingerprint;
    $("valid").textContent="有效至 "+new Date(m.lanCertificate.expiry).toLocaleString("zh-TW");
  }
  if (typeof m.driveRestored === "boolean") {
    view(false);
    execute("scan").then(() => {
      if (m.driveRestored) notice("已還原教材，原教室另存保留。請啟動看板並重新登入。");
      else error("還原失敗，請檢查原教室資料夾。");
    });
    return;
  }
  if (typeof m.updateProgress === "number" && updating === "updateDownload") {
    $("updateBar").value = m.updateProgress;
    updateMessage(
      m.updateProgress === 100
        ? "正在核對安裝檔…"
        : "已下載 " + m.updateProgress + "%",
    );
    return;
  }
  if (m.updateStopped) {
    view(false);
    resetStartup("已停止");
    input();
    navigate("Updates");
    return;
  }
  if (m.offline) {
    const recover = m.adapterLost && live && !busy && !m.restricted;
    switching = false;
    ++commandId;
    view(false);
    setBusy(false);
    notice();
    resetStartup("已停止，請重新偵測網路", "error");
    if (recover) {
      $("confirm").close();
      void execute("scan", "lost");
      return;
    }
    error(
      m.restricted
        ? "公網授權、網路或憑證無法核對，看板已停止，請重新偵測。"
        : "網路或憑證已變更，看板已停止，請重新偵測。",
    );
    return;
  }
  if (["ntpc", "google"].includes(m.provider)) {
    if (live && !$("firstTeacher").hidden) {
      firstTeacher(false);
      notice(
        "授課教師已就緒。學員掃碼前，可到「登入身分」設定新登入一律為學生。",
      );
    }
    roles.signedIn();
    $(m.provider).textContent = "已登入 " + stamp(m.at);
  }
});
for (const cmd of [
  "scan",
  "launch",
  "openBoard",
  "inventory",
  "openData",
  "openUpdateBackup",
  "updateFolder",
  "openWorkshop",
  "start",
  "stop",
  "copyUrl",
])
  $(cmd).onclick = () => execute(cmd);
document.querySelector(".maker-credit a").onclick = (event) => {
  event.preventDefault();
  execute("contactAuthor");
};
$("present").onclick = () => {
  if (!live || busy || !$("firstTeacher").hidden) return;
  $("projectQR").src = $("board").src;
  $("projection").showModal();
};
$("switchAdapter").onclick = () => {
  const dialog = $("confirm");
  $("confirmTitle").textContent = "切換連線網卡";
  $("confirmBody").textContent =
    "切換會中斷目前連線。選擇另一張網卡後將自動驗證並恢復看板，學生須重掃新 QR 碼。";
  $("confirmYes").textContent = "停止並選擇網卡";
  dialog.returnValue = "";
  dialog.onclose = () => {
    if (dialog.returnValue === "yes") execute("stop", "switch");
  };
  dialog.showModal();
};
$("ipad").oninput = input;
const roles = createRolePanel($, execute, error);
setInterval(() => {
  if (live) {
    roles.tick();
  }
}, 1000);
execute("scan");


// 這個入口不會註冊網址、改寫 DNS 或啟動教室。
if (document.getElementById('startup')?.after) {
  const bar=document.createElement('div'),run=document.createElement('button'),copy=document.createElement('button');
  const output=document.createElement('p');
  run.type=copy.type='button';run.className=copy.className='secondary small';
  run.id='classHealth';run.textContent='上課前檢查';copy.textContent='複製檢查結果';
  output.style.whiteSpace='pre-line';output.setAttribute('role','status');
  copy.hidden=output.hidden=true;bar.append(run,copy,output);$('startup').after(bar);
  run.onclick=async()=>{
    run.disabled=true;output.hidden=false;copy.hidden=true;
    output.textContent='正在檢查網卡、DNS、憑證與備份…';
    try{
      const info=await window.pilot.call('classHealth');
      if(!info||info.error)throw Error();
      const age=Date.now()-info.last;
      const phase=diagnosis.stage;
      const dns={ready:'指向教室',mixed:'部分仍未同步',old:'尚未指向目前網卡',slow:'解析失敗或逾時，請核對校園 DNS',unknown:'啟動後核對'};
      const https={ready:'憑證及連線有效',refused:'主機拒絕連線',invalid:'無法核實憑證或連線中斷',slow:'連線逾時，可能有校網限制',unknown:'尚未執行'};
      const result=['教師主機 · '+(info.host?'已啟動':'尚未確認啟動'),
        '網卡與 IP · '+(info.adapter?'已偵測':'請重新偵測'),
        '專屬網址與 DNS · '+(dns[info.dns]||'未確認'),
        'HTTPS · '+(https[info.tls]||'未確認'),
        '教師瀏覽器 · '+(info.host&&diagnosis.result==='connected'?'已連線':'尚未確認'),
        '學生端 · 請在另一台裝置掃班級 QR 碼確認',
        '磁碟 · '+(Number.isFinite(info.free)?(info.free<1024?'空間偏低，':'')+'剩餘 '+info.free+' MB':'未確認'),
        '最近本機整機 ZIP · '+(info.last?(age>604800000?'超過 7 天 · ':'')+new Date(info.last).toLocaleString('zh-TW'):'未找到'),
        '軟體版本 · '+(snapshot?.launcherVersion||'未確認')];
      if(phase==='refused')result.push('上次診斷 · 主機拒絕連線');
      if(['dnsDifferent','dnsMixed','dnsEmpty','waiting','addressReconnect'].includes(phase))
        result.push('DNS 同步與重試倒數請看上方連線狀態。');
      let versionCheck='無法確認，請在軟體更新再次檢查';
      output.textContent=result.join('\n')+'\n正在查詢正式版，不會下載安裝檔。';
      try{
        if(!$('updateCheck').disabled)await update('updateCheck');
        if(updateState==='current')versionCheck='已是最新正式版';
        else if(['ready','available'].includes(updateState))versionCheck='可更新至 '+$('latestVersion').textContent;
      }catch{}
      result.push('更新檢查 · '+versionCheck);
      output.textContent=result.join('\n');copy.hidden=false;copy.textContent='複製去識別結果';
    }catch{output.textContent='檢查未完成，請稍後重試。';}finally{run.disabled=false;}
  };
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(output.textContent);copy.textContent='已複製';}catch{copy.textContent='請選取檢查結果手動複製';}
  };
}
