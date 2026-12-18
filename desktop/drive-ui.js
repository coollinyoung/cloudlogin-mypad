// 只在「資料與版本」頁輪詢，切換頁面或啟動另一間教室時丟棄舊回應。
function createDrivePanel() {
  const el = (id) => document.getElementById("drive" + id);
  let current = {},
    visible = false,
    active = false,
    waiting = false;
  let generation = 0,
    timer,
    error = "",
    pageToken = "",
    selection = "";
  let statusError = "";
  const pending = () =>
    ["waiting", "processing"].includes(current.pending?.status);

  function list(files = [], token = "", append = false) {
    if (!append) el("Rows").replaceChildren();
    for (const file of files) {
      const row = document.createElement("div"),
        label = document.createElement("span");
      const button = document.createElement("button");
      row.className = "driveRow";
      label.textContent = file.name;
      button.className = "secondary small";
      button.textContent = "檢查並還原";
      button.onclick = () => run("Restore", file.fileId, file.checksum);
      row.append(label, button);
      el("Rows").append(row);
    }
    pageToken = token;
    el("More").hidden = !pageToken;
    el("Files").hidden = !el("Rows").childElementCount && !pageToken;
  }

  function draw() {
    const { email, ownerName, available, setup, backup, restore } = current;
    const ready = active && available && !setup,
      authorizing = pending();
    el("Badge").textContent = !active
      ? "請先啟動"
      : setup
        ? "等待教師登入"
        : authorizing
          ? "授權中"
          : email
            ? "已授權"
            : "尚未授權";
    el("Account").textContent =
      !active || setup
        ? "請先啟動看板，並由教室擁有者登入授課教師帳號。"
        : available === false
          ? "缺少 Drive 授權設定，請使用完整的 MyPad 安裝程式。"
          : email
            ? "授課教師 " + ownerName + " · 備份帳號 " + email
            : "請使用要存放完整教材備份的 Google 帳號授權。";
    el("Authorize").textContent = email
      ? "切換或重新授權 Google Drive ↗"
      : "授權 Google Drive ↗";
    el("Authorize").classList.toggle("secondary", !!email);
    el("Authorize").hidden = authorizing;
    el("Cancel").hidden = !authorizing;
    for (const id of ["Backup", "List", "Pick", "Disconnect"])
      el(id).hidden = !email;
    el("Folder").hidden = !email || !backup?.hasFolder;
    el("Local").hidden = !active || !!setup || !ownerName;
    for (const b of el("Panel").querySelectorAll("button")) {
      b.disabled =
        waiting ||
        (b !== el("Local") &&
          (!ready || current.busy || (authorizing && b !== el("Cancel"))));
    }
    el("Message").textContent =
      error ||
      statusError ||
      (authorizing
        ? "請在瀏覽器完成授權，或按「取消授權」。"
        : [
            current.pending?.status === "error" && current.pending.message,
            restore?.message || backup?.message,
          ]
            .filter(Boolean)
            .join(" ") ||
          current.pending?.message ||
          "");
  }

  async function call(cmd, ...args) {
    const result = await window.pilot.call("drive" + cmd, ...args);
    if (result?.error) throw Error(result.error);
    return result || {};
  }

  async function poll() {
    clearTimeout(timer);
    if (!visible || !active || waiting) return;
    const id = generation;
    try {
      const state = await call("Status");
      if (generation !== id) return;
      if (state.email !== current.email) {
        list();
        selection = "";
        error = "";
      }
      statusError = "";
      current = state;
      const picked = state.pending?.backup;
      if (picked && picked.fileId !== selection) {
        selection = picked.fileId;
        list([picked]);
      }
    } catch (e) {
      if (generation !== id) return;
      current = {};
      list();
      statusError = e.message;
    }
    draw();
    timer = setTimeout(poll, pending() || current.busy ? 700 : 2200);
  }

  async function run(cmd, ...args) {
    if (waiting || !visible || !active) return;
    const email = current.email || "";
    if (
      cmd === "Backup" &&
      !window.confirm(
        "將所有看板、貼文與附件備份到本機及 " +
          email +
          " 的 Google Drive／MyPad？",
      )
    )
      return;
    if (
      cmd === "Disconnect" &&
      !window.confirm("中斷 " + email + " 的 Drive 連接？已備份的檔案會保留。")
    )
      return;
    const id = ++generation;
    waiting = true;
    error = "";
    if (["Disconnect", "Authorize", "Pick"].includes(cmd)) {
      list();
      selection = "";
    }
    draw();
    try {
      const result = await call(cmd, email, ...args);
      if (generation !== id) return;
      if (cmd === "List") {
        list(result.files, result.nextPageToken, !!args[0]);
        if (el("Files").hidden) error = "此帳號尚無可匯入的完整備份。";
      }
    } catch (e) {
      if (generation === id) error = e.message;
    } finally {
      if (generation === id) {
        waiting = false;
        await poll();
      }
    }
  }

  for (const cmd of [
    "Authorize",
    "Cancel",
    "List",
    "Pick",
    "Backup",
    "Local",
    "Folder",
    "Disconnect",
  ])
    el(cmd).onclick = () => run(cmd);
  el("More").onclick = () => run("List", pageToken);

  return {
    view(show, live) {
      generation++;
      visible = show;
      active = live;
      waiting = false;
      statusError = error = selection = "";
      current = {};
      clearTimeout(timer);
      list();
      draw();
      if (visible && active) poll();
    },
  };
}
