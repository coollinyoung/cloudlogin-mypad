import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
const endpoint = "https://mypad-login-lab.pages.dev";
const conf = JSON.parse(readFileSync("wrangler.jsonc"));
assert.equal(conf.name, "mypad-login-lab");
assert.equal(conf.vars.PUBLIC_ORIGIN, endpoint);
const key = readFileSync(".local/lab-key", "ascii").trim();
const report = [];
const mark = (name) => {
  report.push(name);
  console.log("PASS", name);
};
const read = (path, args = {}) =>
  fetch(endpoint + path, {
    signal: AbortSignal.timeout(11000),
    redirect: "error",
    ...args,
  });
const post = (path, values = {}, headers = {}) =>
  read(path, { method: "POST", body: new URLSearchParams(values), headers });
for (const [path, title] of Object.entries({
  "/": "開始 Google 登入測試",
  "/privacy": "隱私權政策",
  "/terms": "使用條款",
})) {
  const r = await read(path);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /no-store/);
  const page = await r.text();
  assert.ok(page.includes(title));
  assert.ok(!page.includes(key));
  mark("HTTPS " + path);
}
const health = await (await read("/health")).json();
assert.deepEqual(health, {
  service: "mypad-login-lab",
  https: true,
  database: true,
  googleConfigured: true,
  lanConfigured: true,
});
mark("Pages runtime and D1 connected");
const init = await post("/begin", { mode: "direct" }, { Origin: endpoint });
assert.equal(init.status, 200);
assert.match(init.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=None/);
const html = await init.text();
assert.ok(html.includes('data-client_id="' + conf.vars.GOOGLE_CLIENT_ID + '"'));
assert.ok(
  html.includes('data-login_uri="' + endpoint + '/auth/google/callback"'),
);
assert.ok(html.includes('data-ux_mode="redirect"'));
assert.match(html, /data-nonce="[\w-]{43}"/);
assert.ok(!html.includes(key));
mark(
  "Google Identity Services redirect, client, fixed callback, nonce and secure cookie",
);
assert.equal(
  (await post("/begin", { mode: "direct" }, { Origin: "https://another.test" }))
    .status,
  403,
);
mark("reject cross-origin direct login");
assert.equal((await post("/auth/google/callback")).status, 403);
mark("reject missing CSRF or credentials");
assert.equal((await read("/auth/google/callback")).status, 405);
mark("reject GET callback");
assert.equal((await post("/lab/create")).status, 403);
mark("reject unauthorized school host");
const auth = { Authorization: "Bearer " + key };
const res = await post("/lab/create", {}, auth);
assert.equal(res.status, 200);
const { poll, start } = await res.json();
assert.ok(poll && start && poll !== start);
mark("authorized test host creates isolated challenge");
const open = await post("/begin", { start });
assert.equal(open.status, 200);
assert.ok(!(await open.text()).includes(poll));
mark("start paired flow without exposing host receipt");
assert.equal((await post("/begin", { start })).status, 410);
mark("reject repeated pairing");
assert.equal((await post("/lab/check", { poll }, auth)).status, 202);
mark("no success before real Google login");
assert.equal((await post("/lab/check", { poll: start }, auth)).status, 410);
mark("reject wrong receipt");
const r = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
  signal: AbortSignal.timeout(9000),
});
assert.ok((await r.json()).keys.some((k) => k.alg === "RS256"));
mark("Google public verification keys reachable from Windows");
mkdirSync("results", { recursive: true });
writeFileSync(
  "results/live-tests.json",
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      endpoint,
      health,
      bundleSha256: createHash("sha256")
        .update(readFileSync("out/_worker.js"))
        .digest("hex"),
      checks: report,
      excludes: [
        "actual Google sign-in",
        "real school iPad Safari",
        "production verification",
      ],
    },
    null,
    2,
  ),
);
