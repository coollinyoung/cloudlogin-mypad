import { _electron } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
// 僅允許手動觸發的 Windows 暫存環境。從公開網址下載，絕不把測試教室指向正式資料夾。
assert(
  process.platform === "win32" &&
    process.env.GITHUB_ACTIONS === "true" &&
    process.env.RUNNER_ENVIRONMENT === "github-hosted",
);
const q = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP, "MyPad-upgrade-"));
const cfg = JSON.parse(fs.readFileSync("tools/workshop/config.json"));
const checks = JSON.parse(
  fs.readFileSync("docs/releases/" + cfg.version + "-validation.json"),
).installer;
const sha = (f) =>
  createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const previous = "1.0.11",
  previousHash =
    "a18ae0e8c8615d4b6cb716171241d121cd0d8fa2fae2847e1364385c18a397a0";
const previousName = "MyPad-School-Login-Setup-" + previous + "-x64.exe";
const previousFile = path.join(q, previousName);
const url =
  "https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v" +
  previous +
  "/" +
  previousName;
assert.equal(checks.version, cfg.version);
assert.equal(checks.exe, cfg.exe);
execFileSync(
  "curl.exe",
  [
    "-q",
    "-fsSL",
    "--retry",
    "2",
    "--proto",
    "=https",
    "--proto-redir",
    "=https",
    url,
    "-o",
    previousFile,
  ],
  { windowsHide: true },
);
function extract(file, hash, name) {
  assert.equal(sha(file), hash);
  const dest = path.join(q, name);
  const run = (...args) =>
    execFileSync("7z.exe", args, { windowsHide: true, stdio: "pipe" });
  run("e", "-y", file, "-o" + dest, "$PLUGINSDIR\\app-64.7z");
  run("x", "-y", path.join(dest, "app-64.7z"), "-o" + dest);
  return path.join(dest, "MyPad.exe");
}
const oldExe = extract(previousFile, previousHash, "old");
const id = previous;
const root = fs.mkdtempSync(path.join(q, "check" + id + "-")),
  dir = path.join(root, "MyPadLoginPilot"),
  board = path.join(dir, "boards", "qa-boards"),
  file = path.join(board, "mypad.sqlite"),
  attachment = path.join(board, "sample.txt");
assert(root.startsWith(q + path.sep + "check" + id + "-"));

const digest = checks.sha256;
const setup = path.join(dir, "updates", digest, cfg.exe);
const witness = () => [file, attachment, path.join(dir, "host.bin")].map(sha);
{
  fs.mkdirSync(board, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "enrol.json"),
    JSON.stringify({
      desktop: true,
      key: randomBytes(32).toString("base64url"),
      id: "qa-boards",
      school: "示範校",
      label: "更新驗收",
    }),
  );
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE boards(id TEXT); INSERT INTO boards VALUES ('one'), ('two');",
  );
  db.close();
  fs.writeFileSync(attachment, "Sample attachment " + id);
}
const before = [file, attachment].map(sha);

