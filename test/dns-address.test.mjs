import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { updateRecords } from "../src/lan-dns.mjs";
import { campusFixture, site } from "./lan-fixture.mjs";

const zone = { id: 18, name: "mypad.dns.army" };
const label = "mp-" + "a".repeat(24);
const name = label + "." + zone.name;
const ip = "163.20.25.11";
const old = { id: 2, zoneID: zone.id, type: "A", name: label, data: "10.0.0.3" };
const current = { ...old, name, data: ip };
const timeout = () => new DOMException("test timeout", "TimeoutError");
const error = (status) => new Response(null, { status });
const fields = (value) => new URLSearchParams({ action: "address", name, value });

function scenario(steps, value = ip, source = value) {
  const calls = [];
  const send = async (url, options) => {
    const path = new URL(url);
    assert.equal(path.origin, "https://dynv6.com");
    assert.equal(options.redirect, "manual");
    assert.ok(options.signal instanceof AbortSignal);
    const op = options.method === "GET"
      ? path.pathname.includes("by-name") ? "zone" : "records"
      : options.method;
    calls.push(op);
    const next = steps[calls.length - 1];
    assert.notEqual(next, undefined, "unexpected provider call " + calls);
    if (next instanceof Error) throw next;
    return next instanceof Response ? next : Response.json(next);
  };
  const env = {
    MYPAD_LAN_HOSTS: JSON.stringify({ teacher: label }),
    MYPAD_ACME_TERMS: "accepted",
    DYNV6_ZONE: zone.name,
    DYNV6_TOKEN: "synthetic",
  };
  const run = () => updateRecords(env, { id: "teacher", local: true }, fields(value), send, source);
  return { run, calls };
}

test("NET-07 A queries can take 9s and an uncertain write still has a readback budget", async t => {
  const durations = [];
  const real = AbortSignal.timeout.bind(AbortSignal);
  t.mock.method(AbortSignal, "timeout", ms => { durations.push(ms); return real(ms); });
  const s = scenario([zone, [old], timeout(), [current]]);
  assert.deepEqual(await s.run(), { ok: true });
  assert.deepEqual(s.calls, ["zone", "records", "PATCH", "records"]);
  assert.equal(durations.length, 4);
  assert.ok(durations.slice(0, 3).every(ms => ms > 9000));
  assert.ok(durations[3] > 0 && durations[3] <= 5000);
});

test("NET-07 only one extra provider read may precede an A write", async () => {
  const retry = scenario([error(503), zone, [old], error(204)]);
  assert.deepEqual(await retry.run(), { ok: true });
  assert.deepEqual(retry.calls, ["zone", "zone", "records", "PATCH"]);
  const fail = scenario([timeout(), zone, timeout()]);
  await assert.rejects(fail.run(), { name: "TimeoutError" });
  assert.deepEqual(fail.calls, ["zone", "zone", "records"]);
});

test("NET-07 POST was applied before disconnect. Read back without recreating", async () => {
  const s = scenario([zone, [], new TypeError("fetch failed"), [], [{ ...old, data: "10.0.1.8" }]], "10.0.1.8");
  assert.deepEqual(await s.run(), { ok: true });
  assert.deepEqual(s.calls, ["zone", "records", "POST", "records", "records"]);
});

test("NET-07 stale or unavailable readback never confirms the change or replays PATCH", async () => {
  const s = scenario([zone, [old], error(504), [old], timeout()]);
  await assert.rejects(s.run(), /DNS_504/);
  assert.deepEqual(s.calls, ["zone", "records", "PATCH", "records", "records"]);
});

test("NET-07 changed record, wrong zone, foreign type or mixed rows fail closed", async () => {
  for (const rows of [[{...current, id: 9}], [{...current, zoneID: 28}],
    [{...current, type: "CNAME"}], [old, current], { unexpected: true }]) {
    const s = scenario([zone, [old], timeout(), rows]);
    await assert.rejects(s.run(), /Conflict/);
    assert.deepEqual(s.calls, ["zone", "records", "PATCH", "records"]);
  }
});

test("NET-07 redirects, refusal, rate limit and mismatched public source stop immediately", async () => {
  for (const status of [302, 400, 401, 403, 409, 429]) {
    const s = scenario([zone, [old], error(status)]);
    await assert.rejects(s.run(), new RegExp("DNS_" + status));
    assert.deepEqual(s.calls, ["zone", "records", "PATCH"]);
    const read = scenario([error(status)]);
    await assert.rejects(read.run(), new RegExp("DNS_" + status));
    assert.deepEqual(read.calls, ["zone"]);
  }
  const other = scenario([], ip, "163.20.25.12");
  assert.equal(await other.run(), null);
  assert.deepEqual(other.calls, []);
});

test("NET-07 one total deadline prevents a late write even when the reads succeed", async t => {
  const start = Date.now();
  let calls = 0;
  t.mock.method(Date, "now", () => start + Math.min(calls++, 3) * 7350);
  const s = scenario([zone, [old]]);
  await assert.rejects(s.run(), /DNS_deadline/);
  assert.ok(!s.calls.includes("PATCH"));
});

test("NET-07 Worker /v2/lan checks the public source, confirms a lost PATCH reply and rejects stale data", async t => {
  const { host, env, sql } = campusFixture();
  t.after(() => sql.close());
  const { DB, ...bindings } = env;
  const code = await build({
    entryPoints: ["src/worker.mjs"], bundle: true, write: false,
    format: "esm", target: "es2022", platform: "browser",
  });
  let writes = 0, applied = true, stored = old.data;
  const mf = new Miniflare(convertV4MiniflareOptions({
    host: "127.0.0.1", compatibilityDate: "2026-03-01", modules: true,
    script: code.outputFiles[0].text, bindings, d1Databases: ["DB"],
    outboundService: async req => {
      const url = new URL(req.url);
      assert.equal(url.origin, "https://dynv6.com");
      if (url.pathname.includes("/by-name/")) return Response.json(zone);
      if (req.method === "GET") return Response.json([{ ...old, data: stored }]);
      assert.equal(req.method, "PATCH");
      assert.equal(url.pathname, "/api/v2/zones/18/records/2");
      writes++;
      if (applied) stored = (await req.json()).data;
      return error(504);
    },
  }));
  t.after(() => mf.dispose());
  const call = (value, source) => mf.dispatchFetch(site + "/v2/lan", {
    method: "POST",
    cf: { country: "TW" },
    headers: { Authorization: "Bearer " + host.key, "X-MyPad-Host": host.id,
      "cf-connecting-ip": source,
      "Content-Type": "application/x-www-form-urlencoded" },
    body: fields(value).toString(),
  });
  const denied = await call(ip, "163.20.25.12");
  assert.equal(denied.status, 403);
  assert.equal(writes, 0);
  const result = await call(ip, ip);
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { ok: true });
  assert.equal(stored, ip);
  assert.equal(writes, 1);
  applied = false;
  const failed = await call("10.0.1.8", ip);
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { error: "dns_unavailable", stage: "DNS_504" });
  assert.equal(writes, 2);
});
