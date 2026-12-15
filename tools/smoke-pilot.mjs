import {schoolDisplay,roomDisplay} from "../pilot/product.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Broker, publicSite, random } from "../pilot/broker.mjs";
const host = JSON.parse(readFileSync(".local/hosts/campus-a.json", "utf8"));
assert.equal(host.origin, "https://127.0.0.1:8943");
const broker = new Broker(host),
  context = { browser: random(), tab: random(), token: null, boardId: "" };
const start = () => broker.begin(context, "login");
const post = (path, data) =>
  fetch(publicSite + path, {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    redirect: "error",
    body: new URLSearchParams(data),
  });
assert.equal((await post("/v2/create", {})).status, 403);
console.log("PASS unauthenticated host rejected");
const ticket = await start();
console.log("PASS registered loopback host accepted");
try {
  const opened = await post("/begin", { launch: ticket.launch });
  assert.equal(opened.status, 200);
  const page = await opened.text();
  assert.ok(
    page.includes(schoolDisplay(host.school)) &&
      page.includes(roomDisplay(host.label)) &&
      page.includes("data-nonce=") &&
      !page.includes(host.key),
  );
  console.log("PASS registered school and Google challenge rendered");
  assert.equal((await post("/begin", { launch: ticket.launch })).status, 410);
  console.log("PASS no repeated launch");
} finally {
  await broker.finish(context, ticket.id, null);
}
const cancelled = await start();
await broker.finish(context, cancelled.id, null);
assert.equal((await post("/begin", { launch: cancelled.launch })).status, 410);
console.log("PASS cancelled request cannot open");
assert.equal(
  (
    await fetch(publicSite + "/v2/return", {
      signal: AbortSignal.timeout(12000),
    })
  ).status,
  410,
);
console.log("PASS return requires original verified browser");
