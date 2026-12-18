function createRolePanel($, execute, error) {
  const labels = {
    teacher: "授課教師",
    assistant: "協同教師",
    student: "學生",
  };
  const hints = {
    teacher: "可建立課程並管理自己擁有的看板。也可勾選其他看板共同授課。",
    assistant:
      "請勾選至少一個看板。只可協助管理勾選的看板，無法建課、刪除看板或指定其他教師。",
    student:
      "可用班級代碼加入看板。套用後移除協同管理權並停用授課權，原有課程與作品會保留。",
  };
  const time = (n) =>
    new Date(n).toLocaleString("zh-TW", {
      timeZone: "Asia/Taipei",
      hour12: false,
    });
  let from = null,
    list,
    role,
    active = false;
  function setTime(value) {
    from = value ?? null;
    active = null;
    tick();
  }
  function tick() {
    const on = from !== null && Date.now() >= from;
    if (on === active) return;
    active = on;
    $("ruleState").textContent = on ? "生效中" : from ? "已排程" : "未啟用";
    $("ruleState").classList.toggle("active", on);
    $("ruleNow").hidden = on;
    $("ruleOff").hidden = !from;
    const detail = from
      ? (on ? "已從 " : "將從 ") +
        time(from) +
        "（臺北時間）起，所有新登入都以學生身分進入。"
      : "目前依帳號權限登入。可先讓教師登入，再開放學生掃碼。";
    $("ruleDetail").textContent = detail;
    $("liveRule").textContent = detail;
    $("liveRule").hidden = !from;
  }
  function view(live) {
    $("roleIdle").hidden = live;
    $("roleLive").hidden = true;
    $("ruleTime").hidden = true;
    $("ruleLater").setAttribute("aria-expanded", "false");
    $("roleAccount").replaceChildren();
    $("roleBoards").replaceChildren();
    $("roleAccountInfo").textContent = $("roleResult").textContent = "";
    list = undefined;
    setTime(null);
  }
  const selected = () =>
    list?.accounts.find((a) => a.sub === $("roleAccount").value);
  const ids = () =>
    role === "student"
      ? []
      : [...$("roleBoards").querySelectorAll("input:checked")].map(
          (e) => e.value,
        );
  function controls() {
    $("roleSave").disabled =
      !selected() || (role === "assistant" && !ids().length);
  }
  function choose(next) {
    // 選擇只改待套用的角色。按下套用前仍可更改，不能在這裡提前寫入主機。
    role = next;
    for (const button of $("roleChoices").children)
      button.setAttribute("aria-pressed", String(button.dataset.role === role));
    $("roleScope").hidden = role === "student";
    $("roleHint").textContent = hints[role];
    $("roleResult").textContent = "";
    controls();
  }
  function edit() {
    // 對照「我的看板」顯示擁有與已加入的課程。自己的看板僅列出名稱，
    // 不產生勾選框，避免送出協同指派時改變原有權限。
    const a = selected();
    $("roleEditor").hidden = !a;
    if (!a) return;
    $("roleAccountInfo").textContent = [
      a.provider,
      a.email,
      "識別碼末八碼 " + a.sub.slice(-8),
      a.lastLogin ? "上次登入 " + time(a.lastLogin) : "",
      a.limited
        ? "目前有 " +
          a.limited +
          " 次登入限定為學生。解除限制後須登出再登入才能恢復指定身分。"
        : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const scope = $("roleBoards");
    scope.replaceChildren();
    const mine = document.createElement("div");
    const joined = document.createElement("div");
    const other = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "其他可指派的看板";
    other.append(summary);
    for (const b of list.boards) {
      const title = document.createElement("span");
      title.textContent = b.title || "未命名看板";
      if (a.owned.includes(b.id)) {
        const row = document.createElement("div");
        row.className = "ownedBoard";
        const badge = document.createElement("small");
        badge.textContent = "我擁有的";
        row.append(badge, title);
        mine.append(row);
        continue;
      }
      const label = document.createElement("label"),
        check = document.createElement("input");
      check.type = "checkbox";
      check.value = b.id;
      check.checked = a.assigned.includes(b.id);
      check.onchange = controls;
      label.append(check, title);
      if (check.checked || a.joined?.includes(b.id)) joined.append(label);
      else other.append(label);
    }
    if (mine.childElementCount) scope.append(mine);
    if (joined.childElementCount) scope.append(joined);
    if (other.childElementCount > 1) {
      other.open = !scope.childElementCount;
      scope.append(other);
    }
    if (!scope.children.length) scope.textContent = "目前沒有可指派的看板。";
    choose(a.role);
  }
  function render(data, cmd, change) {
    $("roleFirst").hidden = !data.firstTeacher;
    $("roleLive").hidden = !!data.firstTeacher;
    if (data.firstTeacher) return;
    setTime(data.from);
    if (cmd === "roleSchedule") {
      $("ruleTime").hidden = true;
      $("ruleLater").setAttribute("aria-expanded", "false");
      if (data.from === null)
        $("ruleDetail").textContent =
          "已解除限制。原先限定為學生的使用者，請登出再登入以恢復帳號身分。";
      return;
    }
    const previous = $("roleAccount").value;
    list = data;
    $("roleInfo").textContent = data.accounts.length
      ? "請核對姓名、登入方式與識別碼。身分會保留在這台主機。"
      : "尚無登入紀錄。請先用 Google 或新北帳號登入，再重新整理名單。";
    $("roleAccount").replaceChildren(
      ...data.accounts.map(
        (a) =>
          new Option(
            (a.name || a.email || "未命名") +
              " · " +
              a.provider +
              " · " +
              a.sub.slice(-8) +
              " · " +
              labels[a.role] +
              (a.active ? "（已登入）" : ""),
            a.sub,
          ),
      ),
    );
    if (data.accounts.some((a) => a.sub === previous))
      $("roleAccount").value = previous;
    edit();
    if (cmd === "roleAssign")
      $("roleResult").textContent =
        "已設定為" + labels[change.role] + "。請在「我的看板」重新整理。";
  }
  $("roleRefresh").onclick = () => execute("roleList");
  $("roleAccount").onchange = edit;
  for (const b of $("roleChoices").children)
    b.onclick = () => choose(b.dataset.role);
  $("roleSave").onclick = () => {
    const a = selected();
    if (!a) return;
    const change = { sub: a.sub, role, boardIds: ids() };
    const d = $("confirm");
    $("confirmTitle").textContent = "確認登入身分";
    $("confirmBody").textContent = [
      "將 " +
        (a.name || a.email) +
        "（" +
        a.provider +
        "，末八碼 " +
        a.sub.slice(-8) +
        "）設為「" +
        labels[role] +
        "」。",
      role !== "student"
        ? "協同管理 " + change.boardIds.length + " 個看板。"
        : "",
      a.owned.length && role !== "teacher"
        ? "原有的 " +
          a.owned.length +
          " 個看板仍保留，恢復授課教師身分才能管理。"
        : "",
      "目前受時間限制的登入仍為學生。",
    ].join("");
    $("confirmYes").textContent = "確認套用";
    d.returnValue = "";
    d.onclose = () => {
      if (d.returnValue === "yes" && list) execute("roleAssign", change);
    };
    d.showModal();
  };
  $("ruleNow").onclick = () => execute("roleSchedule", { mode: "now" });
  $("ruleOff").onclick = () => execute("roleSchedule", { mode: "off" });
  $("ruleLater").onclick = () => {
    const box = $("ruleTime");
    box.hidden = !box.hidden;
    $("ruleLater").setAttribute("aria-expanded", String(!box.hidden));
    if (!box.hidden) {
      const start = from > Date.now() ? from : Date.now() + 5 * 60000;
      $("studentFrom").value = new Date(start + 8 * 3600000)
        .toISOString()
        .slice(0, 16);
      $("studentFrom").focus();
    }
  };
  $("ruleSave").onclick = () => {
    const at = Date.parse($("studentFrom").value + "+08:00");
    if (!Number.isFinite(at) || at <= Date.now()) {
      error("請選擇未來的臺北時間，或按「從現在起」。");
      $("studentFrom").focus();
      return;
    }
    execute("roleSchedule", { mode: "schedule", at });
  };
  function signedIn() {
    if ($("Roles").hidden) return;
    if (!list?.accounts.length) execute("roleList");
    else
      $("roleInfo").textContent =
        "有新的登入紀錄。按「重新整理名單」即可查看。";
  }
  return { setTime, view, render, tick, signedIn, controls };
}
