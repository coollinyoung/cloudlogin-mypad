import { registerEntryRetry, serveEntryRetry } from "./connection-retry.mjs";
import { privateIP, classroomPublic } from "./address.mjs";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const token = () => randomBytes(32).toString("base64url");
const cookie = "__Host-mypad_class=";
const valid = (value) => typeof value === "string" && /^[\w-]{43}$/.test(value);
const matches = (a, b) =>
  valid(a) && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// The invitation stays in the fragment until a same-origin request exchanges it.
// A separate, non-persistent signing key makes all passes invalid on restart.
export function createClassroom(origin, { localIP, legacy, single = false } = {}) {
  // 同一邀請可以給全班掃描。每個瀏覽器換得獨立通行證，重啟即失效，通行證本身不授予看板角色。
  const target = new URL(origin);
  if (target.origin !== origin || target.protocol !== "https:")
    throw Error("班級入口需要 HTTPS。");
  const invitation = token();
  const url = origin + "/class#" + invitation;
  // 啟動器只分享班級入口。老師在看板內分享時，將目的地也放在片段，
  // 讓首次掃碼的 Safari 先換取通行證，再由看板檢查登入與班級資格。
  function boardURL(id) {
    if (typeof id !== "string" || (id !== "" && !/^[a-f0-9]{64}$/.test(id)))
      throw Error("看板識別碼不正確。");
    return url + "&board=" + (id || "default");
  }
  const signingKey = randomBytes(32);
  const sign = (seat) =>
    createHmac("sha256", signingKey).update(seat).digest("base64url");
  function readPass(req) {
    const raw = (req.headers.cookie || "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(cookie))
      ?.slice(cookie.length);
    if (raw?.length !== 87) return;
    const [seat, tag] = raw.split(".");
    if (valid(seat) && matches(tag, sign(seat))) return seat;
  }
  function issuePass(res, seat) {
    res.set(
      "Set-Cookie",
      cookie +
        seat +
        "." +
        sign(seat) +
        "; Path=/; Secure; HttpOnly; SameSite=Lax",
    );
  }
  function middleware(req, res, next) {
    res.set("Cache-Control", "no-store");
    res.set("Referrer-Policy", "no-referrer");
    res.set("X-Content-Type-Options", "nosniff");
    const remote = req.socket.remoteAddress?.replace(/^::ffff:/, "");
    if (localIP) {
      // 原 IP 保留原來的子網限制。試辦網域即使在同一網段也必須先換通行證。
      if (req.headers.host === localIP + ":" + target.port &&
          target.hostname !== localIP && !req.socket.servername && legacy(remote)) {
        req.legacyOrigin = "https://" + req.headers.host;
        return next();
      }
      if (req.headers.host !== target.host || !(privateIP(remote) || (classroomPublic(localIP) && classroomPublic(remote))) ||
          (single && !legacy(remote)) ||
          (target.hostname !== localIP && req.socket.servername !== target.hostname))
        return refuseDevice(req,res);
      if (target.hostname === localIP && legacy(remote) && req.path !== "/class")
        return next();
    }
    if (req.headers.host !== target.host) return refuseDevice(req,res);
    if (
      req.method === "GET" &&
      req.originalUrl === "/health" &&
      remote === (localIP || target.hostname)
    )
      return next();
    const desktop = localIP && target.hostname !== localIP && req.socket.encrypted &&
      remote === localIP && req.socket.localAddress?.replace(/^::ffff:/, "") === localIP;
    if (desktop && serveEntryRetry(req, res)) return;
    if (req.originalUrl === "/class") {
      if (req.method === "GET") {
        const nonce = token();
        res.set(
          "Content-Security-Policy",
          `default-src 'none'; worker-src ${desktop ? "'self'" : "'none'"}; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
        );
        return res.type("html")
          .send(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>MyPad 班級入口</title>
<style>body{font:18px/1.7 system-ui;color:#15354d;background:#f2f6f8;margin:14vh auto;max-width:30em;padding:0 24px}b{color:#09685c}h1{font-size:1.55em;margin:.4em 0}</style>
<b>MyPad</b><h1>班級入口</h1><p id="state" role="status">正在開啟看板…</p>
<noscript>請使用允許 JavaScript 的 Safari 開啟班級入口。</noscript>\n<script nonce="${nonce}">
// 同一個 Safari 分頁掃完失效的碼再掃新碼時，可能只改變片段而不重新載入頁面。
${desktop ? registerEntryRetry : ""}
let attempt=0;
async function enter(){
 const current=++attempt;
 const entry=/^#([A-Za-z0-9_-]{43})(?:&board=(default|[a-f0-9]{64})(?:&wordcloud=([a-f0-9]{64}))?|&vault=(save|load))?$/.exec(location.hash);
 const message=document.getElementById('state');
 history.replaceState(null,'','/class');
 message.textContent='正在開啟看板…';
 try {
  if(!entry) throw Error();
  const [,key,board,activity,vault]=entry;
  const target=new URL('/',location.origin);
  if(!board) target.searchParams.set('view','home');
  else if(board==='default') target.searchParams.set('view','board');
  else target.searchParams.set('board',board);
  if(vault) target.searchParams.set('vault',vault);
  if(activity) target.searchParams.set('wordcloud',activity);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  const reply=await fetch('/class',{method:'POST',headers:{'X-MyPad-Class':key},redirect:'error',signal:controller.signal})
    .finally(()=>clearTimeout(timer));
  if(current===attempt && reply.status===204) {
  ${desktop ? "await entryRetryReady;" : ""}
  if(current===attempt) return location.replace(target.href);
 }
 } catch {}
 if(current!==attempt) return;
 message.textContent=${JSON.stringify(desktop
   ? "這個入口已失效。請回到 MyPad，按「開啟我的看板」，再以原本的教師帳號登入。"
   : "無法使用這個入口，請確認網路並掃描老師目前顯示的看板 QR Code。")};
}
window.addEventListener('hashchange',enter);
enter();
</script></html>`);
      }
      if (
        req.method !== "POST" ||
        req.headers.origin !== origin ||
        !matches(req.headers["x-mypad-class"], invitation)
      )
        return res.status(403).end();
      issuePass(res, readPass(req) || token());
      return res.status(204).end();
    }
    const seat = readPass(req);
    if (seat) {
      req.pilotSeat = seat;
      return next();
    }
    // 換網卡重啟會撤銷舊班級碼。只有專屬網址本機首頁能以仍有效的教師登入重建通行證。
    // 此通行證只供瀏覽器進入教室，API 仍須逐次驗證登入及各看板權限。
    if (desktop && req.method === "GET" && req.originalUrl === "/?view=home") {
      if (req.canResumeTeacher?.() === true) {
        req.pilotSeat = token();
        issuePass(res, req.pilotSeat);
        return next();
      }
      return res.status(403).type("html").send(
        '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MyPad 教師登入</title><main style="font:18px/1.7 system-ui;margin:15vh 8%"><h1>請重新開啟我的看板</h1><p>請回到 MyPad 啟動程式，按「開啟我的看板」，再以原本的教師帳號登入。請允許瀏覽器使用 Cookie。</p></main></html>',
      );
    }
    // A cross-site OpenID form POST may omit Lax cookies. The callback verifies
    // state and signature; exchanging its result still requires both browser cookies.
    if (req.method === "POST" && req.path === "/auth/ntpc/callback")
      return next();
    if (req.method === "GET" && req.path === "/")
      return res
        .status(403)
        .type("html")
        .send(
          '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MyPad 班級入口</title><p style="font:18px/1.7 system-ui;margin:15vh 8%">請掃描老師目前顯示的看板 QR Code，並允許 Safari 使用 Cookie。</p></html>',
        );
    return refuseDevice(req,res);
  }
  return { url, boardURL, middleware };
}

// TLS 握手完成後才能顯示診斷。拒絕頁不讀取教室、網址參數或帳號。
export function refuseDevice(req,res) {
  res.status(403).set("Cache-Control","no-store").set("Referrer-Policy","no-referrer")
    .set("Content-Security-Policy","default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  if (req.method !== "GET" || req.path.startsWith("/api/") || req.path.startsWith("/static/"))
    return res.end();
  return res.type("html").send(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>MyPad 連線提示</title>
<main><h1>這台裝置目前無法進入看板</h1><p>請確認連上校內 Wi-Fi，使用 Safari 掃描老師目前顯示的看板 QR Code。</p>
<p>若仍無法進入，請老師檢查「限定一台 iPad」、跨網段邀請及校園連線設定。</p></main></html>`);
}
