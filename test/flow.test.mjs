import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fixture,
  form,
  site,
  school,
  sign,
  client,
  callbackData,
} from "./harness.mjs";

test("configuration, method, origin and host authorization fail closed", async () => {
  const { env, cloud } = fixture();
  assert.equal((await cloud("/auth/google/callback")).status, 405);
  assert.equal((await cloud("/lab/create", form({}))).status, 403);
  assert.equal(
    (
      await cloud(
        "/begin",
        form({ mode: "direct" }, { origin: "https://other.test" }),
      )
    ).status,
    403,
  );
  assert.equal((await cloud("https://other.test/health")).status, 403);
  assert.equal((await cloud("/auth/google/callback", form({}))).status, 403);
  env.GOOGLE_CLIENT_ID = undefined;
  assert.equal((await cloud("/begin", form({ mode: "direct" }))).status, 503);
  assert.doesNotMatch(await (await cloud("/")).text(), /<button>/);
});
test("direct mode verifies a signed nonce once and retains no profile", async () => {
  const { begin, callback, sql } = fixture();
  const { res, flow, body, nonce } = await begin();
  assert.match(
    res.headers.get("set-cookie"),
    /HttpOnly; Secure; SameSite=None/,
  );
  assert.equal(res.headers.get("cache-control"), "no-store, max-age=0");
  assert.match(body, /data-ux_mode="redirect"/);
  assert.ok(body.includes(site + "/auth/google/callback"));
  const tok = await sign(nonce);
  const response = await callback(flow, tok);
  assert.equal(response.status, 200);
  assert.doesNotMatch(await response.text(), /simulated-id/);
  assert.equal((await callback(flow, tok)).status, 410);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM attempts").get().n, 0);
});
test("expired or untrusted token, mismatched state, CSRF and replay are rejected", async () => {
  const { begin, callback, sql, cloud } = fixture();
  const { flow, nonce } = await begin();
  const tok = await sign(nonce);
  for (const bad of [
    { iss: "other" },
    { aud: client + "x" },
    { azp: "other" },
    { nonce: "invalid" },
    { sub: "" },
  ]) {
    assert.equal((await callback(flow, await sign(nonce, bad))).status, 403);
  }
  assert.equal((await callback(flow, tok, "incorrect")).status, 403);
  assert.equal((await callback(flow, tok.slice(0, -6) + "AAAAAA")).status, 403);
  const duplicate = callbackData(flow, tok);
  duplicate.body.append("credential", tok);
  assert.equal((await cloud("/auth/google/callback", duplicate)).status, 403);
  const other = await begin();
  assert.equal((await callback(other.flow, tok)).status, 403);
  sql.exec("UPDATE attempts SET expires=0");
  assert.equal((await callback(flow, tok)).status, 410);
});
test("paired sessions are isolated, with atomic one-time begin, callback and receipt", async () => {
  const { lab, begin, callback, sql } = fixture();
  const a = await (await lab("create")).json(),
    b = await (await lab("create")).json();
  assert.equal((await lab("check", { poll: a.start })).status, 410);
  const { nonce, flow } = await begin(a.start);
  assert.equal((await begin(a.start)).res.status, 410);
  const jwt = await sign(nonce);
  const outcomes = await Promise.all([
    callback(flow, jwt),
    callback(flow, jwt),
  ]);
  assert.deepEqual(outcomes.map((x) => x.status).sort(), [200, 410]);
  const persisted = JSON.stringify(sql.prepare("SELECT * FROM attempts").all());
  for (const x of [jwt, "simulated-id", a.start, a.poll, flow])
    assert.equal(persisted.includes(x), false);
  assert.equal((await lab("check", { poll: b.poll })).status, 202);
  const hits = await Promise.all([
    lab("check", { poll: a.poll }),
    lab("check", { poll: a.poll }),
  ]);
  assert.deepEqual(hits.map((x) => x.status).sort(), [200, 410]);
  sql.exec("UPDATE attempts SET expires=0");
  assert.equal((await lab("check", { poll: b.poll })).status, 410);
});
test("LAN requires original browser cookie, origin and local-only confirmation", async () => {
  const { lan, begin, callback } = fixture();
  const start = await lan(new Request(school));
  const cookie = start.headers.get("set-cookie").split(";")[0];
  const code = (await start.text()).match(/name="start" value="([^"]+)"/)[1];
  const check = (Cookie, Origin = school) =>
    lan(
      new Request(school + "/check", {
        method: "POST",
        headers: { Cookie, Origin, "X-Lab": "check" },
      }),
    );
  assert.equal((await check(cookie)).status, 202);
  assert.equal((await check(cookie, site)).status, 403);
  const { flow, nonce } = await begin(code);
  assert.equal((await callback(flow, await sign(nonce))).status, 200);
  assert.equal((await check("")).status, 410);
  assert.equal((await check(cookie)).status, 200);
  assert.equal((await check(cookie)).status, 410);
});
