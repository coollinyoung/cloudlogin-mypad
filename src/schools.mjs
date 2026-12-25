import { CompactEncrypt, importJWK } from "jose";
import { schoolHost, trialSite, updateRecords } from "./lan-dns.mjs";
import { approved, publicIP } from "../pilot/address.mjs";
import { registeredDevice } from "./registry.mjs";
import { schoolDisplay, roomDisplay, isLocalHost } from "../pilot/product.mjs";
export const safe = (s) =>
  String(s).replace(
    /[<>"'&]/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "&": "&amp;" })[
        c
      ],
  );
const proof = /^[a-zA-Z0-9_-]{43}$/;
const stamp = () => Math.floor(Date.now() / 1000);
const cookieKey = "__Host-mypad_result";
const sealedCookie = (s, age) =>
  cookieKey +
  "=" +
  s +
  "; Max-Age=" +
  age +
  "; HttpOnly; Secure; Path=/; SameSite=Lax";
const aes = { alg: "ECDH-ES", enc: "A256GCM" };
const purpose = { login: "登入", link: "連結帳號", owner: "認領教學空間" };
const change = async (db, q, ...args) =>
  (
    await db
      .prepare(q)
      .bind(...args)
      .run()
  ).meta.changes === 1;
const find = (db, q, ...args) =>
  db
    .prepare(q)
    .bind(...args)
    .first();
