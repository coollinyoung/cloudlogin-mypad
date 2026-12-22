import { createRemoteJWKSet, jwtVerify } from "jose";
import { html, info, notice, workspaceHelp } from "./view.mjs";
import { schoolFlow, safe } from "./schools.mjs";
import { registry } from "./registry.mjs";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
  { timeoutDuration: 5500 },
);
const ttl = 300;
const tokenRE = /^[A-Za-z0-9_-]{43}$/;
const encode = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const digest = async (str) =>
  encode(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)));
import { schoolDisplay, roomDisplay } from "../pilot/product.mjs";
const cookieName = "__Host-mypad_lab";
const sessionCookie = (s, life) =>
  `${cookieName}=${s}; Path=/; Max-Age=${life}; HttpOnly; Secure; SameSite=None`;
const headers = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Robots-Tag": "noindex, nofollow",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://accounts.google.com; script-src https://accounts.google.com/gsi/client; style-src 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; img-src 'self' data: https://*.googleusercontent.com https://accounts.google.com",
};
function page(title, body, status = 200, cookie, head = "") {
  return new Response(html(title, body, head), {
    status,
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      ...(cookie ? { "Set-Cookie": cookie } : {}),
    },
  });
}
const json = (data, status = 200) => Response.json(data, { status, headers });
const fail = (status = 400) =>
  page(
    "這次登入未完成",
    "<p>請回到原來的分頁，重新登入。若多次失敗，請確認瀏覽器允許網站 Cookie，並請管理者檢查 Google 登入設定。</p>",
    status,
    sessionCookie("", 0),
  );
function cookie(req, key) {
  const items = (req.headers.get("cookie") || "")
    .split(";")
    .map((x) => x.trim())
    .filter((x) => x.startsWith(key + "="));
  return items.length === 1 ? items[0].slice(key.length + 1) : "";
}
async function form(req) {
  if (
    !(req.headers.get("content-type") || "")
      .toLowerCase()
      .startsWith("application/x-www-form-urlencoded")
  )
    return null;
  if (Number(req.headers.get("content-length")) > 16384 || !req.body)
    return null;
  const reader = req.body.getReader(),
    decoder = new TextDecoder();
  let raw = "",
    n = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > 16384) {
      await reader.cancel();
      return null;
    }
    raw += decoder.decode(value, { stream: true });
  }
  const fields = new URLSearchParams(raw + decoder.decode());
  for (const key of fields.keys())
    if (fields.getAll(key).length !== 1) return null;
  return fields;
}
const currentTime = () => Math.floor(Date.now() / 1000);
const run = (db, q, ...args) =>
  db
    .prepare(q)
    .bind(...args)
    .run();
