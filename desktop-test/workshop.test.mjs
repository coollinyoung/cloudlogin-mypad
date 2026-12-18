import assert from "node:assert/strict";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { webkit, chromium } from "playwright";
for (const engine of process.env.PILOT_CHROME ? [webkit, chromium] : [webkit]) {
  test(
    engine.name() +
      " · offline workshop, navigation, layout preview and accessible controls",
    async (t) => {
      const browser = await engine.launch(
        engine === chromium ? { channel: "chrome" } : {},
      );
      t.after(() => browser.close());
      const page = await browser.newPage({ offline: true });
      const problems = [];
      page.on("pageerror", (err) => problems.push(err.message));
      page.on("request", (req) => {
        if (/^https?:/.test(req.url()))
          problems.push("Unexpected external asset");
      });
      await page.goto(pathToFileURL("docs/MyPad-Workshop.html").href);
      await page.click(".coverlink");
      await page.click("#index");
      await page.fill("#find", "五種版面");
      await page.locator("#results button").first().click();
      const before = await page
        .locator(".slide:visible .shot img")
        .getAttribute("alt");
      await page.click('[data-mode="4"]');
      assert.notEqual(
        await page.locator(".slide:visible .shot img").getAttribute("alt"),
        before,
      );
      await page.click(".slide:visible .shot");
      await page.click("#magnify");
      await page.click("#zoom [data-close]");
      await page.click("#notes");
      await page.click("#help [data-close]");
      await page.click("#index");
      await page.fill("#find", "欄寬隨欄名");
      await page.locator("#results button").first().click();
      assert.equal(new URL(page.url()).hash, "#16");
      const example = page.locator(".slide:visible .shot img");
      const original = await example.getAttribute("src");
      await page.click('[data-section-shot="tools"]');
      assert.ok((await example.getAttribute("src")) !== original);
      await page.click('[data-section-shot="autoWidth"]');
      assert.ok((await example.getAttribute("src")) === original);
      await example.evaluate((img) => img.decode());
      await page.keyboard.press("End");
      assert.ok(await page.isDisabled("#next"));
      for (const [width, height] of [
        [1280, 720],
        [1024, 768],
        [768, 1024],
        [390, 844],
        [320, 600],
      ]) {
        await page.setViewportSize({ width, height });
        const failures = await page.evaluate(async () => {
          const issues = [];
          const slides = [...document.querySelectorAll(".slide")];
          if (slides.length !== 56) issues.push("Wrong page count");
          for (let i = 0; i < slides.length; i++) {
            show(i);
            const slide = slides[i];
            await Promise.all(
              [...slide.querySelectorAll("img")].map((img) => img.decode()),
            );
            if (
              slide.scrollHeight > slide.clientHeight + 1 ||
              document.documentElement.scrollWidth > innerWidth + 1
            )
              issues.push(i + 1);
            for (const scope of [document.querySelector("nav"), slide]) {
              const visible = [...scope.querySelectorAll("button")]
                .map((x) => x.getBoundingClientRect())
                .filter((r) => r.width > 0);
              if (
                visible.some(
                  (r, j) =>
                    r.left < -1 ||
                    r.right > innerWidth + 1 ||
                    visible
                      .slice(j + 1)
                      .some(
                        (other) =>
                          Math.min(r.right, other.right) -
                            Math.max(r.left, other.left) >
                            1 &&
                          Math.min(r.bottom, other.bottom) -
                            Math.max(r.top, other.top) >
                            1,
                      ),
                )
              )
                issues.push(i + 1);
            }
          }
          return issues;
        });
        assert.deepEqual(failures, [], String(width));
      }
      assert.deepEqual(problems, []);
    },
  );
}
