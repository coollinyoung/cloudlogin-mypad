import { webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const base = "https://mypad-login-lab.pages.dev";
mkdirSync("results", { recursive: true });
const b = await webkit.launch();
try {
  for (const [size, model] of [
    ["portrait", "iPad Mini"],
    ["landscape", "iPad Pro 11 landscape"],
  ]) {
    // Empty WebKit context for public HTML only. Never select an account or submit Google credentials.
    const ctx = await b.newContext({ ...devices[model] });
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on("response", (r) => {
      if (new URL(r.url()).host === "accounts.google.com")
        console.log(size, new URL(r.url()).pathname, r.status());
    });
    p.on("console", (msg) => {
      if (msg.type() === "error")
        console.log(msg.text().split("?")[0].slice(0, 115));
    });
    await p.goto(base + "/");
    await p.screenshot({ path: "results/home-" + size + ".png" });
    await p.locator('form[action="/begin"] button').click();
    await p.waitForURL(base + "/begin");
    try {
      await p.locator(".g_id_signin iframe").waitFor({ state: "visible" });
      await p
        .waitForLoadState("networkidle", { timeout: 4500 })
        .catch(() => {});
    } finally {
      await p.screenshot({ path: "results/sign-in-" + size + ".png" });
    }
    await p.locator("#workspace summary").click();
    assert.ok(await p.locator("#workspace code").isVisible());
    const ui = await p.evaluate(() => {
      const rects = [...document.querySelectorAll("iframe, footer a, summary, details code")]
        .filter((e) => e.clientWidth && e.clientHeight)
        .map((e) => e.getBoundingClientRect());
      return {
        width: innerWidth,
        height: innerHeight,
        overflow: document.documentElement.scrollWidth > innerWidth,
        overlap: rects.some((a, i) =>
          rects
            .slice(i + 1)
            .some(
              (d) =>
                a.right > d.left &&
                d.right > a.left &&
                a.bottom > d.top &&
                d.bottom > a.top,
            ),
        ),
      };
    });
    console.log(model, ui);
    assert.ok(!ui.overflow && !ui.overlap);
    await ctx.close();
  }
} finally {
  await b.close();
}
