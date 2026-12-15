import {schoolDisplay} from "../pilot/product.mjs";
import { readFileSync } from "node:fs";
import { X509Certificate } from "node:crypto";
import assert from "node:assert/strict";
import { Broker, random, publicSite } from "../pilot/broker.mjs";
import { issue, inspect } from "../desktop/tls.mjs";
const settings = JSON.parse(readFileSync(".local/hosts/pilot-windows-a.json"));
const ip = "192.168.10.11",
  origin = "https://" + ip + ":8943";
const b = new Broker({ ...settings, origin });
const context = { browser: random(), tab: random(), token: null, boardId: "" };
const ticket = await b.begin(context, "login");
try {
  const page = await fetch(publicSite + "/begin", {
    method: "POST",
    body: new URLSearchParams({ launch: ticket.launch }),
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  const body = await page.text();
  assert.ok(
    page.ok &&
      body.includes(schoolDisplay(settings.school)) &&
      body.includes("data-login_uri") &&
      !body.includes(settings.key),
  );
  console.log(
    "PASS Windows registration, private origin, login service and Google challenge",
  );
} finally {
  await b.finish(context, ticket.id, null);
}
const data = await issue(ip),
  info = inspect(data, ip);
const link = await b.publishCA(info.der);
const request = () =>
  fetch(link.url, { redirect: "error", signal: AbortSignal.timeout(12000) });
try {
  const r = await request();
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /x-x509-ca-cert/);
  const remote = new X509Certificate(Buffer.from(await r.arrayBuffer()));
  assert.equal(remote.fingerprint256, info.fingerprint);
  console.log(
    "PASS short-lived HTTPS certificate and exact SHA-256 fingerprint",
  );
} finally {
  await b.revokeCA(link.ticket);
}
assert.equal((await request()).status, 410);
console.log("PASS certificate link invalidated");
