import { unlinkSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { patchDrive } from "./patch-drive.mjs";
// Apply only to the disposable source archive, never to another checkout.
export function patch(dir) {
  if (
    path.resolve(dir) !== path.resolve(import.meta.dirname, "../.local/board")
  )
    throw Error("Unexpected build path");
  function edit(file, changes) {
    // 這些比對以補丁套用後的文字為準。更新基底或移動註解前先檢查每個替換位置，並重新準備看板驗證。
    const dest = path.join(dir, "src", file);
    let text = readFileSync(dest, "utf8").replaceAll("\r\n", "\n");
    for (const [anchor, body] of changes) {
      if (!text.includes(anchor))
        throw Error("Unexpected upstream " + file + " " + anchor);
      text = text.replaceAll(anchor, () => body);
    }
    writeFileSync(dest, text);
  }
  patchDrive(edit);
  edit("server/server.mjs", [
    [
      "boards = new BoardService(store),",
      "boards = new BoardService(store, authOptions.classroom?.boardURL),",
    ],
    [
      "const app = express();",
      `const app = express();
 const pilot=authOptions.pilot&&tls?createPilot({broker:authOptions.pilot,auth,store}):null;
 if(!pilot)throw Error("MyPad 需要教師主機及 HTTPS。");
 const legacyPilot=authOptions.legacyBroker && createPilot({broker:authOptions.legacyBroker,auth,store});
 if(authOptions.workshop) pilot.roles.initialize();
 // While the first account is outstanding, only accept the teacher PC itself.
 app.use((req,res,next)=>{
   if(!pilot.roles.canConnect(req.socket))
     return res.status(403).type("text/plain").send("請等授課教師在主機登入完成後再掃碼。");
   if (authOptions.dedicated) {
     // 在專屬網址與本機 HTTPS 已核對後才讀取登入。只接受此瀏覽器的有效 MyPad 工作階段。
     req.canResumeTeacher = () => {
       const token = sessionCookie(req);
       if (!token || pilot.roles.pending()) return false;
       try {
         return boards.canResumeTeacher(auth.session(token).identity);
       } catch (error) {
         if (error.code !== "LOGIN_REQUIRED") throw error;
         return false;
       }
     };
   }
   next();
 });`,
    ],
    [
      'import express from "express";',
      'import express from "express";\nimport {createPilot} from "../../../../pilot/integration.mjs";\nimport {publicIP} from "../../../../pilot/address.mjs";\nimport {refuseDevice} from "../../../../pilot/classroom.mjs";',
    ],
    [
      "const store = new Store(directory),",
      'if (publicIP(host) && !authOptions.classroom) throw Error("公網主機需要班級入口。");\n  const store = new Store(directory),',
    ],
    [
      "req.socket.remoteAddress +",
      "(req.pilotSeat || req.socket.remoteAddress) +",
    ],
    [
      "req.mypadOrigin = originFor(req);",
      `if(authOptions.allow&&!authOptions.allow(req.socket.remoteAddress))fail("HOST","此裝置不在核准教學網段。");
 req.mypadOrigin = originFor(req);
 if(req.mypadOrigin!==(req.legacyOrigin||pilot.broker.origin))fail("HOST","請使用目前的看板網址。");`,
    ],
    ["mypad_session", "mypad_pilot_session"],
    [
      'const url = new URL(scheme + "://" + req.headers.host);',
      `const url = new URL(scheme + "://" + req.headers.host);
    if (authOptions.legacyBroker && tls && req.legacyOrigin === authOptions.legacyBroker.origin &&
        "https://" + req.headers.host === req.legacyOrigin) return req.legacyOrigin;
    if (authOptions.dedicated && tls && "https://" + req.headers.host === pilot.broker.origin)
      return pilot.broker.origin;`,
    ],
    [
      '"beginLogin",',
      '"beginSchoolLogin","finishSchoolLogin","cancelSchoolLogin","beginLogin",',
    ],
    [
      'if (name === "getPublicInfo") {',
      `if(["beginSchoolLogin","finishSchoolLogin","cancelSchoolLogin"].includes(name)){
   if(req.get("Origin")!==req.mypadOrigin)fail("ORIGIN","需要從原看板發起登入。");
   const browser=loginBrowserCookie(listenPort,!!tls).read(req.headers.cookie);
   value=await (req.legacyOrigin?legacyPilot:pilot).rpc(name,{boardId,browser,origin:req.mypadOrigin,args});
   if(value.token)rememberSession(res,value.token);
 }
 else if (name === "getPublicInfo") {`,
    ],
    [
      "loginProviders: auth.providers(),",
      "loginProviders: {...auth.providers(),google:true,school:pilot.broker.school,service:pilot.broker.site},",
    ],
    [
      '["finishLogin", "finishNtpcBrowserLogin",',
      '["getLoginAccounts","finishSchoolLogin","finishLogin", "finishNtpcBrowserLogin",',
    ],
    ["    prepareUpdate:", "    pilot,\n    prepareUpdate:"],
    ["store.prune();", "store.prune(); pilot.broker.prune(); legacyPilot?.broker.prune();"],
    [
      "res.json({ ok: true, value });",
      `if(value?.token&&value.identity&&["finishSchoolLogin","finishNtpcBrowserLogin","finishLogin"].includes(name)) authOptions.onSignedIn?.(value.identity.authProvider);
      res.json({ ok: true, value });`,
    ],
    [
      "const maintenance = maintenanceGate(app,",
      `if(authOptions.classroom) app.use(authOptions.classroom.middleware);
    app.use((req,res,next)=>{if(authOptions.allow&&!authOptions.allow(req.socket.remoteAddress))return refuseDevice(req,res);next()});
    const maintenance = maintenanceGate(app,`,
    ],
  ]);
  // 登入工作階段必須帶入該次身分限制，網頁提供的名稱或角色不能直接成為教師權限。
  edit("server/auth.mjs", [
    [
      'import { createHash } from "node:crypto";',
      'import { createHash } from "node:crypto";\nimport { completeLogin, sessionRole } from "../../../../pilot/roles.mjs";',
    ],
    [
      'this.store.put(\n      "session",',
      'this.store.transaction(() => this.store.put(\n      "session",',
    ],
    ["12 * 60 * 60 * 1000,\n    );", "12 * 60 * 60 * 1000,\n    ));"],
    ["{ identity: r.identity },", "completeLogin(this.store, r.identity),"],
    [
      "identity: { ...session.identity,",
      "identity: { ...sessionRole(this.store, session),",
    ],
    [
      "this.boards.canCreate(r.identity)",
      'boardId && this.boards.canCreate(this.session(token).identity)',
    ],
  ]);
  // 連結另一種登入方式只讓帳號取回原作品。電子郵件比對牽涉協同教師授權，不能順便替換成另一個帳號的權限。
  edit("server/identity-links.mjs", [
    ['emailVerified: provider === "google"', "emailVerified: false"],
    [
      "// Google 已驗證 Email 可授權協同教師；新北顯示用 Email 不自動取得既有 Google 權限。",
      "// 連結登入不更換原作者的聯絡信箱與授權。",
    ],
    [
      '{ ...target, ...(provider === "google" ? { email: profile.email, emailVerified: true } : {}) }',
      "{ ...target }",
    ],
    [
      'this.store.setting("owner")?.sub === base ||',
      'this.store.setting("schoolRole:" + base)?.role || this.store.setting("pilotTeachers",[]).includes(base) || this.store.setting("owner")?.sub === base ||',
    ],
  ]);
  // 新教室建置時先記下暫時擁有者，等首次登入才由 pilot/roles.mjs 完成移交。既有教室不得重新進入首次認領流程。
  edit("server/boards.mjs", [
    [
      "constructor(store) {",
      "constructor(store, classroomBoardURL) {\n    this.classroomBoardURL = classroomBoardURL;",
    ],
    [
      'return { url: this.url(this.store.setting("shareOrigin") || origin, id) };',
      `const share = { url: this.url(this.store.setting("shareOrigin") || origin, id) };
      // requireMember 已檢查本次身分。另限此看板教師取得暫時入口，不寫入資料庫。
      if (this.classroomBoardURL && C.isTeacher(b, identity))
        share.classUrl = this.classroomBoardURL(id);
      return share;`,
    ],
    ["initialize(identity) {", "initialize(identity, firstTeacher = false) {"],
    [
      'this.store.setSetting("owner", identity);',
      'this.store.setSetting("owner", identity);\n      if(firstTeacher) this.store.setSetting("workshopFirstTeacher",identity.sub);',
    ],
    [
      "const fail = C.fail;",
      'import { roleLabel } from "../../../../pilot/roles.mjs";\nconst fail = C.fail;',
    ],
    [
      "  canCreate(identity) {",
      `  canResumeTeacher(identity) {
    const entries = this.store.boards();
    return this.canCreate(identity, entries) || entries.some(r =>
      !r.meta.purged && r.meta.status !== "preparing" && C.isTeacher(r.data, identity));
  }
  canCreate(identity, entries) {
    const role = identity[Symbol.for("mypad.loginRole")] || this.store.setting("schoolRole:" + identity.sub)?.role;
    if (role) return role === "teacher";
    if(this.store.setting("pilotTeachers",[]).includes(identity.sub))return true;`,
    ],
    [
      "this.store.boards().some(r => C.isTeacher(r.data, identity))",
      " (entries || this.store.boards()).some(r => C.isOwner(r.data, identity))",
    ],
    [
      "return C.accountProfile(this.displayIdentity(identity));",
      "return { ...C.accountProfile(this.displayIdentity(identity)), loginRole: roleLabel(this, identity) };",
    ],
    [
      "identity: C.accountProfile(identity),",
      "identity: this.accountProfile(identity),",
    ],
    [
      "result.joinCode = row.meta.joinCode;",
      "result.schoolAssistant = !this.canCreate(identity);\n      result.joinCode = row.meta.joinCode;",
    ],
    [
      'if (name === "setDisplayName") {',
      `if (["copyBoard","beginCourseImport","uploadCourseFile","finishCourseImport","deleteBoard","restoreBoard","setCoTeacher"].includes(name)) this.requireCreator(identity);
    if (name === "setDisplayName") {`,
    ],
    [
      'if (input?.action === "add") {',
      `if (input?.action === "add") {
        if(this.store.setting("schoolRole:" + input.sub)?.role === "student")
          fail("FORBIDDEN","請先在教師主機的「登入身分」調整此帳號。");`,
    ],
  ]);
  // 擁有者以學生或協同教師身分登入時，也要受本次身分限制。這段和伺服器授權檢查必須一起維護。
  edit("web/core.js", [
    [
      "return !!identity?.sub && identity.sub === b.ownerSub;",
      'return !["student","assistant"].includes(identity?.[Symbol.for("mypad.loginRole")]) && !!identity?.sub && identity.sub === b.ownerSub;',
    ],
    [
      "export function isTeacher(b, identity) {",
      'export function isTeacher(b, identity) {\n  if(identity?.[Symbol.for("mypad.loginRole")] === "student")return false;',
    ],
  ]);
  for (const file of [
    "board-create-client.js",
    "board-copy-client.js",
    "course-client.js",
  ]) {
    edit("web/" + file, [
      [
        "context().board?.role === 'teacher'",
        "(context().board?.role === 'teacher' && !context().board?.schoolAssistant)",
      ],
    ]);
  }
  edit("web/board-delete-client.js", [
    [
      "function decorate(row, board) {",
      "function decorate(row, board) {\n    if (!canManage()) return;",
    ],
  ]);
  edit("web/co-teachers-client.js", [
    [
      'context().board?.role === "teacher" &&',
      'context().board?.role === "teacher" && !context().board?.schoolAssistant &&',
    ],
  ]);
  edit("web/teacher-home-client.js", [
    [
      "$('homeGreeting').textContent = '您好，'",
      "$('homeLoginRole').textContent = identity?.loginRole || '';\n      $('homeGreeting').textContent = '您好，'",
    ],
    [
      "$('homeGreeting').textContent = '';",
      "$('homeLoginRole').textContent = ''; $('homeGreeting').textContent = '';",
    ],
    [
      "button.hidden = !canCreate && ['owned', 'shared', 'trash'].includes(key);",
      "button.hidden = !canCreate && (['owned','trash'].includes(key) || (key === 'shared' && !live.some(b=>b.canManage)));",
    ],
    [
      "if (!canCreate && ['owned', 'shared', 'trash'].includes(filter))",
      "if (!canCreate && ['owned', 'trash'].includes(filter))",
    ],
  ]);
  // 在基底的新北帳號流程旁接入共用登入站。彈出視窗、回傳來源與逾時取消的實作集中在 pilot/client.js。
  edit("web/login-client.js", [
    [
      "export function setupLogin({",
      'import {schoolLogin} from "../../../../pilot/client.js";\nexport function setupLogin({',
    ],
    [
      "    phase = next;",
      '    phase = next;\n    if(next==="signedIn"||next==="checking")school.cancel();',
    ],
    [
      '    $("finishButton").disabled',
      '    school.show(next);\n    $("finishButton").disabled',
    ],
    [
      '  show("checking");',
      '  const school=schoolLogin({api,providers:()=>providers,sessionToken,accept,afterLogin,signedIn,target,flush,handle});\n  show("checking");',
    ],
    [
      "    hasOwnerSetup:",
      "    hasPilotSetup:school.owner,\n    hasOwnerSetup:",
    ],
  ]);
  // 接通本機 Google 登入與既有看板控制器。修改登入完成後的導向時要保留原分頁的工作階段。
  edit("web/client.js", [
    [
      `    // 學生從課程網址登入也先選課；完成交接、保存 session 後才換路由，
    // 避免破壞綁定原課程的登入驗證。文字雲及嵌入活動維持指定目的地。
    if (result?.landingView === "home" && !embedMode && !wordCloudUI.pendingTarget()) {`,
      `    // 指定看板的掃碼登入須留在該課程。未加入者會由伺服器要求輸入該板代碼。
    if (result?.landingView === "home" && homeIntent && !wordCloudUI.pendingTarget()) {`,
    ],
    [
      "選擇自己的登入方式，即可查看您管理或已加入的所有看板。",
      "MyPad登入",
    ],
    [
      "!info.ready && !loginUI.hasOwnerSetup()",
      "!info.ready && !loginUI.hasPilotSetup() && !loginUI.hasOwnerSetup()",
    ],
    [
      "請老師回到桌面 MyPad，按「使用新北帳號建立教學空間」完成首次登入。",
      "請教師使用教師主機所顯示的認領連結建立教學空間。",
    ],
    [
      "body: JSON.stringify({ boardId: requestBoardId, name, args }),",
      'signal: (name.endsWith("SchoolLogin") || name.endsWith("AccountLink")) ? AbortSignal.timeout(18000) : undefined,\n    body: JSON.stringify({ boardId: requestBoardId, name, args }),',
    ],
  ]);
  // 分享視窗、投影與下載的圖片及 PDF 共用同一張 QR 畫布。
  // 公網主機另提供本次課堂的入口，嵌入程式碼仍只使用不帶邀請的原始網址。
  edit("web/share-client.js", [
    ['  let url = "",', '  let url = "", embedURL = "",'],
    [
      `    url = "";
  }
  async function getURL() {
    if (url) return url;
    url = canonicalURL(
      window.MYPAD_DEMO
        ? location.href
        : (await api("getShareInfo", context().token)).url,
    );`,
      `    url = embedURL = $("shareURL").value = "";
    $("qrCanvas").width = 0;
  }
  async function getURL(reload = false) {
    if (url && !reload) return url;
    const generation = epoch, token = context().token;
    const share = window.MYPAD_DEMO
      ? { url: location.href }
      : await api("getShareInfo", token);
    if (generation !== epoch || token !== context().token) return "";
    embedURL = canonicalURL(share.url);
    const forClass = !document.body.dataset.embed && context().board?.role === "teacher";
    url = forClass && share.classUrl ? share.classUrl : embedURL;`,
    ],
    [
      "      await getURL();\n      if (",
      "      await getURL(true);\n      if (",
    ],
    ['.value = embedCode(\n        url,', '.value = embedCode(\n        embedURL,'],
    [
      "  function sync() {\n    invitation.sync();",
      `  function sync() {
    if (url !== embedURL && context().board?.role !== "teacher") reset();
    invitation.sync();`,
    ],
  ]);
  edit("web/share-invitation.js", [
    ["import { canonicalURL } from './share-data.js';", ""],
    [
      `    let url = '';
    try {
      if (getURL()) url = canonicalURL(getURL());
    } catch {}`,
      "    const url = getURL(); // 已由分享視窗處理，再清理一次會移除班級入口片段。",
    ],
    ["請使用自己的 Google 帳號登入，再輸入班級代碼加入。", "請用 Google 或新北市教育帳號登入，依提示輸入班級代碼。"],
  ]);
  edit("web/word-cloud-client.js", [
    [
      "link = wordCloudURL(result.url, a.id);",
      `link = wordCloudURL(result.url, a.id);
      if (result.classUrl) link = result.classUrl + '&wordcloud=' + a.id;`,
    ],
  ]);
  edit("web/share-qr.js", [
    ["掃描 QR 碼 → Google 登入 → 輸入班級代碼", "掃碼登入 → 依提示輸入班級代碼。重啟看板後請掃新碼。"],
  ]);
  edit("web/account-links-client.js", [
    [
      '$("accountLinksIdentity").textContent = [',
      `$("schoolLink").hidden=result.identity.authProvider!=="ntpc"||result.linked.includes("google");
 $("schoolIdentifier").textContent=result.identity.sub;
 $("accountLinksIdentity").textContent = [`,
    ],
    [
      "'MyPad 登入方式：新北教育帳號'",
      'result.identity.authProvider==="google"?"Google 帳號":"新北市教育帳號", result.identity.loginRole, result.linked.length>1?"已連結兩種登入方式":""',
    ],
  ]);
  // 看板是每次從上游重新解出的副本。共用啟動器的靜態署名，避免兩個入口的內容不同步。
  const launcher = readFileSync(
    path.join(import.meta.dirname, "../desktop/index.html"), "utf8",
  ).replaceAll("\r\n", "\n");
  const credit = launcher.match(
    /<footer class="maker-credit"[^>]*>[\s\S]*?<\/footer>/,
  )?.[0];
  if (!credit) throw Error("找不到 MyPad 製作者署名，請檢查 desktop/index.html。");
  edit("web/Index.html", [
    [
      "用平板或手機掃碼開啟看板。iPad 請用 Safari，登入後依提示輸入班級代碼。",
      "iPad 掃碼後請用 Safari 登入，依提示輸入老師提供的班級代碼。公網主機重啟看板後，請老師重新分享新碼。",
    ],
    [
      '      </aside>\n      <div class="home-content">',
      `        ${credit}
      </aside>
      <div class="home-content">`,
    ],
    [
      '<div class="drawer-body" tabindex="0"',
      `${credit}
        <div class="drawer-body" tabindex="0"`,
    ],
    [
      '<p id="homeEmail" class="home-email"></p>',
      '<p id="homeEmail" class="home-email"></p><p id="homeLoginRole" aria-label="登入身分"></p>',
    ],
    [
      "更新會保留課程、附件、登入設定與 HTTPS 憑證；安裝前自動備份，不在上課中強制重啟。",
      "MyPad 會保留教室資料與憑證。請在課後先停止看板，備份重要資料再安裝。",
    ],
    [">下載安裝程式</a>", ">查看 MyPad 發布紀錄</a>"],
    [
      "<h2>歡迎來到班級共學牆</h2>",
      `<p class="hint">MyPad登入</p><h2 id="schoolName">請選擇登入方式</h2>`,
    ],
    [
      "使用自己的新北市教育帳號，進入「我的看板」。",
      "選擇登入方式，進入「我的看板」。",
    ],
    [
      '<button id="ntpcLoginButton"',
      `<button id="schoolGoogle" hidden>使用 Google 帳號登入</button>
 <button class="secondary" id="ntpcLoginButton"`,
    ],
    [
      "作品保存在老師的 Windows\n        電腦。若需沿用未綁定的舊帳號，請由原教師在本機管理程式核對並轉換。",
      "各校教師可用個人或學校 Google 帳號，免事先邀請。學校帳號須符合校方政策。作品保存在教師主機，登入不授權雲端硬碟。已有新北帳號的使用者，請先用新北入口登入，再到「登入帳號資訊」連結 Google。",
    ],
    [
      '<details id="loginFallback">',
      '<p role="alert" id="schoolError"></p><details id="loginFallback">',
    ],
    ["已完成登入，回到這裡接續", "已完成新北登入，回到這裡接續"],
    [
      "使用新北市教育帳號登入，課程與作品保存在老師電腦。",
      "課程與作品保存在教師主機。",
    ],
    ["仍須新北登入", "仍須登入"],
    ["使用新北教育帳號登入<br", "選擇登入方式<br"],
    [
      '<dialog id="accountLinksDialog"',
      `<dialog id="schoolWait" aria-labelledby="schoolWaitTitle">
 <h2 id="schoolWaitTitle">Google 登入</h2>
 <p id="schoolStatus" role="status"></p>
 <div class="login-options">
 <button id="schoolReceive" hidden>接回登入</button>
 <button id="schoolCancel" class="secondary">取消登入</button>
 </div></dialog>
 <dialog id="accountLinksDialog"`,
    ],
    [
      '<h2 id="accountLinksTitle">新北教育帳號</h2>',
      '<h2 id="accountLinksTitle">登入帳號資訊</h2>',
    ],
    [
      "<p>目前使用新北市教育帳號登入。既有課程與作品保存在老師電腦。</p>",
      `<details><summary>帳號識別碼</summary><code id="schoolIdentifier"></code></details>
 <button type="button" id="schoolLink" hidden>連結 Google 帳號</button>`,
    ],
    [
      "若看不到以前的課程，請由原教師在本機管理程式「舊帳號轉換」核對身分。",
      "連結後可用兩種方式登入同一個身分。已有作品的帳號無法直接合併。",
    ],
  ]);
  edit("web/board-scroll.js", [
    [
      "  const step = () => {",
      `  const step = (direction = 1) => {
    // 欄寬隨標題改變。依畫面上的欄首移動，已包含看板縮放和欄距。
    if (board.dataset.layout === 'columns') {
      const style = getComputedStyle(board);
      const inset = parseFloat(style.paddingLeft);
      const start = board.getBoundingClientRect().left + inset;
      const available = Math.max(1, board.clientWidth - inset - parseFloat(style.paddingRight));
      let distance = Infinity;
      for (const column of board.children) {
        if (!column.matches('.column, .add-column-slot')) continue;
        const offset = (column.getBoundingClientRect().left - start) * direction;
        if (offset > 1) distance = Math.min(distance, offset);
      }
      // 欄位放得下就跳到下一個欄首，欄距與像素取整不應多佔一次翻頁。
      // 只有超寬欄位需要分段捲動，避免跳過畫面外的內容。
      const gap = parseFloat(style.columnGap) || 0;
      return distance <= available + gap + 1 ? distance : available;
    }`,
    ],
    ["board.scrollLeft -= step();", "board.scrollLeft -= step(-1);"],
    ["PageUp: board.scrollLeft - step(),", "PageUp: e.key === 'PageUp' && board.scrollLeft - step(-1),"],
    ["PageDown: board.scrollLeft + step(),", "PageDown: e.key === 'PageDown' && board.scrollLeft + step(),"],
  ]);
  edit("web/styles.css", [
    [
      ".column-header h2 {\n  overflow-wrap: anywhere;\n}",
      `.column-header h2 {
  overflow-wrap: anywhere;
}
/* 欄名、貼文數與按鈕一起決定所需寬度。短標題保留原本的標準／寬版欄寬。
   貼文、排程及分組提示只跟隨欄寬，避免單篇長文或圖片撐大整欄。 */
.board[data-layout="columns"] > .column {
  min-width: max-content;
}
.board[data-layout="columns"] > .column > :not(.column-header),
.board[data-layout="columns"] .column-header > .group-column-badge {
  contain: inline-size;
}
.board[data-layout="columns"] .column-header > h2 {
  white-space: nowrap;
  flex: 1 0 auto;
}`,
    ],
    [
      ".settings-nav-note {\n  font-size:",
      `.maker-credit {
  display: grid;
  gap: 2px;
  color: #465870;
  font-family: "Segoe UI", Arial, "Microsoft JhengHei", sans-serif;
  font-size: 12px;
  line-height: 1.6;
  letter-spacing: normal;
  overflow-wrap: anywhere;
}
.maker-credit a {
  color: #15548d;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.maker-credit a:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.home-sidebar > .maker-credit {
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px solid #dfe7e1;
}
/* 署名獨占一列，清單可捲動到最後一個按鈕，右側內容維持全高。 */
.settings-shell { grid-template-rows: minmax(0, 1fr) auto; }
.settings-shell > .maker-credit {
  grid-row: 2;
  padding: 10px 12px;
  border-top: 1px solid #dfe5ec;
  border-right: 1px solid #dfe5ec;
  background: #edf0f5;
}
.settings-shell > .drawer-body { grid-area: 1 / 2 / -1 / 3; }
@media (min-width: 681px) and (max-height: 900px) {
  .settings-nav { padding-block: 10px; }
  .settings-nav button { padding-block: 9px; min-height: 44px; }
  .settings-nav .settings-nav-note { margin: 10px 14px 0; }
}
.settings-nav-note {
  font-size:`,
    ],
    [
      `.settings-shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }`,
      `.settings-shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto;
  }
  .settings-shell > .drawer-body { grid-area: auto; }
  .settings-shell > .maker-credit {
    grid-row: 3;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 2px 12px;
    padding: 8px 12px;
    border-right: none;
  }`,
    ],
    [
      ".login-options {",
      `#schoolIdentifier,#schoolName { overflow-wrap:anywhere }
 #homeLoginRole:not(:empty){margin:0 0 10px;padding:3px 10px;display:inline-block;color:#10574f;background:#dbf2ec;border-radius:10px;font-weight:600;font-size:14px}
 #homeLoginRole:empty{display:none}
 #schoolWait {width:min(420px,90vw);max-height:85vh;overflow:auto}
 #schoolLink {margin:16px 0;min-height:46px}
 #loginPanel .login-options,#schoolWait .login-options {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}
 .login-options button {min-height:48px;white-space:normal;overflow-wrap:anywhere}
 #schoolError {color:#9e2626}
 .login-options {`,
    ],
  ]);
  // 桌面版只在啟動程式管理更新。每次建置都在固定基底的副本移除入口及 RPC。
  function prune(file,text){
   const rules={
   'web/Index.html':[/^ +<dialog id="softwareUpdateDialog"[\s\S]*?<\/dialog>\n/m,/^ +<button id="(?:homeSoftwareUpdate|softwareUpdateButton)".*\n/gm],
   'web/styles.css':[/^ +#softwareUpdateDialog,\n/m,/,#softwareUpdateButton/g],
   'web/client.js':[/^.*(?:setupSoftwareUpdates|softwareUpdateUI\.).*\n/gm],
   'server/server.mjs':[/^.*(?:import \{ SoftwareUpdates \}|openUpdates = null|const softwareUpdates = new |else if \(name === "(?:getSoftwareUpdateInfo|openSoftwareUpdate)"\)|value = softwareUpdates\.).*\n/gm]
   }
   let t=text
   for (const rule of rules[file])t=t.replace(rule,'')
   if(/software[-]?update|openUpdates|軟體更新/i.test(t)||text===t)throw Error('請重新核對 '+file)
   return t
  }
  for (const name of ["web/Index.html", "web/styles.css", "web/client.js", "server/server.mjs"]) {
    const dest = path.join(dir, "src", name);
    writeFileSync(dest, prune(name, readFileSync(dest, "utf8").replaceAll("\r\n","\n")));
  }
  unlinkSync(path.join(dir, "src/web/software-update-client.js"));
  unlinkSync(path.join(dir, "src/server/software-updates.mjs"));
}
