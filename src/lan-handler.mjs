import { randomBytes } from "node:crypto";
import { html, info, notice } from "./view.mjs";
const controls = `
const form=document.querySelector('form'), check=document.getElementById('check'), statusText=document.querySelector('output');
let sent=false, busy=false;
form.addEventListener('submit',()=>{
 sent=true; statusText.textContent='請到新分頁完成 Google 登入，再回到這一頁。';
 form.hidden=true; form.style.display='none'; check.hidden=false;
});
async function checkStatus(){
 if(!sent||busy)return;
 busy=true;
 check.disabled=true;
 try{
  const res=await fetch('/check',{method:'POST',headers:{'X-Lab':'check'},cache:'no-store'});
  const body=await res.json();
  if(res.ok&&body.status==='verified'){
   sent=false; check.hidden=true; statusText.textContent='校內主機已確認 Google 登入成功。';
  }else if(res.status===202){
   statusText.textContent='尚未收到登入結果。請完成 Google 登入後再確認。';
  }else if(res.status===410){
   sent=false; check.hidden=true; statusText.textContent='登入已結束或逾時，請重新開始。';
  }else throw new Error();
 }catch{statusText.textContent='暫時無法連線，請再按一次確認。'}
 finally {busy=false;check.disabled=false}
}
check.addEventListener('click',checkStatus);
window.addEventListener('focus',checkStatus);
window.addEventListener('pageshow',checkStatus);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkStatus()});
`;
export function localHandler(origin, service, key, request = fetch) {
  // 本機分頁與登入站各有自己的來源。轉交登入狀態時要核對這一次配對，不能用最後一位登入者代替。
  if (
    new URL(origin).origin !== origin ||
    !origin.startsWith("https://") ||
    new URL(service).origin !== service ||
    !service.startsWith("https://") ||
    !/^[\w-]{43}$/.test(key)
  )
    throw Error("Invalid lab configuration");
  const sessions = new Map();
  const relay = (path, body) =>
    request(service + path, {
      method: "POST",
      headers: { Authorization: "Bearer " + key },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  return async function handle(req) {
    const url = new URL(req.url);
    const common = {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": `default-src 'none'; base-uri 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action ${service}`,
    };
    const show = (title, body, code = 200, cookie, head) =>
      new Response(html(title, body, head), {
        status: code,
        headers: {
          ...common,
          "Content-Type": "text/html; charset=utf-8",
          ...(cookie ? { "Set-Cookie": cookie } : {}),
        },
      });
    const outcome = (status, code) =>
      Response.json({ status }, { status: code, headers: common });
    if (url.origin !== origin) return outcome("forbidden", 403);
    for (const [id, session] of sessions)
      if (session.until <= Date.now()) sessions.delete(id);
    if (req.method === "GET" && Object.hasOwn(info, url.pathname))
      return show(...info[url.pathname]);
    if (req.method === "GET" && url.pathname === "/control.js")
      return new Response(controls, {
        headers: {
          ...common,
          "Content-Type": "application/javascript; charset=utf-8",
        },
      });
    if (req.method === "GET" && url.pathname === "/") {
      if (sessions.size >= 128)
        return show("目前登入人數已滿", "<p>請五分鐘後再試。</p>", 429);
      try {
        const res = await relay("/lab/create");
        if (!res.ok) throw Error();
        const { start, poll } = await res.json();
        if (!/^[\w-]{43}$/.test(start) || !/^[\w-]{43}$/.test(poll))
          throw Error();
        const id = randomBytes(32).toString("base64url");
        sessions.set(id, { poll, until: Date.now() + 300000 });
        return show(
          "校內帳號連線",
          `<p>Google 登入會在新分頁開啟。完成後請回到這個分頁確認結果。</p>
      <form action="${service}/begin" method="post" target="_blank" rel="noopener noreferrer">
       <input type="hidden" name="start" value="${start}"><button>前往 Google 登入 ↗</button>
      </form>
      <button id="check" hidden>確認登入結果</button><output aria-live="polite"></output>
      <p><a href="/">重新開始</a></p>${notice}`,
          200,
          `__Host-lab_lan=${id}; Path=/; HttpOnly; Secure; Max-Age=300; SameSite=Strict`,
          '<style>[hidden]{display:none!important}</style><script defer src="/control.js"></script>',
        );
      } catch {
        return show(
          "暫時無法建立連線",
          "<p>請確認共用站已啟用 Google 登入及主機配對，再重新整理。</p>",
          503,
        );
      }
    }
    if (req.method === "POST" && url.pathname === "/check") {
      if (
        req.headers.get("Origin") !== origin ||
        req.headers.get("X-Lab") !== "check"
      )
        return outcome("forbidden", 403);
      const id = req.headers
        .get("Cookie")
        ?.match(/(?:^|;\s*)__Host-lab_lan=([\w-]{43})(?:;|$)/)?.[1];
      const session = sessions.get(id);
      if (!session) return outcome("expired", 410);
      if (session.busy) return outcome("pending", 202);
      session.busy = true;
      try {
        const res = await relay(
          "/lab/check",
          new URLSearchParams({ poll: session.poll }),
        );
        if (res.status === 202) return outcome("pending", 202);
        if (res.status === 410) {
          sessions.delete(id);
          return outcome("expired", 410);
        }
        if (res.status !== 200 || (await res.json()).status !== "verified")
          return outcome("unavailable", 503);
        sessions.delete(id);
        return outcome("verified", 200);
      } catch {
        return outcome("unavailable", 503);
      } finally {
        session.busy = false;
      }
    }
    return outcome("not_found", 404);
  };
}
