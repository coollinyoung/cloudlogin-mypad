import { test } from "node:test";
import assert from "node:assert/strict";
import { campus } from "./campus.mjs";
import { Broker, random } from "../pilot/broker.mjs";
import { form, site } from "./harness.mjs";
import { allowedClients } from "../pilot/network.mjs";
test("Teacher host accepts only registered classroom subnets or its own interface", () => {
  const allow = allowedClients("192.168.1.3", "192.168.2.0/24,10.0.0.5/32");
  assert.ok(
    allow("192.168.1.3") && allow("192.168.2.92") && allow("::ffff:10.0.0.5"),
  );
  assert.ok(!allow("192.168.3.8") && !allow("10.0.0.6"));
  assert.throws(() => allowedClients("192.168.1.3"));
  assert.throws(() => allowedClients("192.168.1.3", "0.0.0.0/0"));
});
test("School approval binds this host, browser, tab and original board. No plaintext in D1.", async () => {
  const f = campus(),
    [a, b] = f.brokers,
    c = f.context(),
    r = await a.begin(c, "login");
  assert.deepEqual(Object.keys(r).sort(), ["expires", "id", "launch"]);
  const p = await f.preview(r);
  assert.match(p.html, /示範校 A/);
  assert.equal(
    (await f.cloud("/begin", form({ launch: r.launch }))).status,
    410,
  );
  assert.equal((await f.callback(p.flow, p.token)).status, 410);
  assert.equal((await p.resume()).status, 403);
  assert.equal((await p.confirm("yes", { csrf: "bad" })).status, 403);
  const yes = await p.confirm(),
    body = await yes.text();
  assert.match(
    yes.headers.get("content-security-policy"),
    /script-src 'nonce-/,
  );
  const box = body.match(/data-box="([^"]+)"/)[1];
  assert.ok((await (await p.resume()).text()).includes(box));
  assert.equal((await p.confirm()).status, 403);
  const db = JSON.stringify(f.sql.prepare("SELECT * FROM pilot").all());
  for (const s of [
    f.hosts[0].key,
    r.launch,
    p.flow,
    p.token,
    box,
    "simulated-id",
    "@example.test",
    "示範同學",
  ])
    assert.ok(!db.includes(s));
  await assert.rejects(b.finish(c, r.id, box));
  for (const key of Object.keys(c))
    await assert.rejects(a.finish({ ...c, [key]: random() }, r.id, box));
  const results = await Promise.allSettled(
    [1, 2].map(() => a.finish(c, r.id, box)),
  );
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(results.find((x) => x.value).value.profile.sub, "simulated-id");
  assert.equal((await p.resume()).status, 410);
});
test("Unregistered, suspended, cancelled, expired and tampered attempts cannot sign in", async () => {
  const f = campus(),
    [a] = f.brokers,
    c = f.context();
  for (const fields of [{ key: random() }, { origin: f.hosts[1].origin }])
    await assert.rejects(
      new Broker({ ...f.hosts[0], ...fields }, f.cloud, site).begin(c, "login"),
    );
  const x = await a.begin(c, "login"),
    p = await f.preview(x);
  assert.equal((await p.confirm("no")).status, 200);
  assert.equal((await p.resume()).status, 410);
  const y = await a.begin(c, "link");
  await a.finish(c, y.id, null);
  assert.equal(
    (await f.cloud("/begin", form({ launch: y.launch }))).status,
    410,
  );
  const z = await a.begin(c, "login"),
    bad = await f.approve(z);
  await assert.rejects(a.finish(c, z.id, bad + "x"));
  const v = await a.begin(c, "owner"),
    box = await f.approve(v);
  f.sql.exec("UPDATE pilot SET expires=1");
  await assert.rejects(a.finish(c, v.id, box));
  const w = await a.begin(c, "login"),
    sealed = await f.approve(w);
  f.registry[0].enabled = false;
  f.env.PILOT_HOSTS = JSON.stringify(f.registry);
  await assert.rejects(a.finish(c, w.id, sealed));
});
test(
  "180 signed synthetic users across 2 schools and 6 classes in 60 s",
  { timeout: 60000 },
  async () => {
    const f = campus();
    for (let group = 0; group < 3; group++)
      await Promise.all(
        Array.from({ length: 60 }, async (_, i) => {
          const b = f.brokers[i % 2],
            c = { ...f.context(), boardId: String(group).repeat(64) },
            sub = "person-" + group + "-" + i;
          const r = await b.begin(c, "login"),
            box = await f.approve(r, { sub });
          assert.equal((await b.finish(c, r.id, box)).profile.sub, sub);
        }),
      );
    assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM pilot").get().n, 0);
  },
);
