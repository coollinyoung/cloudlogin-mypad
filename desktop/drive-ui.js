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

  // 輪詢時保留老師的選擇。多人同時登入時不預設任何一位。
  function teachers(items = []) {
    const select = el("Teacher");
    const choices = items.map((t) => [
      t.sub,
      [t.name, t.provider, t.email || "識別碼末八碼 " + t.sub.slice(-8)]
        .filter(Boolean).join(" · "),
    ]);
    if (choices.length > 1) choices.unshift(["", "請選擇授課教師"]);
    if (choices.length === select.length &&
        choices.every(([id, label], i) => select[i].value === id && select[i].text === label))
      return;
    const before = select.value;
    select.replaceChildren(...choices.map(([id, label]) => new Option(label, id)));
    if (before && choices.some(([id]) => id === before)) select.value = before;
  }

  function draw() {
    const { email, ownerName, available, setup, backup, restore } = current;
    const legacy = setup === "legacy";
    teachers(current.teachers);
    const choose = legacy && available && !!current.teachers?.length;
    const login = active && !!setup && available !== false && !choose;
    el("TeacherRow").hidden = !choose;
    el("Teacher").disabled = waiting;
    const ready = active && available && (!setup || (choose && el("Teacher").value)),
      authorizing = pending();
    let badge = authorizing ? "授權中" : email ? "已授權" : "尚未授權";
    let account = email
      ? "授課教師 " + ownerName + " · 備份帳號 " + email
      : "請使用要存放完整教材備份的 Google 帳號授權。";
    if (!active) {
      badge = "請先啟動";
      account = "請先回到「教學空間」啟動看板。";
    } else if (available === false) {
      badge = "缺少設定";
      account = "缺少 Drive 授權設定，請使用完整的 MyPad 安裝程式。";
    } else if (choose) {
      badge = "確認授課教師";
      account = "這間舊版教室尚未綁定擁有者。請核對下方教師，再按「授權 Google Drive」。";
    } else if (login) {
      badge = "等待教師登入";
      account = legacy
        ? "請先在「我的看板」登入，並在「登入身分」確認帳號為授課教師。若本次限定為學生，請解除限制後重新登入。"
        : "請由教室擁有者以授課教師身分登入「我的看板」。";
    }
    el("Badge").textContent = badge;
    el("Account").textContent = account;
    el("Login").hidden = !login;
    el("Authorize").textContent = email
      ? "切換或重新授權 Google Drive ↗"
      : "授權 Google Drive ↗";
    el("Authorize").classList.toggle("secondary", !!email);
    el("Authorize").hidden = authorizing || login;
    el("Cancel").hidden = !authorizing;
    for (const id of ["Backup", "List", "Pick", "Disconnect"])
      el(id).hidden = !email;
    el("Folder").hidden = !email || !backup?.hasFolder;
    el("Local").hidden = !active || !!setup || !ownerName;
    for (const b of el("Panel").querySelectorAll("button")) {
      b.disabled =
        waiting ||
        (b !== el("Local") && b !== el("Login") &&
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
    if (cmd === "Authorize" && current.setup === "legacy") {
      const teacher = el("Teacher").selectedOptions[0];
      if (!teacher?.value || !window.confirm(
        "確認由「" + teacher.text + "」在這台電腦備份與還原整間教室？\n" +
        "啟動程式及本機「我的看板」都可操作。僅限本次登入與看板運作期間，不會改變看板擁有者。已有 Drive 授權時會沿用。"
      )) return;
      args = [teacher.value];
    }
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
  el("Teacher").onchange = draw;
  el("Login").onclick = () => document.getElementById("openBoard").click();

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
