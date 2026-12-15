import { test } from "node:test";
import assert from "node:assert/strict";
import { campus } from "./campus.mjs";
import { client, form } from "./harness.mjs";

test("Teacher pages describe direct access and use only Google Identity Services", async () => {
  const f = campus();
  const { launch } = await f.brokers[0].begin(f.context(), "login");
  for (const path of ["/", "/privacy", "/terms"]) {
    const page = await (await f.cloud(path)).text();
    assert.match(page, /免事先邀請/);
    assert.doesNotMatch(page, /受邀|僅限受邀成人/);
    if (path === "/") assert.ok(page.includes("<code>" + client + "</code>"));
  }
  for (const args of [{ mode: "direct" }, { launch }]) {
    const res = await f.cloud("/begin", form(args));
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.match(text, /免事先邀請/);
    assert.match(text, /accounts\.google\.com\/gsi\/client/);
    assert.match(text, /admin_policy_enforced/);
    assert.ok(text.includes("<code>" + client + "</code>"));
    assert.doesNotMatch(
      text,
      /data-(hd|scope|login_hint)=|[?&]scope=|\/auth\/drive|oauth2\/v2\/auth|受邀/,
    );
    assert.ok(!text.includes(launch));
  }
});

for (const [type, claims] of [
  ["personal", { email: "example.teacher@gmail.com" }],
  ["school A", { hd: "school-a.example", email: "teacher@school-a.example" }],
  ["school B", { hd: "campus-b.example", email: "teacher@campus-b.example" }],
]) {
  test(
    "Unlisted Google teacher, " +
      type +
      " completes signed handoff without domain or roster enrollment",
    async () => {
      const f = campus();
      const h = f.brokers[0],
        context = f.context(),
        request = await h.begin(context, "login");
      const id = "synthetic-" + type.replaceAll(" ", "-");
      const box = await f.approve(request, {
        ...claims,
        sub: id,
        email_verified: true,
        name: "研習教師",
      });
      const result = await h.finish(context, request.id, box);
      assert.equal(result.profile.email, claims.email);
      assert.equal(result.profile.sub, id);
      assert.equal(result.mode, "login");
      assert.equal(result.profile.role, undefined);
    },
  );
}
