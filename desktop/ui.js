const $ = (id) => document.getElementById(id);
let snapshot,
  until,
  live = false,
  busy = false;
let currentPage = 0,
  more = false;
let choice,
  copyTimer,
  initialized = false;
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
    "請選擇 iPad 能連到的網卡。程式會記住內網選擇，公網 IP 每次須手動選取。";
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
  const selected = selectedRow();
  const local = !!selected && !selected.restricted;
  $("classMode").hidden = local;
  $("singleDevice").hidden = !local;
  $("ipad").disabled = busy || !local;
  $("mode").hidden = !!selected?.restricted;
  $("managed").disabled = busy || !!selected?.restricted;
  $("previous").disabled = busy || !currentPage;
  $("next").disabled = busy || !more;
  $("start").disabled = busy || !snapshot?.registered || !selected;
  $("scope").textContent = !selected
    ? ""
    : selected.restricted
      ? "公網模式免填學生 IP。全班使用同一個連結，停止看板後連結失效。14 天憑證可由資訊組集中派送。"
      : $("ipad").value.trim()
        ? "僅限教師主機與指定的 iPad。"
        : "留空時限本機及相同子網，最多開放同一個 /24 網段。";
}
function setup(data) {
  snapshot = data;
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
function view(on) {
  $("adminBox").hidden = on;
  clearInvitation();
  $("itCode").value = $("classCode").value = "";
  live = on;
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
  error("");
  notice();
  state(
    {
      scan: "偵測中…",
      start: "準備 HTTPS…",
      stop: "停止中…",
      refresh: "更新下載碼…",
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
      view(false);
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
      $("present").hidden = !!r.limited;
      $("projectCode").textContent = r.code;
      $("batch").hidden = !r.canExport;
      $("boardTitle").textContent = r.classroom
        ? "全班掃碼登入"
        : "開啟試辦看板";
      $("profile").textContent = r.classroom
        ? "匯出全班憑證描述檔"
        : "匯出 MDM 描述檔";
      $("mdmHelp").textContent = r.classroom
        ? "憑證有效至 " +
          new Date(r.expiry).toLocaleDateString("zh-TW") +
          "。可一次派送到全班 iPad。描述檔只含公開憑證，上課時請掃右側看板碼。"
        : (r.managed ? "固定 IP · 180 天" : "一般試辦 · 14 天") +
          " · 有效至 " +
          new Date(r.expiry).toLocaleDateString("zh-TW") +
          "。描述檔含公開根憑證和 Safari 看板捷徑。" +
          (r.limited ? "目前僅允許一台 iPad，批次測試前請重新選擇範圍。" : "");
      $("board").src = r.board;
      $("connectionUrl").value = r.url;
      $("name").textContent = r.name;
      $("origin").textContent = r.origin;
      $("fingerprint").textContent = r.fingerprint;
      $("valid").textContent =
        "有效至 " + new Date(r.expiry).toLocaleString("zh-TW");
      $("code").textContent = "試辦班級代碼 " + r.code;
      $("network").textContent =
        "連線網卡　" +
        (r.adapter || row.name) +
        " · " +
        r.ip +
        (r.classroom
          ? "　HTTPS 已驗證。連結限本次全班使用，請勿公開。重開看板後請掃新碼。"
          : "　HTTPS 已驗證，請保持視窗開啟");
      $("google").textContent = $("ntpc").textContent = "待測試";
      applyCertificate(r);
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
window.pilot.change((m) => {
  if (m.offline) {
    view(false);
    snapshot = undefined;
    $("start").disabled = true;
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
  if (["ntpc", "google"].includes(m.provider))
    $(m.provider).textContent = "已登入 " + stamp(m.at);
});
for (const cmd of [
  "scan",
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
  if (!live || busy) return;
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
setInterval(() => {
  if (live) tick();
}, 1000);
execute("scan");
