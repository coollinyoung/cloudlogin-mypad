import { version } from "../pilot/product.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { webkit, chromium } from "playwright";
import { launchBoard, windowsTrust } from "../desktop/launcher.mjs";
import { issue, inspect } from "../desktop/tls.mjs";
import { qr } from "../desktop/service.mjs";
import { boardURL } from "../pilot/address.mjs";
import { createClassroom } from "../pilot/classroom.mjs";

const local = { ip: "192.168.10.25", name: "校內有線網路", bits: 24 };
const teacher = {
  ip: "203.0.113.81",
  name: "真實 IP",
  bits: 24,
  restricted: true,
};
function mock(row = teacher) {
  const info = { ip: row.ip, name: "示範憑證", der: "never pass to dialog" };
  const url = row.restricted
    ? createClassroom(new URL(boardURL(row.ip)).origin).url
    : boardURL(row.ip);
  return { activeCertificate: () => info, connectionURL: () => url };
}
test("Launcher opens the current private or classroom URL, no renderer-supplied destination", async () => {
  for (const row of [local, teacher]) {
    const host = mock(row);
    const opened = [];
    const deps = {
      trust: async (_, add) => {
        assert.ok(!add);
        return true;
      },
      open: async (url) => opened.push(url),
    };
    assert.deepEqual(await launchBoard(host, deps), {
      trusted: true,
      opened: true,
    });
    assert.deepEqual(opened, [host.connectionURL()]);
    for (const bad of [
      "file:///C:/test",
      "https://example.com",
      host.connectionURL() + "?extra=1",
    ]) {
      await assert.rejects(
        launchBoard({ ...host, connectionURL: () => bad }, deps),
        /網址/,
      );
    }
    assert.equal(opened.length, 1);
  }
});
test("No trust changes on cancel, no opening when CA is not confirmed or network changes", async () => {
  const host = mock();
  let accepted = false,
    added = 0;
  const deps = {
    trust: async (_, add) => {
      if (add) added++;
      return false;
    },
    confirm: async (info) => {
      assert.ok(!("der" in info));
      return accepted;
    },
    open: async () => assert.fail("should not open the browser"),
  };
  assert.deepEqual(await launchBoard(host, deps), {
    trusted: false,
    opened: false,
  });
  assert.equal(added, 0);
  accepted = true;
  await assert.rejects(launchBoard(host, deps), /尚未信任/);
  assert.equal(added, 1);
  deps.confirm = async () => {
    host.connectionURL = mock().connectionURL;
    return true;
  };
  await assert.rejects(launchBoard(host, deps), /連線已變更/);
  assert.equal(added, 1);
});
test("Trust-only action stays in desktop and browser opening failure can be retried", async () => {
  const host = mock();
  const calls = [];
  const deps = {
    trust: async (_, add = false) => {
      calls.push(add);
      return add;
    },
    confirm: async () => true,
    open: async () => {
      throw Error("mock browser failed");
    },
  };
  assert.deepEqual(await launchBoard(host, deps, true), {
    trusted: true,
    opened: false,
  });
  assert.deepEqual(calls, [false, true]);
  await assert.rejects(launchBoard(host, deps), /預設瀏覽器/);
  assert.equal(
    (await launchBoard(host, { trust: async () => true, open: async () => {} }))
      .opened,
    true,
  );
});
test(
  "Windows checks a disposable trial CA read-only and rejects a mismatched fingerprint",
  { skip: process.platform !== "win32" },
  async () => {
    const cert = inspect(await issue("127.0.0.1"), "127.0.0.1");
    assert.equal(await windowsTrust(cert), false);
    await assert.rejects(
      windowsTrust({ ...cert, fingerprint: "not confirmed" }),
      /核對/,
    );
  },
);

