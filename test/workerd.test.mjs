import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { build } from "esbuild";
import { exportJWK } from "jose";
import { testKey, site, client, form, sign, callbackData } from "./harness.mjs";
import { campus } from "./campus.mjs";
import { Broker } from "../pilot/broker.mjs";
import {
  makeID,
  makeInvitation,
  registration,
} from "../tools/legacy-registration.mjs";
test("Worker runtime and D1 · synthetic signed callback, encryption, confirmation and one-use redemption", async (t) => {
  const f = campus();
  const code = await build({
    stdin: {
      contents: `import {makeService} from './src/worker.mjs';import {importJWK} from 'jose';
 export default {async fetch(r,env){const key=await importJWK(JSON.parse(env.TEST_KEY),'RS256');return makeService(key).fetch(r,env)}}`,
      resolveDir: process.cwd(),
    },
    format: "esm",
    target: "es2022",
    platform: "browser",
    bundle: true,
    write: false,
  });
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      host: "127.0.0.1",
      compatibilityDate: "2026-03-01",
      modules: true,
      script: code.outputFiles[0].text,
      d1Databases: ["DB"],
      bindings: {
        PUBLIC_ORIGIN: site,
        GOOGLE_CLIENT_ID: client,
        PILOT_HOSTS: f.env.PILOT_HOSTS,
        TEST_KEY: JSON.stringify(await exportJWK(testKey)),
      },
    }),
  );
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("DB");
  for (const sql of readFileSync("schema.sql", "utf8")
    .split(";")
    .filter((x) => x.trim()))
    await db.prepare(sql.trim()).run();
  const call = async (url, init) =>
    mf.dispatchFetch(new URL(url, site).href, {
      ...init,
      headers: {
        ...init.headers,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: init.body.toString(),
    });
  const b = new Broker(f.hosts[0], call, site),
    ctx = f.context();
  const ticket = await b.begin(ctx, "login");
  const page = await call("/begin", form({ launch: ticket.launch }));
  assert.equal(page.status, 200);
  const nonce = (await page.text()).match(/data-nonce="([^"]+)"/)[1];
  const flow = page.headers.get("set-cookie").split(";")[0].split("=")[1];
  const cb = await call(
    "/auth/google/callback",
    callbackData(flow, await sign(nonce, { name: "測試" })),
  );
  assert.equal(cb.status, 200);
  const Cookie =
    "__Host-mypad_lab=" +
    flow +
    "; " +
    cb.headers.get("set-cookie").split(";")[0];
  const csrf = (await cb.text()).match(/name="csrf" value="([^"]+)"/)[1];
  const result = await call(
    "/v2/confirm",
    form({ csrf, choice: "yes" }, { Cookie }),
  );
  assert.equal(result.status, 200);
  const box = (await result.text()).match(/data-box="([^"]+)"/)[1];
  assert.equal((await b.finish(ctx, ticket.id, box)).profile.name, "測試");
  await assert.rejects(b.finish(ctx, ticket.id, box));
  const manager = makeInvitation("IT");
  await db
    .prepare(
      "INSERT INTO pilot_campuses(id,school,setup_hash,expires) VALUES(?,?,?,?)",
    )
    .bind(
      makeID("sch"),
      "示範學校",
      manager.setup,
      Math.floor(Date.now() / 1000) + 86400,
    )
    .run();
  const memory = new Map();
  const reg = registration(
    { read: (k) => memory.get(k), write: (k, v) => memory.set(k, v) },
    call,
    site,
  );
  await reg.activate(manager.code, true);
  const room = await reg.manage("invite", "教室甲");
  await reg.activate(room.code);
  assert.equal((await reg.manage("list")).items[0].label, "教室甲");
  const broker = new Broker(
    { ...memory.get("host.bin"), origin: "https://10.0.0.2:8943" },
    call,
    site,
  );
  const a = await broker.begin(f.context(), "login");
  assert.match(
    await (await call("/begin", form({ launch: a.launch }))).text(),
    /示範學校/,
  );
  await reg.manage("disable", room.id);
  await assert.rejects(broker.begin(f.context(), "login"));
});
