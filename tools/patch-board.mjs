import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
// Apply only to the disposable source archive, never to another checkout.
export function patch(dir) {
  if (
    path.resolve(dir) !== path.resolve(import.meta.dirname, "../.local/board")
  )
    throw Error("Unexpected build path");
  function edit(file, changes) {
    const dest = path.join(dir, "src", file);
    let text = readFileSync(dest, "utf8").replaceAll("\r\n", "\n");
    for (const [anchor, body] of changes) {
      if (!text.includes(anchor))
        throw Error("Unexpected upstream " + file + " " + anchor);
      text = text.replaceAll(anchor, () => body);
    }
    writeFileSync(dest, text);
  }
  edit("server/server.mjs", [
    [
      "const app = express();",
      `const app = express();
 const pilot=authOptions.pilot&&tls?createPilot({broker:authOptions.pilot,auth,store}):null;
 if(!pilot)throw Error("共用登入試辦版需要註冊主機及 HTTPS。");`,
    ],
    [
      'import express from "express";',
      'import express from "express";\nimport {createPilot} from "../../../../pilot/integration.mjs";\nimport {publicIP} from "../../../../pilot/address.mjs";',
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
 if(req.mypadOrigin!==pilot.broker.origin)fail("HOST","請使用登記的試辦看板網址。");`,
    ],
    ["mypad_session", "mypad_pilot_session"],
    [
      '"beginLogin",',
      '"beginSchoolLogin","finishSchoolLogin","cancelSchoolLogin","beginLogin",',
    ],
    [
      'if (name === "getPublicInfo") {',
      `if(["beginSchoolLogin","finishSchoolLogin","cancelSchoolLogin"].includes(name)){
   if(req.get("Origin")!==req.mypadOrigin)fail("ORIGIN","需要從原看板發起登入。");
   const browser=loginBrowserCookie(listenPort,!!tls).read(req.headers.cookie);
   value=await pilot.rpc(name,{boardId,browser,origin:req.mypadOrigin,args});
   if(value.token)rememberSession(res,value.token);
 }else if(name==="beginTeacherDrive"||name==="openSoftwareUpdate")fail("PILOT","試辦版未開放雲端硬碟或正式版更新。");
 else if (name === "getPublicInfo") {`,
    ],
    [
      "loginProviders: auth.providers(),",
      "loginProviders: {...auth.providers(),google:true,school:pilot.broker.school,service:pilot.broker.site},",
    ],
    [
      '["finishLogin", "finishNtpcBrowserLogin",',
      '["finishSchoolLogin","finishLogin", "finishNtpcBrowserLogin",',
    ],
    ["    prepareUpdate:", "    pilot,\n    prepareUpdate:"],
    ["store.prune();", "store.prune(); pilot.broker.prune();"],
    ["res.json({ ok: true, value });",`if(value?.token&&value.identity&&["finishSchoolLogin","finishNtpcBrowserLogin","finishLogin"].includes(name)) authOptions.onSignedIn?.(value.identity.authProvider);
      res.json({ ok: true, value });`],
    ['const maintenance = maintenanceGate(app,',`if(authOptions.classroom) app.use(authOptions.classroom.middleware);
    app.use((req,res,next)=>{if(authOptions.allow&&!authOptions.allow(req.socket.remoteAddress))return res.status(403).end();next()});
    const maintenance = maintenanceGate(app,`],
  ]);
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
      'this.store.setting("pilotTeachers",[]).includes(base) || this.store.setting("owner")?.sub === base ||',
    ],
  ]);
  edit("server/boards.mjs", [
    [
      "  canCreate(identity) {",
      '  canCreate(identity) {\n    if(this.store.setting("pilotTeachers",[]).includes(identity.sub))return true;',
    ],
  ]);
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
  edit("web/client.js", [
    [
      "選擇自己的登入方式，即可查看您管理或已加入的所有看板。",
      "MyPad 共用登入試辦版 · 限成人測試",
    ],
    [
      "!info.ready && !loginUI.hasOwnerSetup()",
      "!info.ready && !loginUI.hasPilotSetup() && !loginUI.hasOwnerSetup()",
    ],
    [
      "請老師回到桌面 MyPad，按「使用新北帳號建立教學空間」完成首次登入。",
      "請教師使用試辦主機所顯示的認領連結建立教學空間。",
    ],
    [
      "body: JSON.stringify({ boardId: requestBoardId, name, args }),",
      'signal: (name.endsWith("SchoolLogin") || name.endsWith("AccountLink")) ? AbortSignal.timeout(18000) : undefined,\n    body: JSON.stringify({ boardId: requestBoardId, name, args }),',
    ],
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
      'result.identity.authProvider==="google"?"Google 帳號":"新北市教育帳號", result.linked.length>1?"已連結兩種登入方式":""',
    ],
  ]);
  edit("web/Index.html", [
    [
      "<h2>歡迎來到班級共學牆</h2>",
      `<p class="hint">共用登入試辦版 · 限成人測試</p><h2 id="schoolName">登入試辦版</h2>`,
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
      "作品保存在教師的試辦主機。Google 登入不授權雲端硬碟。已有新北帳號的使用者，請先用新北入口登入，再到「登入帳號資訊」連結 Google。",
    ],
    [
      '<details id="loginFallback">',
      '<p role="alert" id="schoolError"></p><details id="loginFallback">',
    ],
    ["已完成登入，回到這裡接續", "已完成新北登入，回到這裡接續"],
    [
      "使用新北市教育帳號登入，課程與作品保存在老師電腦。",
      "課程與作品保存在教師試辦主機。",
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
      `<details><summary>試辦身分識別碼</summary><code id="schoolIdentifier"></code></details>
 <button type="button" id="schoolLink" hidden>連結 Google 帳號</button>`,
    ],
    [
      "若看不到以前的課程，請由原教師在本機管理程式「舊帳號轉換」核對身分。",
      "連結後可用兩種方式登入同一個身分。已有作品的帳號無法直接合併。",
    ],
  ]);
  edit("web/styles.css", [
    [
      ".login-options {",
      `#schoolIdentifier,#schoolName { overflow-wrap:anywhere }
 #schoolWait {width:min(420px,90vw);max-height:85vh;overflow:auto}
 #schoolLink {margin:16px 0;min-height:46px}
 #loginPanel .login-options,#schoolWait .login-options {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}
 .login-options button {min-height:48px;white-space:normal;overflow-wrap:anywhere}
 #homeTeacherDrive,#homeSoftwareUpdate,#teacherDriveButton,#softwareUpdateButton {display:none!important}
 #schoolError {color:#9e2626}
 .login-options {`,
    ],
  ]);
}
