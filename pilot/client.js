export function schoolLogin({
  api,
  providers,
  sessionToken,
  accept,
  afterLogin,
  signedIn,
  target,
  flush,
  handle,
}) {
  const el = (id) => document.getElementById(id);
  const url = new URL(location.href),
    hash = new URLSearchParams(url.hash.slice(1));
  let owner = hash.get("pilotOwner");
  if (owner) {
    hash.delete("pilotOwner");
    url.hash = hash.toString();
    history.replaceState({}, "", url);
  }
  const dialog = el("schoolWait"),
    status = el("schoolStatus"),
    receive = el("schoolReceive"),
    stop = el("schoolCancel");
  let current;
  function end(p, abort) {
    if (current !== p) return;
    current = null;
    clearTimeout(p.timer);
    try {
      p.popup.close();
    } catch {}
    if (dialog.open) dialog.close();
    if (abort && p.id)
      api("cancelSchoolLogin", p.tab, p.token, p.id).catch(() => {});
  }
  function cancel() {
    if (current && !current.finishing) end(current, true);
  }
  function error(p, e) {
    if (current !== p) return;
    end(p, true);
    el("schoolError").textContent = e.message || "請重新登入。";
    handle(e);
  }
  function show(phase) {
    const button = el("schoolGoogle");
    if (phase === "unavailable")
      el("schoolError").textContent = "請教師先在教師主機上完成教學空間設定。";
    button.hidden = !providers().google;
    button.disabled = phase !== "idle";
    el("schoolName").textContent = providers().school || "MyPad";
    if (owner) {
      el("schoolName").textContent = "教師認領 · " + providers().school;
      button.textContent = "使用 Google 建立教學空間";
      el("ntpcLoginButton").hidden = true;
    } else button.textContent = "使用 Google 帳號登入";
  }
  async function start(link) {
    // 使用者需回到發起登入的原分頁。取消、逾時或晚到的舊結果都必須與下一次嘗試隔離。
    const token = link ? sessionToken() : null,
      service = providers().service;
    if (
      current ||
      !service ||
      !providers().google ||
      link !== Boolean(sessionToken())
    )
      return;
    if (link) el("accountLinksDialog").close();
    el("schoolError").textContent = "";
    const popup = window.open("about:blank", "_blank");
    const p = (current = { popup, token, service });
    if (!popup)
      return error(p, {
        message: "請允許這個看板開啟彈出式視窗，再按一次 Google 登入。",
      });
    try {
      popup.document.body.textContent = "正在連線到 MyPad 共用登入站…";
      status.textContent = "正在連線，請保留這個分頁。";
      receive.hidden = true;
      stop.disabled = false;
      dialog.showModal();
      p.tab = btoa(
        String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
      )
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "");
      p.timer = setTimeout(
        () => error(p, { message: "登入站沒有回應，請檢查網路後重試。" }),
        20000,
      );
      const r = await api(
        "beginSchoolLogin",
        p.tab,
        token,
        link ? "link" : owner ? "owner" : "login",
        owner || null,
      );
      // 開始登入的請求可能晚於使用者取消。若伺服器剛建立流程，就把收到的識別碼送回去取消，避免留下孤立的請求。
      if (current !== p) {
        api("cancelSchoolLogin", p.tab, token, r.id).catch(() => {});
        return;
      }
      p.id = r.id;
      clearTimeout(p.timer);
      p.timer = setTimeout(
        () => error(p, { message: "登入已逾時，請重新開始。" }),
        300000,
      );
      // The login service checks the origin. Never include a board path or invitation.
      const referrer = popup.document.createElement("meta");
      referrer.name = "referrer";
      referrer.content = "origin";
      popup.document.head.append(referrer);
      const form = popup.document.createElement("form"),
        input = popup.document.createElement("input");
      form.method = "POST";
      form.action = service + "/begin";
      input.type = "hidden";
      input.name = "launch";
      input.value = r.launch;
      form.append(input);
      popup.document.body.append(form);
      form.submit();
      status.textContent =
        "請在新分頁核對教師電腦和帳號。確認後若未自動返回，請按「接回登入」。";
      receive.hidden = false;
    } catch (e) {
      error(p, e);
    }
  }
  // 同時核對登入站、彈出視窗和本次流程識別碼。舊視窗延遲送出的結果不可用來完成新一次登入。
  window.addEventListener("message", async (e) => {
    const p = current,
      d = e.data;
    if (
      !p ||
      !p.id ||
      p.finishing ||
      e.origin !== p.service ||
      e.source !== p.popup ||
      d?.type !== "mypad-login-v2" ||
      d.id !== p.id ||
      typeof d.box !== "string" ||
      d.box.length > 3600
    )
      return;
    p.finishing = true;
    clearTimeout(p.timer);
    stop.disabled = true;
    receive.hidden = true;
    status.textContent = "正在確認登入結果…";
    try {
      p.popup.postMessage(p.id, p.service);
      let r = await api("finishSchoolLogin", p.tab, p.token, p.id, d.box);
      if (current !== p || p.token !== (sessionToken() || null))
        return end(p, false);
      // 連結另一種登入方式要由使用者確認兩個帳號。處理完成便返回，避免繼續走一般登入分支替換現有身分。
      if (r.confirmLink) {
        const yes = window.confirm(
          "要將 Google 帳號「" +
            (r.profile.email || r.profile.name) +
            "」連結到目前的新北帳號「" +
            r.current.name +
            "」嗎？以後用這兩種方式都可開啟同一份課程與作品。",
        );
        await api(
          yes ? "confirmAccountLink" : "cancelAccountLink",
          p.token,
          r.ticket,
        );
        end(p, false);
        if (yes) el("accountLinksButton").click();
        return;
      }
      if (!r.token || !r.identity)
        throw Error("無法確認登入身分，請重新開始。");
      end(p, false);
      owner = null;
      accept(r, { wordcloud: target() });
      signedIn();
      await flush();
      await afterLogin(r);
    } catch (e) {
      if (current === p) error(p, e);
      else handle(e);
    }
  });
  receive.onclick = () => {
    if (!current || current.finishing) return;
    const w = window.open(current.service + "/v2/return", "_blank");
    if (w) current.popup = w;
    else status.textContent = "請允許彈出式視窗後再試。";
  };
  stop.onclick = cancel;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    cancel();
  });
  window.addEventListener("pagehide", cancel);
  el("schoolGoogle").onclick = () => start(false);
  el("schoolLink").onclick = () => start(true);
  return { cancel, show, owner: () => !!owner };
}