export function schoolFlow({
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
}) {
  const db = env.DB;
  const allowedOrigin = async (h, origin) => approved(h, origin) ||
    (typeof origin === "string" && trialSite(env, await schoolHost(env, h))?.origin === origin);
  // Local installs prove possession of a per-installation key. They cannot
  // claim a school identity, an existing PC, a public IP or CA hosting.
  async function host(id) {
    // 本機免碼主機與既有登記主機共用登入流程，但核對依據不同。相容舊資料時不能要求本機版先登記。
    const known = JSON.parse(env.PILOT_HOSTS || "[]").find((x) => x.id === id);
    if (!known && isLocalHost(id))
      return {
        id,
        school: "MyPad",
        label: "本機教室",
        desktop: true,
        local: true,
      };
    const h = known ?? (await registeredDevice(db, id));
    if (
      !h ||
      h.enabled !== true ||
      !h.school ||
      !proof.test(h.hash) ||
      (h.desktop !== true &&
        (!/^https:\/\/[^/]+$/.test(h.origin) ||
          new URL(h.origin).origin !== h.origin))
    )
      return null;
    if (h.desktop === true) {
      // Only the lab operator can grant an address. Never accept it from a client.
      const grants = JSON.parse(env.PILOT_PUBLIC_IPS || "{}");
      if (Object.hasOwn(grants, id)) {
        if (publicIP(grants[id])) h.extraIP = grants[id];
        else delete h.extraIP;
      }
    }
    return h;
  }
  const expire = () =>
    db.prepare("DELETE FROM pilot WHERE expires <= ?").bind(stamp()).run();
  const verifyHost = async () => {
    // 主機呼叫與使用者回呼各有憑據。完成 Google 驗證並不等於有權替任意主機兌換結果。
    const h = await host(req.headers.get("X-MyPad-Host"));
    const token = req.headers
      .get("authorization")
      ?.match(/^Bearer ([\w-]{43})$/)?.[1];
    if (!h || !token) return null;
    if (h.local) {
      const bytes = new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
      );
      const id =
        "local-" +
        Array.from(bytes.slice(0, 16), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join("");
      return id === h.id ? h : null;
    }
    return (await digest(token)) === h.hash ? h : null;
  };
  const missing = () => json({ error: "invalid_or_expired" }, 410);
  async function certificate(ticket) {
    const row = await find(
      db,
      "SELECT * FROM pilot_ca WHERE token=? AND expires>?",
      await digest(ticket),
      stamp(),
    );
    const h = row && (await host(row.host));
    if (!h?.desktop || (await digest(JSON.stringify(h))) !== row.registration)
      return missing();
    return new Response(
      Uint8Array.from(atob(row.der), (c) => c.charCodeAt(0)),
      {
        headers: {
          ...headers,
          "Content-Type": "application/x-x509-ca-cert",
          "Content-Disposition": 'inline; filename="MyPad-School.cer"',
          "Referrer-Policy": "no-referrer",
        },
      },
    );
  }
  async function api(path) {
    // 驗證主機只完成第一層檢查。網路查詢和憑證派送各有適用的主機類型，新增端點時需個別限制可用範圍。
    const h = await verifyHost();
    if (!h) return json({ error: "host_denied" }, 403);
    const f = await form(req);
    if (!f) return json({ error: "format" }, 400);
    if (path === "/v2/lan") {
      const assigned = await schoolHost(env, h, f.get("action") === "plan" && f.get("terms") === "1.8");
      let result;
      try { result = await updateRecords(env,assigned,f,fetch,req.cf && !req.headers.has("cf-worker") ? req.headers.get("cf-connecting-ip") : null); }
      catch(err) {
        return json({error:"dns_unavailable",stage:/^(DNS(_[0-9]{3})?|Zone|Conflict)$/.test(err.message)?err.message:"network"},503);
      }
      return result ? json(result) : json({error:"not_enabled"}, 403);
    }
    if (path === "/v2/network") {
      if (h.desktop !== true) return json({ error: "host_denied" }, 403);
      return json({ extraIP: publicIP(h.extraIP) ? h.extraIP : null });
    }
    if (path === "/v2/cert") {
      if (h.local) return json({ error: "host_denied" }, 403);
      if (h.desktop !== true) return json({ error: "host_denied" }, 403);
      const der = f.get("der");
      if (f.get("revoke") === "1") {
        await change(
          db,
          "DELETE FROM pilot_ca WHERE host=? AND token=?",
          h.id,
          await digest(f.get("ticket") || ""),
        );
        return json({ revoked: true });
      }
      if (
        !der ||
        der.length > 4096 ||
        !/^[A-Za-z0-9+/]{700,}={0,2}$/.test(der) ||
        der.length % 4
      )
        return json({ error: "invalid_certificate" }, 400);
      const bytes = atob(der);
      if (
        bytes.slice(0, 2) !== "\x30\x82" ||
        bytes.charCodeAt(2) * 256 + bytes.charCodeAt(3) + 4 !== bytes.length ||
        !/MyPad (?:School|Pilot) CA [0-9A-F]{12}/.test(bytes)
      )
        return json({ error: "invalid_certificate" }, 400);
      const ticket = random(),
        expires = stamp() + 600;
      await db
        .prepare("DELETE FROM pilot_ca WHERE expires<=?")
        .bind(stamp())
        .run();
      await change(
        db,
        "INSERT OR REPLACE INTO pilot_ca(host,token,registration,der,expires) VALUES(?,?,?,?,?)",
        h.id,
        await digest(ticket),
        await digest(JSON.stringify(h)),
        der,
        expires,
      );
      return json({ ticket, expires });
    }
    if (path === "/v2/create") {
      const mode = f.get("mode"),
        binding = f.get("binding"),
        x = f.get("x"),
        y = f.get("y");
      if (
        !Object.hasOwn(purpose, mode) ||
        (h.local && mode === "owner") ||
        !proof.test(binding) ||
        !proof.test(x) ||
        !proof.test(y) ||
        !(await allowedOrigin(h, f.get("origin")))
      )
        return json({ error: "invalid_request" }, 400);
      const publicKey = { kty: "EC", crv: "P-256", x, y };
      try {
        await importJWK(publicKey, aes.alg);
      } catch {
        return json({ error: "invalid_key" }, 400);
      }
      await expire();
      if (
        h.local &&
        (await find(
          db,
          "SELECT 1 AS full FROM pilot WHERE host=? LIMIT 1 OFFSET 255",
          h.id,
        ))
      )
        return json({ error: "busy" }, 429);
      const id = random(),
        launch = random(),
        claim = random(),
        expires = stamp() + 300;
      await change(
        db,
        "INSERT INTO pilot(id,host,registration,launch,claim,binding,purpose,pub,expires) VALUES(?,?,?,?,?,?,?,?,?)",
        id,
        h.id,
        await digest(JSON.stringify(h)),
        await digest(launch),
        await digest(claim),
        binding,
        mode,
        JSON.stringify(
          h.desktop ? { ...publicKey, origin: f.get("origin") } : publicKey,
        ),
        expires,
      );
      return json({ id, launch, claim, expires });
    }
    const id = f.get("id"),
      claim = f.get("claim"),
      binding = f.get("binding");
    if (!proof.test(id) || !proof.test(claim) || !proof.test(binding))
      return missing();
    const args = [
      id,
      h.id,
      await digest(JSON.stringify(h)),
      await digest(claim),
      binding,
      stamp(),
    ];
    const match =
      "DELETE FROM pilot WHERE id=? AND host=? AND registration=? AND claim=? AND binding=? AND expires>?";
    if (path === "/v2/cancel")
      return (await change(db, match, ...args))
        ? json({ cancelled: true })
        : missing();
    const receipt = f.get("receipt");
    if (!proof.test(receipt)) return missing();
    // Verify the exact encrypted result (including its ephemeral key) before local decryption.
    return (await change(
      db,
      match + " AND stage='approved' AND receipt=?",
      ...args,
      receipt,
    ))
      ? json({ verified: true })
      : missing();
  }
  async function registered(row) {
    if (!row) return null;
    const h = await host(row.host);
    if (!h || row.registration !== (await digest(JSON.stringify(h))))
      return null;
    if (!h.desktop) return h;
    const origin = JSON.parse(row.pub).origin;
    return (await allowedOrigin(h, origin)) ? { ...h, origin } : null;
  }
  async function launch(code, flow) {
    // 把一次性啟動請求綁到瀏覽器流程。兩個分頁同時開啟時，只能由成功轉換狀態的一方繼續。
    if (!proof.test(code)) return null;
    const r = await find(
      db,
      "SELECT * FROM pilot WHERE launch=? AND stage='new' AND expires>?",
      await digest(code),
      stamp(),
    );
    const h = await registered(r);
    if (
      !h ||
      (h.local && req.headers.get("origin") !== h.origin) ||
      !(await change(
        db,
        "UPDATE pilot SET flow=?,stage='started' WHERE id=? AND stage='new' AND expires>?",
        flow,
        r.id,
        stamp(),
      ))
    )
      return null;
    return h;
  }
  const query = (flow) =>
    find(
      db,
      "SELECT * FROM pilot WHERE flow=? AND stage='started' AND expires>?",
      flow,
      stamp(),
    );
  async function preview(row, payload, flow) {
    // 將待確認資訊交給瀏覽器核對，回傳給教師主機的身分內容以本次登入的公鑰保護。
    const h = await registered(row);
    if (!h || !/^[\x21-\x7e]{1,255}$/.test(payload.sub)) return fail(403);
    const email =
      typeof payload.email === "string" && payload.email.length <= 254
        ? payload.email
        : "";
    const name =
      typeof payload.name === "string"
        ? Array.from(payload.name).slice(0, 80).join("")
        : "";
    const profile = { sub: payload.sub, name, email };
    const data = {
      id: row.id,
      host: h.id,
      origin: h.origin,
      binding: row.binding,
      mode: row.purpose,
      expires: row.expires,
      profile,
    };
    const { origin: ignored, ...key } = JSON.parse(row.pub);
    const pub = await importJWK(key, aes.alg);
    const box = await new CompactEncrypt(
      new TextEncoder().encode(JSON.stringify(data)),
    )
      .setProtectedHeader(aes)
      .encrypt(pub);
    if (
      box.length > 3600 ||
      !(await change(
        db,
        "UPDATE pilot SET stage='confirm', receipt=? WHERE id=? AND stage='started' AND expires>?",
        await digest(box),
        row.id,
        stamp(),
      ))
    )
      return fail(410);
    return page(
      h.local ? "確認教師電腦與帳號" : "確認登入的學校與帳號",
      `<p><strong>${safe(schoolDisplay(h.school))}</strong><br>${safe(roomDisplay(h.label))} · ${purpose[row.purpose]}</p>
   <p>${safe(name)}<br>${safe(email)}</p>
   <aside>${h.local ? "請確認是您剛開啟的本機看板，並核對教師電腦的網址 " + safe(h.origin) + "。此電腦未經學校認證。" : "只有自己剛在這台裝置發起登入，且學校和帳號都正確時，才按確認。"}確認後教師電腦將收到帳號識別碼、姓名和電子郵件。不會授權 Google Drive。</aside>
   <form method="post" action="/v2/confirm" style="margin-top:18px"><input type="hidden" name="csrf" value="${await digest("approve:" + flow)}">
   <button name="choice" value="yes">確認並回到我的看板</button><button name="choice" value="no" style="background:#536779">取消這次登入</button></form>`,
      200,
      sealedCookie(box, Math.max(1, row.expires - stamp())),
    );
  }
  async function finish(path, flow) {
    // 依目前流程與狀態處理確認或取消。瀏覽器按上一頁時，不能重新核准已被取走的結果。
    const box = cookie(req, cookieKey);
    if (!box || box.length > 3600)
      return page(
        "未找到可接回的登入",
        "<p>請先完成 Google 登入並確認帳號，或回到原分頁重新開始。</p>",
        410,
      );
    const row = await find(
      db,
      "SELECT * FROM pilot WHERE receipt=? AND expires>?",
      await digest(box),
      stamp(),
    );
    const h = await registered(row);
    if (!h) return fail(410);
    if (path === "/v2/confirm") {
      const f = await form(req);
      if (
        req.headers.get("origin") !== env.PUBLIC_ORIGIN ||
        !flow ||
        row.flow !== (await digest(flow)) ||
        row.stage !== "confirm" ||
        f?.get("csrf") !== (await digest("approve:" + flow))
      )
        return fail(403);
      if (f.get("choice") !== "yes") {
        await change(
          db,
          "DELETE FROM pilot WHERE id=? AND stage='confirm'",
          row.id,
        );
        return page(
          "已取消登入",
          "<p>可關閉本頁，回原分頁重新開始。</p>",
          200,
          sealedCookie("", 0),
        );
      }
      if (
        !(await change(
          db,
          "UPDATE pilot SET stage='approved',flow=NULL WHERE id=? AND stage='confirm' AND expires>?",
          row.id,
          stamp(),
        ))
      )
        return fail(410);
    } else if (row.stage !== "approved") return fail(403);
    const nonce = random();
    const response = page(
      "已確認，請回到原分頁",
      `<p>${safe(schoolDisplay(h.school))} · ${safe(roomDisplay(h.label))}</p><p>若分頁沒有自動關閉，請切回原本的看板，再按「接回登入」。不需複製網址或驗證碼。</p>
   <div id="delivery" hidden data-id="${row.id}" data-origin="${safe(h.origin)}" data-box="${safe(box)}"></div>
   <script nonce="${nonce}">const d=document.getElementById('delivery').dataset;
   if(window.opener){window.addEventListener('message',e=>{if(e.source===window.opener&&e.origin===d.origin&&e.data===d.id)window.close()});
   window.opener.postMessage({type:'mypad-login-v2',id:d.id,box:d.box},d.origin)}</script>`,
      200,
      sessionCookie("", 0),
    );
    response.headers.set(
      "Content-Security-Policy",
      headers["Content-Security-Policy"].replace(
        "script-src https://accounts.google.com/gsi/client",
        "script-src 'nonce-" + nonce + "'",
      ),
    );
    return response;
  }
  return { api, launch, query, preview, finish, certificate };
}