async function clientAuthorized(req, env) {
  const key = req.headers
    .get("Authorization")
    ?.match(/^Bearer ([a-zA-Z0-9_-]{43})$/)?.[1];
  return !!key && (await digest(key)) === env.LAB_KEY_SHA256;
}
// Only an explicitly provisioned test host can pair. The public start code cannot poll.
async function relay(req, env, path) {
  if (!(await clientAuthorized(req, env)))
    return json({ error: "forbidden" }, 403);
  const db = env.DB,
    now = currentTime();
  if (path === "/lab/create") {
    await run(db, "DELETE FROM attempts WHERE expires <= ?", now);
    const start = random(),
      poll = random();
    await run(
      db,
      "INSERT INTO attempts (id,poll,expires) VALUES(?,?,?)",
      await digest(start),
      await digest(poll),
      now + ttl,
    );
    return json({ start, poll, ttl });
  }
  const poll = (await form(req))?.get("poll");
  if (!tokenRE.test(poll || "")) return json({ error: "invalid" }, 400);
  const key = await digest(poll);
  const hit = await run(
    db,
    "DELETE FROM attempts WHERE poll=? AND done=1 AND expires>?",
    key,
    now,
  );
  if (hit.meta.changes === 1) return json({ status: "verified" });
  const pending = await db
    .prepare("SELECT 1 AS ok FROM attempts WHERE poll=? AND expires>?")
    .bind(key, now)
    .first();
  return pending
    ? json({ status: "pending" }, 202)
    : json({ status: "expired" }, 410);
}
async function begin(req, env, pilot) {
  // 同一登入站可驗證瀏覽器本身，也能代教師主機處理登入。launch 指向主機流程，不能和一般驗證結果混用。
  const db = env.DB,
    now = currentTime(),
    flow = random(),
    flowHash = await digest(flow);
  const fields = await form(req);
  if (!fields) return fail();
  const pair = fields.get("start");
  let school = "";
  if (fields.has("launch")) {
    const h = await pilot.launch(fields.get("launch"), flowHash);
    if (!h) return fail(410);
    school = h.local
      ? "<aside><strong>MyPad 本機教室</strong><br>請核對教師電腦的網址 " + safe(h.origin) + "。只在您信任的電腦上登入。</aside>"
      : "<aside><strong>" +
      safe(schoolDisplay(h.school)) +
      "</strong> · " +
      safe(roomDisplay(h.label)) +
      "<br>請核對學校與教室。您確認身分後，本站才會把基本資料交回這部教師主機。</aside>";
  } else if (pair !== null) {
    if (!tokenRE.test(pair)) return fail();
    const claim = await run(
      db,
      "UPDATE attempts SET flow=? WHERE id=? AND poll IS NOT NULL AND flow IS NULL AND expires>?",
      flowHash,
      await digest(pair),
      now,
    );
    if (claim.meta.changes !== 1) return fail(410);
  } else {
    if (
      req.headers.get("origin") !== env.PUBLIC_ORIGIN ||
      fields.get("mode") !== "direct"
    )
      return fail(403);
    await run(db, "DELETE FROM attempts WHERE expires <= ?", now);
    await run(
      db,
      "INSERT INTO attempts(id,flow,expires) VALUES(?,?,?)",
      random(),
      flowHash,
      now + ttl,
    );
  }
  const nonce = await digest("gis:" + flow);
  return page(
    "選擇 Google 帳號",
    school +
      `<p>各校教師免事先邀請。請用自己的個人 Google 帳號或學校 Google Workspace 帳號，在五分鐘內完成驗證。</p>
 <div id="g_id_onload" data-client_id="${env.GOOGLE_CLIENT_ID}" data-login_uri="${env.PUBLIC_ORIGIN}/auth/google/callback" data-nonce="${nonce}" data-ux_mode="redirect" data-auto_prompt="false" data-auto_select="false" data-itp_support="false"></div>
 <div class="g_id_signin" data-size="large" data-theme="outline" data-shape="pill" data-text="signin_with" data-locale="zh_TW"></div>
 <aside>學校帳號須符合校方政策。沒有出現按鈕時，請確認能連線到 Google。從看板來的教師也可回原分頁取消，再選新北市教育帳號。</aside>${workspaceHelp(env.GOOGLE_CLIENT_ID)}`,
    200,
    sessionCookie(flow, ttl),
    '<script src="https://accounts.google.com/gsi/client?hl=zh_TW" async defer></script>',
  );
}
async function callback(req, env, keys, pilot) {
  // 先核對回呼來自原瀏覽器，再驗證簽發者、用戶端及本次流程的 nonce。成功後才交由對應流程消耗紀錄。
  const fields = await form(req),
    csrf = cookie(req, "g_csrf_token"),
    flow = cookie(req, cookieName);
  if (
    !fields ||
    !csrf ||
    csrf !== fields.get("g_csrf_token") ||
    !tokenRE.test(flow)
  )
    return fail(403);
  const fh = await digest(flow),
    db = env.DB;
  const row = await db
    .prepare(
      "SELECT poll IS NOT NULL AS paired FROM attempts WHERE flow=? AND expires>? AND done=0",
    )
    .bind(fh, currentTime())
    .first();
  const registration = !row && (await pilot.query(fh));
  if (!row && !registration) return fail(410);
  let payload;
  try {
    ({ payload } = await jwtVerify(fields.get("credential"), keys, {
      algorithms: ["RS256"],
      issuer: ["accounts.google.com", "https://accounts.google.com"],
      audience: env.GOOGLE_CLIENT_ID,
      requiredClaims: ["exp", "iat", "nonce", "sub"],
      maxTokenAge: "5 minutes",
      clockTolerance: 5,
    }));
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      payload.aud !== env.GOOGLE_CLIENT_ID ||
      (payload.azp && payload.azp !== env.GOOGLE_CLIENT_ID) ||
      payload.nonce !== (await digest("gis:" + flow))
    )
      return fail(403);
  } catch {
    return fail(403);
  }
  // 主機登入還需在預覽頁確認帳號與目的地。一般驗證成功頁不會自行建立本機課程工作階段。
  if (registration) return pilot.preview(registration, payload, flow);
  const result = await run(
    db,
    row.paired
      ? "UPDATE attempts SET done=1, flow=NULL WHERE flow=? AND done=0 AND expires>?"
      : "DELETE FROM attempts WHERE flow=? AND done=0 AND expires>?",
    fh,
    currentTime(),
  );
  if (result.meta.changes !== 1) return fail(410);
  return page(
    "Google 登入驗證成功",
    row.paired
      ? "<p><strong>請切回校內看板分頁</strong>，確認教師主機已收到這次結果。若沒有自動確認，請點「確認登入結果」。</p>"
      : "<p>此瀏覽器已完成 Google 身分驗證。如要進入課程，請掃描教師提供的看板碼，從看板選擇登入方式。</p>",
    200,
    sessionCookie("", 0),
  );
}
// Tests inject an ephemeral signing key here. The deployed entry point always uses Google's JWKS.
export function makeService(keys) {
  // 路由同時服務一般登入和教師主機。新增端點時請核對 HTTP 方法、來源限制和過期資料清理。
  return {
    async fetch(req, env) {
      try {
        const url = new URL(req.url),
          path = url.pathname;
        if (env.PUBLIC_ORIGIN && env.PUBLIC_ORIGIN !== url.origin)
          return json({ error: "origin" }, 403);
        const configured = !!(
          env.DB &&
          env.PUBLIC_ORIGIN === url.origin &&
          url.protocol === "https:" &&
          /^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(
            env.GOOGLE_CLIENT_ID || "",
          )
        );
        if (req.method === "GET" && path === "/health") {
          const db = !!(
            env.DB &&
            (await env.DB.prepare("SELECT 1 AS ok FROM attempts LIMIT 0").run())
          );
          return json({
            service: "mypad-login-lab",
            https: url.protocol === "https:",
            database: db,
            googleConfigured: configured,
            lanConfigured: !!(
              configured && tokenRE.test(env.LAB_KEY_SHA256 || "")
            ),
          });
        }
        if (req.method === "GET" && Object.hasOwn(info, path))
          return page(...info[path]);
        if (req.method === "GET" && path === "/") {
          return page(
            "Google 帳號登入",
            `<p>MyPad 讓教師與學員在同一面看板分享作品、提問與留言。各校教師可用個人 Google 帳號或學校 Google Workspace 帳號，<strong>免事先邀請</strong>。學校帳號仍依校方政策使用。</p>` +
              (configured
                ? '<form action="/begin" method="post"><input type="hidden" name="mode" value="direct"><button>驗證 Google 帳號</button></form>'
                : '<aside role="status"><strong>共用登入服務已連線</strong><br>Google 登入尚未啟用。請稍後再試。</aside>') +
              notice + (configured ? workspaceHelp(env.GOOGLE_CLIENT_ID) : ""),
          );
        }
        if (/^\/v3\/(manager|activate|invite|list|disable)$/.test(path)) {
          if (req.method !== "POST") return json({ error: "method" }, 405);
          if (!configured) return json({ error: "not_configured" }, 503);
          return await registry({ req, db: env.DB, form, json, digest, path });
        }
        const download = path.match(/^\/ipad\/([\w-]{43})\.cer$/);
        if (
          !download &&
          ![
            "/begin",
            "/auth/google/callback",
            "/lab/create",
            "/lab/check",
            "/v2/create",
            "/v2/network",
            "/v2/lan",
            "/v2/cert",
            "/v2/confirm",
            "/v2/return",
            "/v2/redeem",
            "/v2/cancel",
          ].includes(path)
        )
          return json({ error: "not_found" }, 404);
        if (req.method !== (download || path === "/v2/return" ? "GET" : "POST"))
          return json({ error: "method" }, 405);
        if (!configured) return json({ error: "not_configured" }, 503);
        if (path.startsWith("/lab/")) return await relay(req, env, path);
        const pilot = schoolFlow({
          env,
          req,
          cookie,
          form,
          random,
          digest,
          page,
          json,
          fail,
          sessionCookie,
          headers,
        });
        if (download) return pilot.certificate(download[1]);
        if (path === "/begin") return await begin(req, env, pilot);
        if (path === "/v2/confirm" || path === "/v2/return")
          return await pilot.finish(path, cookie(req, cookieName));
        if (path.startsWith("/v2/")) return await pilot.api(path);
        return await callback(req, env, keys, pilot);
      } catch {
        return json({ error: "temporarily_unavailable" }, 503);
      }
    },
  };
}
export default makeService(googleKeys);