for (const engine of [
  "webkit",
  ...(process.env.PILOT_CHROME ? ["chrome"] : []),
]) {
  test(
    engine +
      " launcher, one click, cancelled trust, retry, classroom continuity and layout",
    async (t) => {
      const browser =
        engine === "chrome"
          ? await chromium.launch({ channel: "chrome" })
          : await webkit.launch();
      t.after(() => browser.close());
      const page = await browser.newPage({
        viewport: { width: 1160, height: 810 },
      });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const entry = mock(teacher).connectionURL();
      const data = {
        origin: new URL(entry).origin,
        url: entry,
        adapter: teacher.name,
        ip: teacher.ip,
        classroom: true,
        canExport: true,
        board: await qr("僅為畫面預覽，請掃描實際示範視窗的看板碼"),
        certificate: await qr("說明用，請掃描本機畫面"),
        code: "123456",
        firstTeacher: true,
        version,
        expiry: Date.now() + 86400000,
        until: Date.now() + 600000,
        name: "MyPad School CA DEMO",
        fingerprint: "00:11:22:33",
        boardCount: 3,
        hasData: true,
      };
      const calls = [];
      const account = {
        name: "林老師",
        sub: "google:sample12345678",
        email: "teacher@example.test",
        provider: "Google",
        role: "student",
        active: 1,
        owned: ["a".repeat(64)],
        joined: [""],
        assigned: [],
      };
      const roleData = {
        accounts: [account],
        boards: [
          { id: "", title: "五年級自然課" },
          { id: "a".repeat(64), title: "課程教學領導人工作坊" },
          { id: "b".repeat(64), title: "其他教師的課程" },
        ],
        from: null,
      };
      const driveState = {available:true,ownerName:"測試教師",email:""};
      let updateResult = { state: "empty" };
      let trusted = false;
      await page.exposeFunction("bridge", async (cmd, row, ipad, managed) => {
        calls.push(cmd);
        if (cmd === "driveStatus") return driveState;
        if (cmd === "driveAuthorize") {
          if (driveState.setup === "legacy") {
            assert.equal(ipad, account.sub);
            delete driveState.setup;
            delete driveState.teachers;
          }
          driveState.pending = {status:"waiting"};
          return {};
        }
        if (cmd === "driveCancel") {
          driveState.pending = null;
          driveState.setup = "legacy";
          driveState.teachers = [account];
          return {};
        }
        if (cmd === "driveExportZip") return { name: "MyPad-20261218-1.zip" };
        if (cmd === "driveImportZip") return { cancelled: true };
        if (cmd === "driveList") return {files:[{name:"MyPad-20261218-1.zip",fileId:"backup",checksum:"e".repeat(64)}]};
        if (cmd === "driveBackup") {
          assert.equal(row,driveState.email);
          driveState.backup={status:"done",message:"已保存本機與雲端備份",hasFolder:true};
          return {};
        }
        if (cmd === "roleList") return roleData;
        if (cmd === "roleSchedule") {
          roleData.from =
            row.mode === "off"
              ? null
              : row.mode === "now"
                ? Date.now()
                : row.at;
          return roleData;
        }
        if (cmd === "roleAssign") {
          assert.equal(row.sub, account.sub);
          account.role = row.role;
          account.assigned = row.boardIds;
          return roleData;
        }
        if (cmd === "scan")
          return {
            launcherVersion: version,
            updatesDirectory: "C:\\Users\\Teacher\\AppData\\Local\\MyPadLoginPilot\\updates",
            dataDirectory: "C:\\Users\\Teacher\\AppData\\Local\\MyPadLoginPilot\\boards\\demo",
            registered: true,
            school: "示範學校",
            label: "自然教室",
            rows: [local, teacher],
            boardCount: 3,
            hasData: true,
          };
        if (cmd === "start") {
          assert.deepEqual(row, teacher);
          assert.equal(ipad, "");
          assert.equal(managed, false);
          return data;
        }
        if (cmd === "trust") trusted = true;
        if (["openBoard", "checkTrust", "trust"].includes(cmd))
          return { trusted, opened: cmd === "openBoard" && trusted };
        if (cmd === "inventory") return { boardCount: 4, hasData: true };
        if (cmd === "updateCheck") return updateResult;
        if (cmd === "updateFolder") {
          assert.equal(row, undefined);
          return {};
        }
        if (cmd === "updateDownload")
          return { state: "ready", version: "1.1.0" };
        if (cmd === "updateInstall")
          return { state: "ready", version: "1.1.0" };
        if (["openData", "openUpdateBackup", "openWorkshop", "contactAuthor", "stop"].includes(cmd)) return {};
        throw Error("Unexpected " + cmd);
      });
      await page.addInitScript(() => {
        window.pilot = {
          call: (...args) => window.bridge(...args),
          change: (cb) => (window.receive = cb),
        };
      });
      await page.goto(pathToFileURL("desktop/index.html").href);
      assert.equal(await page.title(), "MyPad登入");
      assert.equal((await page.innerText(".brand")).trim(), "MyPad");
      const credit = page.locator("aside .maker-credit");
      assert.equal(await credit.locator("strong").innerText(), "© 2026 MyPad");
      assert.equal(await credit.locator("span").innerText(), "MyPad由板橋國小 楊凱文製作");
      assert.equal(await credit.locator("a").getAttribute("href"), "mailto:coollinyoung@gmail.com");
      const layout = async () => {
        for (const [width, height] of [
          [760, 610],
          [940, 685],
          [1698, 878],
          [1160, 810],
        ]) {
          await page.setViewportSize({ width, height });
          assert.ok(
            await page.evaluate(() => {
              const items = [
                ...document.querySelectorAll("button, input, select, summary, img, .maker-credit"),
              ]
                .filter((e) => e.offsetWidth)
                .map((e) => e.getBoundingClientRect());
              return (
                document.documentElement.scrollWidth <= innerWidth &&
                document.querySelector(".maker-credit").getBoundingClientRect().bottom <= innerHeight &&
                [...document.querySelectorAll(".maker-credit > *")].every(
                  (line) => line.offsetHeight <= parseFloat(getComputedStyle(line).lineHeight) + 1,
                ) &&
                items.every((a, i) =>
                  items
                    .slice(i + 1)
                    .every(
                      (b) =>
                        a.left >= b.right ||
                        a.top >= b.bottom ||
                        a.right <= b.left ||
                        a.bottom <= b.top,
                    ),
                )
              );
            }),
            "overlap at " + width,
          );
        }
      };
      await page.waitForSelector("#ip input");
      assert.ok(
        await page.evaluate(() => {
          const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
          return (
            new Set(ids).size === ids.length &&
            [...document.querySelectorAll("nav button")].every(b => !b.querySelector("svg, img"))
          );
        }),
      );
      assert.deepEqual(await page.locator("nav button").allTextContents(),
        ["教學空間", "HTTPS 連線", "登入身分", "資料與備份", "軟體更新"]);
      assert.ok(await page.isDisabled("#launch"));
      await page.check('#ip input[value="' + teacher.ip + '"]');
      assert.ok(await page.isHidden("#ipad"));
      await layout();
      mkdirSync("results", { recursive: true });
      if (engine === "webkit")
        await page.screenshot({ path: "results/launcher.png" });
      await page.click("#launch");
      await page.waitForSelector("#openBoard:enabled");
      assert.deepEqual(calls, ["scan", "start", "openBoard"]);
      assert.match(await page.innerText("#notice"), /取消/);
      assert.ok(await page.isVisible("#firstTeacher"));
      assert.ok(await page.isHidden("#present"));
      assert.ok(await page.isHidden("#copyUrl"));
      await layout();
      if (engine === "webkit")
        await page
          .locator(".activeCard")
          .screenshot({ path: "results/first-teacher.png" });
      data.firstTeacher = false;
      await page.evaluate(() =>
        window.receive({ provider: "google", at: Date.now() }),
      );
      assert.ok(await page.isHidden("#firstTeacher"));
      assert.ok(await page.isVisible("#present"));
      if (engine === "webkit")
        await page
          .locator(".activeCard")
          .screenshot({ path: "results/workshop-qr.png" });
      assert.equal(await page.inputValue("#connectionUrl"), entry);
      await page.click("#navRoles");
      await page.waitForSelector("#roleAccount:enabled");
      await page.click("#ruleLater");
      await layout();
      await page.click("#ruleSave");
      await page.waitForSelector("#ruleOff:enabled");
      assert.ok(roleData.from > Date.now());
      await page.click("#ruleNow");
      await page.locator("#ruleState").filter({ hasText: "生效中" }).waitFor();
      if (engine === "webkit")
        await page
          .locator("#roleLive section")
          .first()
          .screenshot({ path: "results/workshop-time.png" });
      await page.click("#ruleOff");
      await page.locator("#ruleState").filter({ hasText: "未啟用" }).waitFor();
      assert.equal(roleData.from, null);
      await page.click('[data-role="assistant"]');
      assert.ok(await page.isDisabled("#roleSave"));
      assert.equal(await page.innerText("#roleBoards .ownedBoard span"), "課程教學領導人工作坊");
      assert.equal(await page.innerText("#roleBoards label span >> nth=0"), "五年級自然課");
      assert.equal(await page.locator("#roleBoards details").getAttribute("open"), null);
      assert.doesNotMatch(await page.textContent("#roleBoards"), /aaaaaa|bbbbbb|預設看板/);
      await page.locator("#roleBoards input").first().check();
      await layout();
      if (engine === "webkit")
        await page.screenshot({
          path: "results/login-roles.png",
          fullPage: true,
        });
      if (engine === "webkit")
        await page
          .locator("#roleLive section")
          .last()
          .screenshot({ path: "results/workshop-assistant.png" });
      await page.click("#roleSave");
      await page.keyboard.press("Escape");
      await page.waitForSelector("#confirm", { state: "hidden" });
      assert.ok(!calls.includes("roleAssign"));
      await page.click("#roleSave");
      await page.click("#confirmYes");
      await page
        .locator("#roleResult")
        .filter({ hasText: "協同教師" })
        .waitFor();
      assert.deepEqual(account.assigned, [""]);
      await page.click('[data-role="teacher"]');
      await page.click("#roleSave");
      await page.click("#confirmYes");
      await page
        .locator("#roleResult")
        .filter({ hasText: "授課教師" })
        .waitFor();
      await page.click('[data-role="student"]');
      await page.click("#roleSave");
      await page.click("#confirmYes");
      await page.locator("#roleResult").filter({ hasText: "學生" }).waitFor();
      assert.deepEqual(account.assigned, []);
      assert.equal(calls.filter((c) => c === "roleAssign").length, 3);
      await layout();
      await page.click("#navHttps");
      await page.waitForSelector("#trust:enabled");
      await layout();
      if (engine === "webkit")
        await page
          .locator("#tlsLive section")
          .first()
          .screenshot({ path: "results/workshop-https.png" });
      if (engine === "webkit")
        await page.locator("#tlsLive").screenshot({ path: "results/workshop-ipad.png" });
      await page.click("#trust");
      await page.waitForSelector("#trust:enabled");
      assert.match(await page.innerText("#trustState"), /已信任/);
      await page.click("#navHome");
      await page.click("#openBoard");
      await page.waitForSelector("#openBoard:enabled");
      await layout();
      if (engine === "webkit")
        await page.screenshot({ path: "results/launcher-live.png" });
      assert.equal(await page.locator("#navSchool, #pairing, #School").count(), 0);
      driveState.setup = "legacy";
      driveState.teachers = [];
      await page.click("#navData");
      await page.waitForSelector("#openData:enabled");
      assert.equal(await page.innerText("#headline"), "資料留在您的電腦");
      assert.match(await page.innerText("#dataDirectory"), /boards.+demo/);
      assert.ok(await page.isDisabled("#driveExportZip"));
      assert.match(await page.innerText("#count"), /4 個/);
      await page.waitForSelector("#driveLogin:visible:enabled");
      driveState.teachers = [account, { ...account, sub: "other", name: "第二位老師" }];
      await page.waitForSelector("#driveTeacher:visible");
      assert.ok(await page.isDisabled("#driveAuthorize"));
      await page.selectOption("#driveTeacher", account.sub);
      await page.waitForSelector("#driveAuthorize:enabled");
      await layout();
      page.once("dialog",dialog=>dialog.dismiss());
      if (engine === "webkit") await page.locator("#drivePanel").screenshot({path:"results/workshop-drive-auth.png"});
      await page.click("#driveAuthorize");
      assert.ok(!calls.includes("driveAuthorize"));
      page.once("dialog",dialog=>dialog.accept());
      await page.click("#driveAuthorize");
      await page.click("#driveCancel");
      await page.waitForSelector("#driveTeacher:visible");
      assert.equal(await page.inputValue("#driveTeacher"), account.sub);
      await page.waitForSelector("#driveAuthorize:enabled");
      page.once("dialog", dialog => dialog.accept());
      await page.click("#driveAuthorize");
      await page.waitForSelector("#driveCancel:visible");
      driveState.pending = null;
      driveState.email="test-teacher@example.test";
      await page.waitForSelector("#driveBackup:visible");
      assert.equal(await page.innerText("#driveBadge"), "已連接");
      assert.deepEqual(await page.locator(".driveButtons button:visible").evaluateAll(
        items => items.map(el => el.id)), ["driveList", "driveBackup", "driveAuthorize"]);
      page.once("dialog",dialog=>dialog.accept());
      await page.click("#driveBackup");
      await page.waitForSelector("#driveFolder:visible");
      await layout();
      if (engine === "chrome") {
        await page.setViewportSize({width:1698,height:878});
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.mouse.move(1, 1);
        await page.locator("#drivePanel").evaluate(el => scrollBy(0, el.getBoundingClientRect().top - 26));
        await page.screenshot({path:"results/launcher-backup.png"});
      }
      if (engine === "webkit") {
        await page.locator("#drivePanel").screenshot({path:"results/workshop-drive-save.png"});
        await page.locator(".backupGrid").screenshot({path:"results/workshop-local-zip.png"});
      }
      await page.click("#driveExportZip");
      await page.waitForSelector('#driveZipMessage[data-result="done"]');
      assert.match(await page.innerText("#driveZipMessage"), /MyPad-20261218-1.zip/);
      await page.click("#driveImportZip");
      await page.waitForFunction(() => document.querySelector("#driveZipMessage").innerText.includes("已取消"));
      await page.click("#driveList");
      await page.waitForSelector(".driveRow");
      await layout();
      assert.ok(await page.isVisible("#driveLocal"));
      assert.match(await page.innerText("#driveMessage"),/已保存本機/);
      await page.click("#openData");
      await page.click("#dataCheck");
      await page.waitForSelector("#updateCheck:enabled");
      assert.match(await page.innerText("#updateStatus"), /目前沒有可下載/);
      assert.doesNotMatch(await page.locator("body").textContent(), /github|coollinyoung\//i);
      assert.equal(await page.innerText("#headline"), "更新，照您的步調。");
      assert.match(await page.innerText("#updatesDirectory"), /MyPadLoginPilot.+updates/);
      await page.click("#openUpdateBackup");
      await page.waitForSelector("#openUpdateBackup:enabled");
      assert.ok(calls.includes("openUpdateBackup"));
      assert.equal(await page.innerText("#installedVersion"), "v"+version);
      assert.ok(await page.isHidden("#updateDownload"));
      await layout();
      const folder = page.getByRole("button", { name: "開啟下載資料夾", exact: true });
      updateResult = { state: "current", version: data.version };
      await page.click("#updateCheck");
      await page.waitForSelector("#updateCheck:enabled");
      await folder.click();
      await page.waitForSelector("#updateFolder:enabled");
      assert.match(await page.innerText("#updateStatus"), /目前已是最新/);
      assert.equal(calls.filter((cmd) => cmd === "updateFolder").length, 1);
      await layout();
      if (engine === "webkit")
        await page.screenshot({ path: "results/updates.png" });
      if (engine === "chrome") {
        await page.setViewportSize({width:1698,height:878});
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.mouse.move(1, 1);
        await page.screenshot({path:"results/launcher-updates.png"});
      }
      updateResult = { error: "無法連線" };
      await page.click("#updateCheck");
      await page.waitForSelector("#updateCheck:enabled");
      assert.match(await page.innerText("#updateStatus"), /無法連線/);
      updateResult = { state: "available", version: "1.1.0", size: 160000000 };
      await page.click("#navHome");
      await page.click("#navData");
      await page.click("#dataCheck");
      await page.waitForSelector("#updateDownload:visible");
      await layout();
      await page.click("#updateDownload");
      await page.waitForSelector("#updateInstall:visible");
      await folder.click();
      await page.waitForSelector("#updateFolder:enabled");
      assert.equal(calls.filter((cmd) => cmd === "updateFolder").length, 2);
      assert.match(await page.innerText("#updateStatus"), /已下載並核對/);
      assert.ok(await page.isEnabled("#updateInstall"));
      await page.click("#updateInstall");
      await page.waitForSelector("#updateInstall:enabled");
      assert.equal(calls.filter(c => c === "updateInstall").length, 1);
      await page.click(".release-notes summary");
      assert.ok(await page.isVisible('[data-version="1.0.30"]'));
      await page.click(".release-notes summary");
      assert.ok(!calls.includes("stop"));
      await layout();
      await page.click("#navHelp");
      await layout();
      await credit.locator("a").click();
      await page.waitForSelector("#openWorkshop:enabled");
      assert.equal(calls.filter((x) => x === "contactAuthor").length, 1);
      assert.ok(await page.isVisible("#Help"));
      if (engine === "webkit") await page.locator("#Help section").first().screenshot({ path: "results/workshop-guide.png" });
      await page.click("#openWorkshop");
      await page.waitForSelector("#openWorkshop:enabled");
      assert.equal(calls.filter((x) => x === "openWorkshop").length, 1);
      await page.click("#navHome");
      assert.equal(await page.inputValue("#connectionUrl"), entry);
      assert.equal(calls.filter((x) => x === "start").length, 1);
      assert.equal(calls.filter((x) => x === "openBoard").length, 2);
      await page.click("#present");
      await page.evaluate(() =>
        window.receive({ offline: true, restricted: true }),
      );
      assert.ok(await page.isHidden("#projection"));
      assert.ok(await page.isDisabled("#launch"));
      assert.equal(await page.inputValue("#connectionUrl"), "");
      assert.ok(await page.isEnabled("#scan"));
      await page.click("#navUpdates");
      await page.waitForSelector("#updateInstall:enabled");
      await page.click("#updateInstall");
      await page.waitForSelector("#updateInstall:enabled");
      assert.equal(calls.filter((c) => c === "updateInstall").length, 2);
      await page.click("#navHome");
      await page.click("#scan");
      await page.check('#ip input[value="' + teacher.ip + '"]');
      await page.click("#start");
      await page.waitForSelector("#stop:enabled");
      await page.click("#navUpdates");
      assert.ok(await page.isEnabled("#updateInstall"));
      await page.click("#stop");
      await page.waitForSelector("#updateInstall:enabled");
      assert.equal(calls.filter((c) => c === "stop").length, 1);
      assert.deepEqual(errors, []);
    },
  );
}
