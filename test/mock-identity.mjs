import assert from "node:assert/strict";
import {sign} from "./harness.mjs";
import {random} from "../pilot/broker.mjs";
export async function mockNtpc(ctx, origin) {
  await ctx.route("https://openid.ntpc.edu.tw/**", (route) => {
    const url = new URL(route.request().url());
    const back = new URL(url.searchParams.get("openid.return_to"));
    assert.equal(back.origin, origin);
    const subject = url.origin + "/OpenId/simulated";
    const fields = {
      ns: "http://specs.openid.net/auth/2.0",
      mode: "id_res",
      op_endpoint: url.origin + url.pathname,
      return_to: back.href,
      claimed_id: subject,
      identity: subject,
      assoc_handle: "test",
      response_nonce: new Date().toISOString() + random(),
      "sreg.fullname": "新北示範教師",
      sig: "local-test-only",
      signed:
        "op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle,sreg.fullname",
    };
    for (const [key, value] of Object.entries(fields))
      back.searchParams.set("openid." + key, value);
    return route.fulfill({
      contentType: "text/html",
      body:
        "<script>location.replace(" +
        JSON.stringify(back.href) +
        ")</script>",
    });
  });
}

export async function submitMockGoogle(win, site) {
  const nonce = await win
    .locator("#g_id_onload")
    .getAttribute("data-nonce");
  const token = await sign(nonce, {
    name: "王小明",
    email: "person@example.test",
  });
  await win.evaluate((jwt) => {
    const form = document.createElement("form");
    form.method = "post";
    form.action = "/auth/google/callback";
    for (const [name, value] of Object.entries({
      credential: jwt,
      g_csrf_token: "test-csrf",
    })) {
      const input = document.createElement("input");
      input.name = name;
      input.value = value;
      form.append(input);
    }
    document.body.append(form);
    form.submit();
  }, token);
  await win.waitForURL(site + "/auth/google/callback");
}
