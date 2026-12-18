import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { campus } from "../test/campus.mjs";
import { Broker } from "../pilot/broker.mjs";
import {
  version,
  productName,
  schoolDisplay,
  roomDisplay,
} from "../pilot/product.mjs";
import { createProfile } from "../desktop/profile.mjs";
import { inspect, issue } from "../desktop/tls.mjs";
const old = "\u8a66\u8fa6";
const visible = (text) =>
  assert.doesNotMatch(
    text,
    /\u8a66\u8fa6|獨立測試|受邀|限成人測試|登入測試|待測試|測試首頁|0\.5\.0-beta|1\.0\.44-login/,
  );
const read = (f) => readFileSync(f, "utf8");

test("Release version and compiled launcher, board and sign-in copy agree", () => {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  for (const file of [
    "package.json",
    "package-lock.json",
    "desktop/runtime-lock.json",
    ".local/board/package.json",
  ])
    assert.equal(JSON.parse(read(file)).version, version, file);
  assert.equal(productName, "MyPad");
  assert.equal(JSON.parse(read(".local/board/package.json")).productName, productName);
  assert.match(read("desktop/index.html"), /<title>MyPad登入<\/title>/);
  assert.match(read("desktop/main.mjs"), /title: "MyPad登入"/);
  assert.ok(read(".local/board/dist/index.html").includes(productName));
  for (const file of [
    "desktop/index.html",
    "desktop/ui.js",
    "desktop/main.mjs",
    "desktop/launcher.mjs",
    "desktop/profile.mjs",
    "desktop/service.mjs",
    "pilot/client.js",
    ".local/board/dist/index.html",
    "src/view.mjs",
    "src/worker.mjs",
    "src/schools.mjs",
    "src/lan-handler.mjs",
  ])
    visible(read(file));
});
test("Existing installation displays current default labels without rewriting registered school or teacher names", async () => {
  const f = campus();
  const school = "MyPad 校內" + old,
    label = "本機" + old + "教室";
  const original = { ...f.hosts[0], school, label };
  const reg = [{ ...f.registry[0], school, label }];
  f.env.PILOT_HOSTS = JSON.stringify(reg);
  const broker = new Broker(original, f.cloud, f.brokers[0].site);
  assert.equal(broker.school, "MyPad 校園");
  const ticket = await broker.begin(f.context(), "login");
  const view = await f.preview(ticket);
  visible(view.html);
  assert.match(view.html, /MyPad 校園/);
  assert.match(view.html, /本機教室/);
  const result = await view.confirm();
  assert.equal(result.status, 200);
  visible(await result.text());
  assert.equal(original.school, school);
  assert.equal(f.env.PILOT_HOSTS, JSON.stringify(reg));
  assert.equal(schoolDisplay("海風國小"), "海風國小");
  assert.equal(roomDisplay("五年甲班"), "五年甲班");
  for (const route of ["/", "/privacy", "/terms"]) {
    const page = await f.cloud(route);
    assert.equal(page.status, 200);
    visible(await page.text());
  }
});
test("New certificate and managed iPad profile use school branding with stable enrollment identifiers", async () => {
  const ip = "192.168.3.8";
  const info = inspect(await issue(ip), ip);
  assert.match(info.name, /^MyPad School CA [0-9A-F]{12}$/);
  const host = {
    school: "MyPad 校內" + old,
    label: "本機" + old + "教室",
    id: "school-a",
  };
  const result = createProfile({ ip, info, host });
  assert.match(result.plist, /MyPad-School\.cer/);
  assert.match(result.plist, /tw\.mypad\.pilot\.school-a/);
  assert.match(result.plist, /MyPad 校園/);
  visible(result.plist);
  visible(result.notes);
});

test("MyPad title, workshop materials and startup links stay in sync", () => {
  const slides = read("docs/MyPad-Workshop.html");
  const start = read("docs/START-HERE.html");
  for (const file of [
    "README.md",
    "docs/WORKSHOP.md",
    "docs/WINDOWS-PILOT.md",
    "docs/SCHOOL-ROLLOUT.md",
    "docs/PILOT.md",
    "docs/ACCEPTANCE.md",
    "docs/START-HERE.html",
    "docs/MyPad-Workshop.html",
  ]) {
    const text = read(file);
    assert.ok(text.includes("MyPad登入"), file);
    assert.doesNotMatch(text, /共用(?:登入版|版登入)/, file);
  }
  assert.ok(start.includes("v" + version + "　／　Windows x64"));
  assert.ok(slides.includes("v" + version));
  assert.doesNotMatch(start + slides, /資訊組管理|教室啟用碼|啟用這台電腦/);
  // PowerPoint 保留原版，兩份現行 HTML 與下載檔以同一份設定為準。
  const workshop = JSON.parse(read("tools/workshop/config.json"));
  assert.equal(workshop.version, "v" + version);
  for (const name of [workshop.blue, workshop.green, workshop.exe, workshop.zip, workshop.sum])
    assert.ok(start.includes(name), name);
  assert.ok(start.includes("MyPad-Workshop-1.0.10.pptx"));
  assert.ok(start.includes("前版 v1.0.10"));
  assert.ok(start.includes("© 2026 MyPad"));
  for (const deck of [slides, read("docs/MyPad-Workshop-forest.html")]) {
    assert.ok(deck.includes("這篇開放多人共貼"));
    for (const label of ["資料與備份", "匯出完整備份 ZIP", "匯入備份 ZIP", "開啟下載資料夾", "開啟更新前備份"]) {
      assert.ok(deck.includes(label) && start.includes(label), label);
    }
    assert.doesNotMatch(deck + start, /資料與版本/);
    for (const text of ["© 2026 MyPad", "MyPad由板橋國小 楊凱文製作", "coollinyoung@gmail.com"])
      assert.ok(deck.includes(text), text);
    assert.ok(deck.includes("MyPad-School-Login-Setup-" + version + "-x64.exe"));
  }
  assert.ok(slides.includes("免啟用碼"));
  assert.ok(start.includes("免啟用碼"));
  for (const name of [workshop.blue, workshop.green])
    for (const page of [54, 55]) assert.ok(start.includes(name + "#" + page));
  for (const [, href] of start.matchAll(/href="([^"]+)"/g)) {
    if (href.startsWith("#")) {
      assert.ok(href.length > 1 && start.includes('id="' + href.slice(1) + '"'), href);
    } else if (!href.startsWith("https://")) {
      const [file, page] = href.split("#");
      assert.ok(readFileSync("docs/" + file).length);
      if (page !== undefined) {
        assert.ok([workshop.blue, workshop.green].includes(file), href);
        assert.match(page, /^[1-9]\d*$/);
        assert.ok(Number(page) <= workshop.pages, href);
      }
    }
  }
  for (const file of ["docs/dual-login.png", "desktop/host.png"]) {
    assert.ok(slides.includes(readFileSync(file).toString("base64")), file);
  }
});

test("內附說明和啟動程式不顯示發行來源", () => {
  for (const name of ["tools/workshop/lesson.html", "desktop/index.html", "desktop/ui.js"]) {
    assert.doesNotMatch(read(name), /github|coollinyoung\/|data-ws-qr/i);
  }
});
