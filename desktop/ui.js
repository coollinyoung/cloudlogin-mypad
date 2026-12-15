const $ = (id) => document.getElementById(id);
let snapshot,
  until,
  live = false,
  busy = false;
let currentPage = 0,
  more = false;
let choice,
  copyTimer,
  hasData = false,
  initialized = false;
const pages = {
  Home: ["TEACHER WORKSHOP", "準備開始研習"],
  Roles: ["CLASSROOM ACCESS", "登入身分"],
  Https: ["SECURE CONNECTION", "HTTPS 連線"],
  School: ["SCHOOL ADMINISTRATION", "資訊組管理"],
  Data: ["LOCAL STORAGE", "資料與版本"],
  Updates: ["SOFTWARE UPDATE", "軟體更新"],
  Help: ["QUICK START", "使用說明"],
};
function navigate(id) {
  if (!pages[id]) return;
  if (id !== "School") {
    $("admin").open = false;
    clearInvitation();
    $("newCode").value = $("itCode").value = "";
  }
  if (id !== "Home") $("classCode").value = "";
  for (const panel of document.querySelectorAll(".panel"))
    panel.hidden = panel.id !== id;
  for (const link of document.querySelectorAll("[data-panel]")) {
    if (link.dataset.panel === id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  $("eyebrow").textContent = pages[id][0];
  $("headline").textContent =
    id === "Home" && live ? "我的教學空間" : pages[id][1];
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
    $("installedVersion").textContent = "v" + data.launcherVersion;
  if (data.launcherVersion)
    $("version").textContent = $("appVersion").textContent =
      "正式版 v" + data.launcherVersion;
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
    "請選擇 iPad 能連到的網卡。內網會記住上次選擇，公網 IP 每次需手動選取。";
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
          : "校內網路",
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
function clearInvitation() {
  $("invitation").hidden = true;
  $("issued").value = "";
  $("copy").textContent = "複製";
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
  $("singleDevice").hidden = !local;
  $("ipad").disabled = busy || !local;
  $("mode").hidden = !local;
  $("managed").disabled = busy || !!selected?.restricted;
  $("previous").disabled = busy || !currentPage;
  $("next").disabled = busy || !more;
  $("launch").disabled = $("start").disabled =
    live || busy || !snapshot?.registered || !selected;
  $("openData").disabled = busy || !hasData;
  $("scope").textContent = !selected
    ? ""
    : selected.restricted
      ? "公網模式免填學生 IP。停止看板後連結失效。14 天憑證可由資訊組集中派送。"
      : $("ipad").value.trim()
        ? "僅限教師主機與指定的 iPad。"
        : "全班共用同一個看板碼，限本機及相同子網，最多開放 /24。";
}
function setup(data) {
  snapshot = data;
  inventory(data);
  $("school").textContent = data.registered
    ? [data.school, data.label, "此電腦已登記"].filter(Boolean).join(" · ")
    : "請向校方資訊組取得教室啟用碼。";
  if (!initialized) {
    $("managed").checked = !!data.managed;
    $("mode").open = !!data.managed;
    initialized = true;
  }
  $("pairing").hidden = data.registered;
  $("onboard").hidden = !!data.admin;
  $("controls").hidden = !data.admin;
  $("campus").textContent = data.admin?.school || "";
  $("enrol").hidden = data.registered;
  showNetworks(data);
  $("offline").hidden = !!data.rows.length;
  state(data.rows.length ? "等待啟動" : "等待校內網路");
  input();
}
function firstTeacher(pending) {
  $("firstTeacher").hidden = !pending;
  $("shareQr").hidden = $("shareLink").hidden = !!pending;
  $("roleFirst").hidden = !pending;
  if (pending) $("roleLive").hidden = true;
}
function view(on) {
  firstTeacher(false);
  $("adminBox").hidden = on;
  $("pauseAdmin").hidden = $("tlsLive").hidden = !on;
  $("needLive").hidden = on;
  clearInvitation();
  $("itCode").value = $("classCode").value = "";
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
    : "請更新下載碼或使用公開憑證檔";
  $("cert").hidden = !n;
  $("certMissing").hidden = !!n;
}
function applyCertificate(r) {
  until = r.until || 0;
  if (r.certificate) $("cert").src = r.certificate;
  tick();
  if (r.failed)
    error(
      "憑證上傳未完成。請檢查網路後按「更新下載碼」，或透過「顯示憑證檔」由資訊組安裝。",
    );
}
function rooms(r) {
  currentPage = r.page;
  more = r.more;
  $("pagination").hidden = !more && !currentPage;
  $("page").textContent = "第 " + (currentPage + 1) + " 頁";
  $("rooms").replaceChildren();
  if (!r.items.length) $("rooms").textContent = "尚未核發教室啟用碼。";
  for (const item of r.items) {
    const row = document.createElement("div"),
      label = document.createElement("span"),
      status = document.createElement("small");
    row.className = "room";
    label.textContent = item.label;
    const expired = !item.activated && item.expires <= r.now;
    const stage = item.disabled
      ? "已停用"
      : item.activated
        ? "已啟用"
        : expired
          ? "已過期"
          : "待啟用";
    status.textContent =
      stage +
      " · " +
      item.id.slice(-8) +
      " · " +
      new Date(
        (item.disabled || item.activated || item.expires) * 1000,
      ).toLocaleString("zh-TW");
    status.title = item.id;
    label.append(status);
    row.append(label);
    if (!item.disabled && !expired) {
      const b = document.createElement("button");
      b.className = "secondary";
      b.textContent = item.activated ? "停用主機" : "撤銷代碼";
      b.onclick = () => {
        const dialog = $("confirm");
        $("confirmYes").textContent = b.textContent;
        $("confirmTitle").textContent = b.textContent;
        $("confirmBody").textContent =
          item.label +
          "（" +
          item.id.slice(-8) +
          "）" +
          (item.activated
            ? "將失去共用 Google 登入及憑證下載權限。"
            : "將無法使用這組啟用碼。") +
          "此操作無法復原。";
        dialog.returnValue = "";
        dialog.onclose = () => {
          if (dialog.returnValue === "yes") execute("disable", item.id);
        };
        dialog.showModal();
      };
      row.append(b);
    }
    $("rooms").append(row);
  }
}
async function execute(cmd, value) {
  if (busy) return;
  busy = true;
  const openAfterStart = cmd === "launch";
  if (openAfterStart) cmd = "start";
  error("");
  notice();
  state(
    {
      scan: "偵測中…",
      start: "準備 HTTPS…",
      stop: "停止中…",
      refresh: "更新下載碼…",
      openBoard: "開啟瀏覽器…",
      checkTrust: "核對憑證…",
      trust: "確認信任…",
    }[cmd] || "處理中…",
  );
  for (const b of document.querySelectorAll("button,input,select"))
    b.disabled = true;
  try {
    const invoke = async (action, parameter) => {
      const reply = await window.pilot.call(action, parameter);
      if (reply.error) throw Error(reply.error);
      return reply;
    };
    if (cmd === "openWorkshop") return await invoke(cmd);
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
      $("trustState").textContent = "正在核對 Windows 信任狀態…";
      try {
        const result = await invoke(action);
        if (!live) return;
        $("trustState").textContent = result.trusted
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
    if (["manager", "activate", "recover"].includes(cmd)) {
      const field = $(
        cmd === "recover"
          ? "newCode"
          : cmd === "manager"
            ? "itCode"
            : "classCode",
      );
      const result = await invoke(
        cmd === "recover" ? "manager" : cmd,
        field.value,
      );
      field.value = "";
      $("recovery").open = false;
      setup(await invoke("scan"));
      notice(
        result.school +
          " · " +
          (cmd !== "activate" ? "資訊組已啟用。" : "教室已啟用，可啟動看板。"),
      );
      if (cmd !== "activate") rooms(await invoke("list", 0));
      return;
    }
    if (["list", "invite", "disable"].includes(cmd)) {
      if (cmd === "invite") {
        const result = await invoke(cmd, $("room").value);
        clearInvitation();
        $("issueLabel").textContent =
          result.label +
          " · 有效至 " +
          new Date(result.expires * 1000).toLocaleString("zh-TW");
        if ($("admin").open) {
          $("issued").value = result.code;
          $("invitation").hidden = false;
          $("room").value = "";
        }
      }
      if (cmd === "disable") {
        await invoke(cmd, value);
        clearInvitation();
        notice("已停用指定教室或啟用碼。");
      }
      rooms(
        await invoke(
          "list",
          cmd === "invite" ? 0 : cmd === "list" ? (value ?? 0) : currentPage,
        ),
      );
      return;
    }
    const row = selectedRow();
    let r =
      cmd === "start"
        ? await window.pilot.call(
            "start",
            row,
            row?.restricted ? "" : $("ipad").value.trim(),
            $("managed").checked && !row?.restricted,
          )
        : await window.pilot.call(cmd);
    if (r.error) {
      if (cmd === "start" && r.error.includes("重新偵測")) {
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
        "看板已停止。請選擇網卡再啟動。更換 IP 後請更新裝置上的憑證及看板捷徑。",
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
      $("boardTitle").textContent = r.classroom
        ? "全班掃碼登入"
        : r.limited
          ? "單台 iPad 連線"
          : "校內看板已啟動";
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
        (r.classroom
          ? "　HTTPS 已驗證。連結限本次全班使用，請勿公開。重開看板後請掃新碼。"
          : "　HTTPS 已驗證，請保持視窗開啟");
      $("google").textContent = $("ntpc").textContent = "尚未登入";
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
    for (const b of document.querySelectorAll("button,input,select"))
      b.disabled = false;
    input();
    state(
      live ? "看板運作中" : snapshot?.rows.length ? "等待啟動" : "等待校內網路",
    );
  }
}
let updating = "",
  updateState = "idle";
function updateButtons() {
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
  $("updateInstall").disabled = busy || live;
  $("updateCancel").hidden = !["updateCheck", "updateDownload"].includes(
    updating,
  );
  $("updateBar").hidden = updating !== "updateDownload";
  $("updateHint").textContent = live
    ? "看板運作中。課後請按右上角「停止看板」，備份教室資料後再安裝。"
    : "請先備份教室資料。按「安裝更新」並確認後，啟動器才會關閉並開啟安裝程式。";
}
function updateMessage(message, result = "") {
  $("updateStatus").textContent = message;
  $("updateStatus").dataset.result = result;
}
async function update(cmd) {
  if (busy || updating || (live && cmd === "updateInstall")) return;
  updating = cmd;
  if (cmd === "updateCheck") {
    updateState = "idle";
    $("latestVersion").textContent = "檢查中…";
    updateMessage("正在向 GitHub 查詢 MyPad 最新版本…");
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
        current: "目前已是最新版本，無需更新。",
        empty:
          "GitHub 尚無公開的 MyPad 安裝檔。可繼續使用目前版本，或向資訊組取得安裝檔。",
        available:
          "有新版可下載，約 " +
          Math.ceil(r.size / 1048576) +
          " MB。下載完成後會自動核對檔案。",
        ready: "已下載並核對 SHA-256，請在課後安裝。",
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
  if (m.openUpdates) return showUpdates();
  if (typeof m.updateProgress === "number" && updating === "updateDownload") {
    $("updateBar").value = m.updateProgress;
    updateMessage(
      m.updateProgress === 100
        ? "正在核對安裝檔…"
        : "已下載 " + m.updateProgress + "%",
    );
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
  "openWorkshop",
  "start",
  "stop",
  "refresh",
  "file",
  "enrol",
  "copyUrl",
])
  $(cmd).onclick = () => execute(cmd);
for (const cmd of ["manager", "activate", "invite", "profile", "recover"])
  $(cmd).onclick = () => execute(cmd);
$("list").onclick = () => execute("list", 0);
$("previous").onclick = () => execute("list", currentPage - 1);
$("next").onclick = () => execute("list", currentPage + 1);
$("forget").onclick = clearInvitation;
$("copy").onclick = async () => {
  const field = $("issued");
  field.select();
  try {
    await navigator.clipboard.writeText(field.value);
    $("copy").textContent = "已複製";
  } catch {
    notice("已選取代碼，請按 Ctrl+C 複製。");
  }
};
$("admin").ontoggle = () => {
  if (!$("admin").open) {
    clearInvitation();
    $("newCode").value = $("itCode").value = "";
    $("rooms").replaceChildren();
  } else if (snapshot?.admin) execute("list", 0);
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
    "切換前會停止目前看板，中斷已連線的裝置。更換 IP 後，請使用新網址並更新 iPad 憑證和捷徑。";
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
    tick();
    roles.tick();
  }
}, 1000);
execute("scan");
