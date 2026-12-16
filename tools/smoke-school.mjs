// Only touches a new, random test school. No changes to enrolled PCs.
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import { execute, provision } from "./school.mjs";
import { registration } from "../tools/legacy-registration.mjs";
import { Broker, publicSite, random } from "../pilot/broker.mjs";
import { inspect, issue } from "../desktop/tls.mjs";
const device = () => {
  const map = new Map();
  return {
    map,
    ...registration({
      read: (k) => map.get(k),
      write: (k, v) => map.set(k, v),
    }),
  };
};
const s = provision("MyPad 測試 · 暫時教室");
const it = device(),
  teacher = device(),
  other = device();
const ip = "10.15.7.11",
  origin = "https://" + ip + ":8943";
assert.equal(execute(s.op).meta.changes, 1);
try {
  await it.activate(s.code, true);
  console.log("PASS school manager");
  await assert.rejects(other.activate(s.code, true), /啟用碼無效/);
  console.log("PASS one-use manager grant");
  const invite = await it.manage("invite", "模擬教室");
  assert.equal((await it.manage("list")).items[0].id, invite.id);
  console.log("PASS issue and list");
  await teacher.activate(invite.code);
  assert.equal(teacher.map.get("host.bin").id, invite.id);
  console.log("PASS activate desktop");
  await assert.rejects(other.activate(invite.code), /啟用碼無效/);
  console.log("PASS reject other PC");
  const broker = new Broker({ ...teacher.map.get("host.bin"), origin });
  const ctx = { browser: random(), tab: random(), token: null, boardId: "" };
  const ticket = await broker.begin(ctx, "login");
  try {
    const page = await fetch(publicSite + "/begin", {
      method: "POST",
      body: new URLSearchParams({ launch: ticket.launch }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    const html = await page.text();
    assert.ok(
      page.ok && html.includes("模擬教室") && html.includes("data-login_uri"),
    );
    console.log("PASS shared sign-in challenge");
  } finally {
    await broker.finish(ctx, ticket.id, null);
  }
  const info = inspect(await issue(ip, true), ip),
    cert = await broker.publishCA(info.der);
  try {
    const download = () =>
      fetch(cert.url, {
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
    const r = await download();
    assert.ok(
      r.ok &&
        new X509Certificate(Buffer.from(await r.arrayBuffer()))
          .fingerprint256 === info.fingerprint,
    );
    console.log("PASS managed certificate fingerprint");
    await it.manage("disable", invite.id);
    assert.ok((await it.manage("list")).items[0].disabled);
    assert.equal((await download()).status, 410);
    console.log("PASS disabled certificate link");
    await assert.rejects(broker.begin(ctx, "login"), /已停用/);
    console.log("PASS disabled sign-in");
  } finally {
    await broker.revokeCA(cert.ticket).catch(() => {});
  }
} finally {
  // The generated ID has no user input, and this script never queries real schools.
  const id = s.id;
  assert.match(id, /^sch-[a-f0-9]{24}$/);
  execute(
    `DELETE FROM pilot_ca WHERE host IN (SELECT id FROM pilot_devices WHERE campus='${id}'); DELETE FROM pilot WHERE host IN (SELECT id FROM pilot_devices WHERE campus='${id}'); DELETE FROM pilot_devices WHERE campus='${id}'; DELETE FROM pilot_campuses WHERE id='${id}'`,
  );
  assert.equal(
    execute(`SELECT COUNT(*) AS n FROM pilot_campuses WHERE id='${id}'`)
      .results[0].n,
    0,
  );
  console.log("PASS temporary school removed");
}
