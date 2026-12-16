import assert from "node:assert/strict";
import { sign, form, site, school, fixture } from "./harness.mjs";
import { Broker, digest, random } from "../pilot/broker.mjs";
export function campus(url = site, origin = school) {
  const f = fixture(url, origin);
  const hosts = [origin, "https://other.test"].map((origin, i) => ({
    id: "lab-" + i,
    origin,
    key: random(),
    school: i ? "MyPad 示範校 B" : "MyPad 示範校 A",
    label: "本機教室",
  }));
  const registry = hosts.map(({ key, ...host }) => ({
    ...host,
    enabled: true,
    hash: digest(key),
  }));
  f.env.PILOT_HOSTS = JSON.stringify(registry);
  const brokers = hosts.map((h) => new Broker(h, f.cloud, url));
  const context = () => ({
    tab: random(),
    browser: random(),
    boardId: "",
    token: null,
  });
  async function preview(r, claims = {}, origin = site) {
    const started = await f.cloud("/begin", form({ launch: r.launch },{ Origin: origin }));
    assert.equal(started.status, 200);
    const flow = started.headers.get("set-cookie").split(";")[0].split("=")[1];
    const nonce = (await started.text()).match(/data-nonce="([^"]+)"/)[1];
    const token = await sign(nonce, {
      email: "person@example.test",
      name: "示範同學",
      ...claims,
    });
    const cb = await f.callback(flow, token);
    assert.equal(cb.status, 200);
    const html = await cb.text(),
      csrf = html.match(/name="csrf" value="([^"]+)"/)[1];
    const Cookie =
      "__Host-mypad_lab=" +
      flow +
      "; " +
      cb.headers.get("set-cookie").split(";")[0];
    const confirm = (choice = "yes", params = {}) =>
      f.cloud(
        "/v2/confirm",
        form({ csrf, choice, ...params }, { Cookie, Origin: url }),
      );
    const resume = () => f.cloud("/v2/return", { headers: { Cookie } });
    return { confirm, resume, html, token, flow };
  }
  async function approve(r, claims) {
    const { confirm } = await preview(r, claims);
    const ack = await confirm();
    assert.equal(ack.status, 200);
    return (await ack.text()).match(/data-box="([^"]+)"/)[1];
  }
  return { ...f, hosts, registry, brokers, context, preview, approve };
}
