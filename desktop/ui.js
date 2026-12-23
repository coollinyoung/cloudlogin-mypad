// 看板服務與啟動器各自有狀態。切換左側頁面不代表停止主機，操作結果須以主程序回覆為準。
const $ = (id) => document.getElementById(id);
let snapshot,
  until,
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
    if (id === "Https" && live) execute("checkTrust");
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
  if (selectedRow()?.restricted) choice = undefined;
  const hint = $("selectionHint");
  const prompt =
    "在家備課可直接使用目前的網路。學生加入時，請選擇學生裝置能連到的網卡。";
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
    radio.checked = selectedRow() === row;
    radio.addEventListener("change", () => {
      choice = row;
      hint.textContent = prompt;
      input();
    });
    address.textContent = row.ip;
    detail.textContent = [
      row.restricted
        ? "已核准公網 IP · 全班掃碼"
        : row.hotspot
          ? "行動熱點"
          : "區域網路",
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
function state(text) {
  $("state").textContent = text;
  $("state").classList.toggle("on", live);
}
function input() {
  roles.controls();
  updateButtons();
  const selected = selectedRow();
  const local = !!selected && !selected.restricted;
  $("classMode").hidden = !selected?.restricted;
  $("accessChoice").hidden = !local;
  const eligible = local && !selected.hotspot && snapshot?.local !== false;
  const option = $("accessMode").querySelector('[value="dynv6"]');
  option.disabled = !eligible;
  if (local && !eligible && $("accessMode").value === "dynv6") $("accessMode").value = "original";
  const trial = local && $("accessMode").value === "dynv6";
  $("accessMode").disabled = !local || busy;
  $("enrollment").hidden = !trial || snapshot?.lanAccepted || live;
  $("lanConsent").disabled = busy || live || !trial;
  $("legacyHint").hidden = $("managed").parentElement.hidden = trial;
  $("singleDevice").hidden = !local;
  $("ipad").disabled = busy || !local;
  $("mode").hidden = !local;
  $("managed").disabled = busy || trial || !!selected?.restricted;
  $("launch").disabled = $("start").disabled =
    live || busy || !selected || (trial && !snapshot?.lanAccepted && !$("lanConsent").checked);
  $("padSave").disabled = $("padLoad").disabled = busy || !live;
  $("openData").disabled = busy || !hasData;
  $("openUpdateBackup").disabled = busy || !hasData;
  $("scope").textContent = !selected
    ? ""
    : selected.restricted
      ? "公網模式免填學生 IP。停止看板後連結失效。14 天憑證可集中派送。"
      : $("ipad").value.trim()
        ? "僅限教師主機與指定的 iPad。"
        : $("accessMode").value !== "original"
          ? "限校網可達的裝置。跨網段請掃當次邀請碼，重啟後須重掃。"
          : "全班共用同一個看板碼，限本機及相同子網，最多開放 /24。";
  if (trial) $("scope").textContent += " 自動配發本機專屬網址，公開 DNS 會記錄隨機名稱與內網 IP。教材留在本機。首次簽發需稍候，之後會自動續期。";
}
function setup(data) {
  snapshot = data;
  inventory(data);
  $("school").textContent = data.school && !data.local
    ? [data.school, data.label].filter(Boolean).join(" · ")
    : "選擇連線網路，啟動後用 Google 或新北市教育帳號登入。";
  if (!initialized) {
    $("accessMode").value = data.accessMode || "original";
    $("managed").checked = !!data.managed;
    $("ipad").value = data.limitedIP || "";
    $("mode").open = !!data.managed || !!data.limitedIP;
    initialized = true;
  }
  showNetworks(data);
  $("offline").hidden = !!data.rows.length;
  state(data.rows.length ? "等待啟動" : "等待網路");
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
  firstTeacher(false);
  $("tlsLive").hidden = !on;
  $("needLive").hidden = on;
  live = on;
  roles.view(on);
  updateButtons();
  navigate("Home");
  $("setup").hidden = $("guide").hidden = on;
  $("stop").hidden = $("live").hidden = !on;
  if (!on) {
    $("projection").close();
    $("projectQR").removeAttribute("src");
    $("projectCode").textContent = "";
    until = 0;
    clearTimeout(copyTimer);
    $("copyUrl").textContent = "複製連線網址";
    $("connectionUrl").value = "";
    $("origin").textContent = $("network").textContent = "";
    $("trustState").textContent = "";
    for (const id of ["cert", "board"]) $(id).removeAttribute("src");
  }
}
function tick() {
  const n = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  $("expires").textContent = n
    ? "下載碼剩餘 " +
      Math.floor(n / 60) +
      " 分 " +
      String(n % 60).padStart(2, "0") +
      " 秒"
    : $("localCert").hidden ? "請更新下載碼或使用公開憑證檔" : "可按「產生下載碼」取得公開憑證";
  $("refresh").textContent = n || $("localCert").hidden ? "更新下載碼" : "產生下載碼";
  $("cert").hidden = !n;
  $("certMissing").hidden = !!n;
}
function applyCertificate(r) {
  until = r.until || 0;
  if (r.certificate) $("cert").src = r.certificate;
  tick();
  if (r.failed)
    error(
      "暫時無法產生憑證下載碼。請按「更新下載碼」重試，或選「顯示憑證檔」。",
    );
}
$("padSave").onclick = () => execute("openBoard", "save");
$("padLoad").onclick = () => execute("openBoard", "load");
async function execute(cmd, value) {
  // 集中處理等待中的操作與錯誤復原。新增早退分支時要確認按鈕在失敗後仍可操作。
  if (busy) return;
  busy = true;
  const openAfterStart = cmd === "launch";
  if (openAfterStart) cmd = "start";
  error("");
  notice();
  state(
    {
      scan: "偵測中…",
      start: $("accessMode").value === "dynv6" ? "核對專屬網址與憑證，首次簽發請稍候…" : "準備 HTTPS…",
      stop: "停止中…",
      refresh: "更新下載碼…",
      openBoard: "開啟瀏覽器…",
      checkTrust: "核對憑證…",
      trust: "確認信任…",
    }[cmd] || "處理中…",
  );
  for (const b of document.querySelectorAll("button:not(#drivePanel button, .backupGrid button),input,select:not(#drivePanel select)"))
    b.disabled = true;
  try {
    const invoke = async (action, parameter) => {
      const reply = await window.pilot.call(action, parameter);
      if (reply.error) throw Error(reply.error);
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
    const openOrTrust = async (action) => {
      // 開啟瀏覽器與安裝信任是兩個步驟。教師取消信任時要保留目前主機狀態。
      $("trustState").textContent = "正在核對 Windows 信任狀態…";
      try {
        const result = await invoke(action, action === "openBoard" ? value : undefined);
        if (!live) return;
        $("trustState").textContent = $("trust").hidden
          ? "專屬網址已驗證，iPad 掃碼即可登入，無需安裝憑證。"
          : result.trusted
          ? "目前的 Windows 使用者已信任本次憑證。"
          : "目前的 Windows 使用者尚未信任本次憑證。";
        if (action === "checkTrust") return;
        if (!result.trusted)
          notice("已取消信任。看板仍在運作，稍後可到「HTTPS 連線」設定。");
        else if (action === "trust")
          notice("已確認 Windows 信任，可回到「教學空間」開啟看板。");
      } catch (e) {
        $("trustState").textContent = "尚未完成核對。";
        throw e;
      }
    };
    if (["openBoard", "trust", "checkTrust"].includes(cmd)) {
      await openOrTrust(cmd);
      return;
    }
    const row = selectedRow();
    let r =
      cmd === "start"
        ? await window.pilot.call(
            "start",
            row,
            row?.restricted ? "" : $("ipad").value.trim(),
            $("managed").checked && !row?.restricted && $("accessMode").value !== "dynv6",
            row?.restricted ? "original" : $("accessMode").value,
            $("lanConsent").checked,
          )
        : await window.pilot.call(cmd);
    if (r.error) {
      if (cmd === "start" && (r.error.includes("重新偵測") || (!snapshot?.registered && $("accessMode").value === "dynv6"))) {
        setup(await invoke("scan"));
      }
      throw Error(r.error);
    }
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
    if (cmd === "profile")
      notice(
        "已匯出未簽章描述檔、公開憑證與核對清單。請先在一台受管 iPad 驗證。 " +
          r.file,
      );
    if (cmd === "stop") {
      const fromUpdates = !$("Updates").hidden;
      view(false);
      if (fromUpdates) navigate("Updates");
      snapshot = undefined;
      r = await window.pilot.call("scan");
      if (r.error) throw Error(r.error);
    }
    if (r.rows) setup(r);
    if (cmd === "stop" && value === "switch") {
      notice(
        "看板已停止。請選擇網卡再啟動。原 IP 模式換址後請更新憑證，專屬網址請重掃。",
      );
      $("ip").querySelector("input:checked, input")?.focus();
    }
    if (cmd === "start") {
      view(true);
      firstTeacher(r.firstTeacher);
      roles.setTime(r.studentFrom);
      inventory(r);
      $("present").hidden = !!r.limited;
      $("projectCode").textContent = r.code;
      $("batch").hidden = !r.canExport;
      $("manualCert").hidden = $("trust").hidden = $("trustHelp").hidden = !!r.publicTLS;
      if (r.publicTLS) $("trustState").textContent = "專屬網址已驗證，iPad 掃碼即可登入，無需安裝憑證。";
      if (r.warning) notice(r.warning);
      $("boardTitle").textContent = r.classroom && !r.limited
        ? "全班掃碼登入"
        : r.limited
          ? "單台 iPad 連線"
          : "看板已啟動";
      $("profile").textContent = r.classroom
        ? "匯出全班憑證描述檔"
        : "匯出 MDM 描述檔";
      $("mdmHelp").textContent = r.classroom
        ? "憑證有效至 " +
          new Date(r.expiry).toLocaleDateString("zh-TW") +
          "。可一次派送到全班 iPad。描述檔只含公開憑證，上課時請掃「教學空間」的看板碼。"
        : (r.managed ? "固定 IP · 180 天" : "標準憑證 · 14 天") +
          " · 有效至 " +
          new Date(r.expiry).toLocaleDateString("zh-TW") +
          "。描述檔含公開根憑證和 Safari 看板捷徑。" +
          (r.limited ? "目前僅允許一台 iPad，全班連線前請重新選擇範圍。" : "");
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
        (r.publicTLS
          ? (r.limited ? "　專屬網址已驗證，限指定 iPad。" : "　專屬網址已驗證，iPad 免裝憑證，請掃當次邀請碼。")
          : r.classroom
          ? "　HTTPS 已驗證。連結限本次全班使用，請勿公開。重開看板後請掃新碼。"
          : "　HTTPS 已驗證，請保持視窗開啟");
      $("google").textContent = $("ntpc").textContent = "尚未登入";
      $("localCert").hidden = !r.local;
      applyCertificate(r);
      if (openAfterStart) {
        state("開啟瀏覽器…");
        await openOrTrust("openBoard");
      }
    }
    if (cmd === "refresh") applyCertificate(r);
  } catch (e) {
    error(e.message || "請稍後重試。");
    $("error").scrollIntoView({ block: "nearest" });
  } finally {
    busy = false;
    for (const b of document.querySelectorAll("button:not(#drivePanel button, .backupGrid button),input,select:not(#drivePanel select)"))
      b.disabled = false;
    input();
    state(
      live ? "看板運作中" : snapshot?.rows.length ? "等待啟動" : "等待網路",
    );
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
  if(m.warning) notice(m.warning);
  if(m.lanCertificate && live){
    $("fingerprint").textContent=m.lanCertificate.fingerprint;
    $("valid").textContent="有效至 "+new Date(m.lanCertificate.expiry).toLocaleString("zh-TW");
  }
  if (typeof m.driveRestored === "boolean") {
    view(false);
    state("等待啟動");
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
    snapshot = undefined;
    navigate("Updates");
    state("已停止");
    return;
  }
  if (m.offline) {
    view(false);
    snapshot = undefined;
    $("launch").disabled = $("start").disabled = true;
    $("ip").replaceChildren();
    $("blocked").hidden = true;
    $("selectionHint").textContent = "";
    notice();
    state("已停止");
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
  "trust",
  "inventory",
  "openData",
  "openUpdateBackup",
  "updateFolder",
  "openWorkshop",
  "start",
  "stop",
  "refresh",
  "file",
  "profile",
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
    "切換前會停止目前看板，中斷已連線的裝置。更換 IP 後，專屬網址請重掃，原 IP 模式請更新憑證和捷徑。";
  $("confirmYes").textContent = "停止並選擇網卡";
  dialog.returnValue = "";
  dialog.onclose = () => {
    if (dialog.returnValue === "yes") execute("stop", "switch");
  };
  dialog.showModal();
};
$("accessMode").onchange = input;
$("lanConsent").onchange = input;
$("lanTerms").onclick = async () => {
  const r = await window.pilot.call("lanTerms");
  if (r?.error) error(r.error);
};
$("ipad").oninput = input;
const roles = createRolePanel($, execute, error);
setInterval(() => {
  if (live) {
    tick();
    roles.tick();
  }
}, 1000);
execute("scan");