let hashes;
async function verify(executablePath, next) {
  const app = await _electron.launch({
    executablePath,
    env: { ...process.env, LOCALAPPDATA: root },
    timeout: 30000,
  });
  try {
    const p = await app.firstWindow({ timeout: 16000 });
    p.setDefaultTimeout(28000);
    assert.equal(
      path.resolve(await app.evaluate(({ app }) => app.getPath("userData"))),
      path.join(dir, "app-profile"),
    );
    await p.locator("#navUpdates:enabled").waitFor();
    if (next) {
      const footer = p.locator(".maker-credit");
      assert.equal(await footer.locator("strong").innerText(), "© 2026 MyPad");
      assert.equal(
        await footer.locator("span").innerText(),
        "MyPad由板橋國小 楊凱文製作",
      );
      assert.equal(
        await footer.locator("a").getAttribute("href"),
        "mailto:coollinyoung@gmail.com",
      );
      await app.evaluate(({ shell }) => {
        globalThis.mail = [];
        shell.openExternal = async (url) => {
          globalThis.mail.push(url);
        };
      });
      await footer.locator("a").click();
      await p.waitForTimeout(500);
      assert.deepEqual(await app.evaluate(() => globalThis.mail), [
        "mailto:coollinyoung@gmail.com",
      ]);
      console.log(
        "Three visible credit lines and intercepted mailto target verified",
      );
    }
    await p.click("#navUpdates");
    const installed = await p.innerText("#installedVersion");
    assert.equal(installed, next ? cfg.version : "v" + previous);
    assert.match(await p.textContent("#school"), /示範校.*更新驗收/);
    assert.match(await p.textContent("#count"), /2 個看板/);
    assert.deepEqual(before, [file, attachment].map(sha));
    hashes ??= witness();
    assert.deepEqual(witness(), hashes);
    console.log(id, installed, "registration and 2 sample boards read");
    async function run(btn, state) {
      await p.locator("#" + btn + ":enabled").click();
      await p.waitForSelector(
        '#updateStatus[data-result]:not([data-result=""])',
        { timeout: 960000 },
      );
      const result = await p.getAttribute("#updateStatus", "data-result");
      console.log(
        id,
        btn,
        result,
        await p.innerText("#latestVersion"),
        await p.innerText("#updateStatus"),
      );
      assert.equal(result, state);
      assert.equal(await p.innerText("#latestVersion"), cfg.version);
    }
    if (next) {
      assert.equal(
        await app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0].getTitle(),
        ),
        "MyPad登入",
      );
      await run("updateCheck", "current");
      assert(await p.isHidden("#updateDownload"));
      assert(await p.isHidden("#updateInstall"));
      assert.deepEqual(witness(), hashes);
      console.log(
        "New version reports current, registration, boards and attachment SHA-256 unchanged.",
      );
    } else {
      await run("updateCheck", "available");
      await run("updateDownload", "ready");
      assert.equal(fs.statSync(setup).size, checks.bytes);
      assert.equal(sha(setup), digest);
      await run("updateCheck", "ready");
      // 僅攔截最後的系統安裝交接，保留實際網路請求、下載與校驗。
      const hooked = await app.evaluate(({ app, shell, dialog }) => {
        globalThis.shown = [];
        globalThis.calls = [];
        globalThis.realQuit = app.quit.bind(app);
        const intercept = async (file) => {
          globalThis.calls.push(file);
          return "";
        };
        const confirm = async (win, opts) => {
          globalThis.shown.push(opts.message);
          return { response: globalThis.shown.length === 1 ? 0 : 1 };
        };
        shell.openPath = intercept;
        dialog.showMessageBox = confirm;
        app.quit = () => {
          globalThis.didQuit = true;
        };
        return (
          shell.openPath === intercept && dialog.showMessageBox === confirm
        );
      });
      assert(hooked);
      await run("updateInstall", "ready");
      assert(
        await app.evaluate(
          () =>
            !globalThis.didQuit &&
            !globalThis.calls.length &&
            globalThis.shown.length === 1,
        ),
      );
      await run("updateInstall", "installing");
      const result = await app.evaluate(() => ({
        calls: globalThis.calls,
        shown: globalThis.shown,
        quit: globalThis.didQuit,
      }));
      assert.deepEqual(result.calls, [setup]);
      assert(result.quit);
      assert.equal(result.shown.length, 2);
      assert(result.shown.every((s) => s.includes(cfg.version.slice(1))));
      assert.deepEqual(witness(), hashes);
      console.log(
        id,
        "hash/cache/cancel/installer path and quit checks OK, did not execute installer.",
      );
    }
  } finally {
    await app
      .evaluate(({ app }) => {
        if (globalThis.realQuit) app.quit = globalThis.realQuit;
      })
      .catch(() => {});
    await app.close();
  }
}
await verify(oldExe, false);
const nextExe = extract(setup, digest, "new");
assert.equal(sha(path.join(q, "new", "resources", "app.asar")), checks.appAsar);
assert.equal(
  sha(path.join(q, "new", "resources", "MyPad-Workshop.html")),
  checks.embeddedDeck,
);
await verify(nextExe, true);
