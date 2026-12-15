const $ = (id) => document.getElementById(id);
let snapshot,
  until,
  live = false,
  busy = false;
let currentPage = 0,
  more = false;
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
  const selected = snapshot?.rows.find((r) => r.ip === $("ip").value);
  $("optional").textContent = selected?.restricted ? "必填" : "選填";
  $("managed").disabled = busy || !!selected?.restricted;
  $("previous").disabled = busy || !currentPage;
  $("next").disabled = busy || !more;
  $("start").disabled =
    busy ||
    !snapshot?.registered ||
    !selected ||
    !!(selected.restricted && !$("ipad").value.trim());
  $("scope").textContent = !selected
    ? ""
    : selected.restricted
      ? "已核准的指定介面。只接受本機與上方指定的 iPad。"
      : $("ipad").value.trim()
        ? "僅限教師主機與指定的 iPad。"
        : "留空時限本機及相同子網，最多開放同一個 /24 網段。";
}
function setup(data) {
  snapshot = data;
  $("school").textContent = data.registered
    ? [data.school, data.label, "此電腦已登記"].filter(Boolean).join(" · ")
    : "請向校方資訊組取得教室啟用碼。";
  $("managed").checked = !!data.managed;
  $("mode").open = !!data.managed;
  $("pairing").hidden = data.registered;
  $("onboard").hidden = !!data.admin;
  $("controls").hidden = !data.admin;
  $("campus").textContent = data.admin?.school || "";
  $("enrol").hidden = data.registered;
  $("ip").replaceChildren(
    ...data.rows.map((r) => new Option(r.name + " · " + r.ip, r.ip)),
  );
  if (!data.rows.length) $("ip").add(new Option("未偵測到可用位址", ""));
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
    until = 0;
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
    label.append(status);
    row.append(label);
    if (!item.disabled && !expired) {
      const b = document.createElement("button");
      b.className = "secondary";
      b.textContent = item.activated ? "停用主機" : "撤銷代碼";
      b.onclick = () => {
        const dialog = $("confirm");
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
    let r = await window.pilot.call(
      cmd,
      $("ip").value,
      $("ipad").value.trim(),
      $("managed").checked &&
        !snapshot?.rows.find((r) => r.ip === $("ip").value)?.restricted,
    );
    if (r.error) throw Error(r.error);
    if (cmd === "profile")
      notice(
        "已匯出未簽章描述檔、公開憑證與核對清單。請先在一台受管 iPad 驗證。 " +
          r.file,
      );
    if (cmd === "stop") {
      view(false);
      r = await window.pilot.call("scan");
      if (r.error) throw Error(r.error);
    }
    if (r.rows) setup(r);
    if (cmd === "start") {
      view(true);
      $("batch").hidden = !r.canExport;
      $("mdmHelp").textContent =
        (r.managed ? "固定 IP · 180 天" : "一般試辦 · 14 天") +
        " · 有效至 " +
        new Date(r.expiry).toLocaleDateString("zh-TW") +
        "。描述檔含公開根憑證和 Safari 看板捷徑。" +
        (r.limited ? "目前僅允許一台 iPad，批次測試前請重新選擇範圍。" : "");
      $("board").src = r.board;
      $("name").textContent = r.name;
      $("origin").textContent = r.origin;
      $("fingerprint").textContent = r.fingerprint;
      $("valid").textContent =
        "有效至 " + new Date(r.expiry).toLocaleString("zh-TW");
      $("code").textContent = "試辦班級代碼 " + r.code;
      $("network").textContent =
        "HTTPS 已在教師主機驗證 · " + r.ip + " · 保持視窗開啟，關閉即停止";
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
    state("已停止");
    error("網路或憑證已變更，看板已停止，請重新偵測。");
    return;
  }
  if (["ntpc", "google"].includes(m.provider))
    $(m.provider).textContent = "已登入 " + stamp(m.at);
});
for (const cmd of ["scan", "start", "stop", "refresh", "file", "enrol"])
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
$("ip").onchange = input;
$("ipad").oninput = input;
setInterval(() => {
  if (live) tick();
}, 1000);
execute("scan");
