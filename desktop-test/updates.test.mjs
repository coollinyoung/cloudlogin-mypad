import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { desktopUpdates, selectRelease } from "../desktop/updates.mjs";

const bytes = Buffer.from("MyPad test data only");
const metadata = (version = "1.0.10") => {
  const name = "MyPad-School-Login-Setup-" + version + "-x64.exe";
  return {
    tag_name: "v" + version,
    draft: false,
    prerelease: false,
    assets: [
      {
        name,
        state: "uploaded",
        browser_download_url:
          "https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v" +
          version +
          "/" +
          name,
        digest: "sha256:" + createHash("sha256").update(bytes).digest("hex"),
        size: bytes.length,
      },
    ],
  };
};
test("Only a newer, complete, matching Windows stable release can be downloaded", () => {
  const pick = (r) => selectRelease(r, "1.0.2");
  assert.equal(pick(metadata()).state, "available");
  for (const v of ["1.0.2", "1.0.1", "0.99.99"])
    assert.equal(pick(metadata(v)).state, "current");
  for (const r of [
    null,
    metadata("1.0.3-rc"),
    { ...metadata(), draft: true },
    { ...metadata(), prerelease: true },
  ])
    assert.throws(() => pick(r));
  for (const change of [
    { digest: null },
    { name: "MyPad-Standalone.exe" },
    { size: 0 },
    { size: 999999999 },
    { state: "open" },
    { browser_download_url: "https://example.test/wrong.exe" },
  ]) {
    const r = metadata();
    Object.assign(r.assets[0], change);
    assert.throws(() => pick(r));
  }
});
test("Empty GitHub release list, not found, rate limits and network errors are distinct from current", async () => {
  const run = (request) =>
    desktopUpdates({ current: "1.0.2", request }).run("updateCheck");
  const missing = () => new Response(null, { status: 404 });
  assert.equal(
    (
      await run(async (url) =>
        url.endsWith("/latest") ? missing() : Response.json([]),
      )
    ).state,
    "empty",
  );
  await assert.rejects(run(missing), /無法讀取/);
  await assert.rejects(
    run(() => new Response(null, { status: 429 })),
    /限制/,
  );
  await assert.rejects(
    run(() => {
      throw Error("offline");
    }),
    /無法連線/,
  );
});
async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), "mypad-update-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const opts = {
    directory,
    current: "1.0.2",
    running: () => false,
    confirm: async () => false,
    launch: async () => assert.fail("unexpected launch"),
    progress: () => {},
    request: async (url) => {
      if (
        url ===
        "https://api.github.com/repos/coollinyoung/cloudlogin-mypad/releases/latest"
      )
        return Response.json(metadata());
      assert.equal(url, metadata().assets[0].browser_download_url);
      return {
        ok: true,
        url: "https://release-assets.githubusercontent.com/example",
        body: [bytes],
      };
    },
  };
  return opts;
}
test("Download while teaching, reuse verified installer after restart, defer or confirm launch only when idle", async (t) => {
  const opts = await fixture(t);
  let live = true,
    allow = false,
    opened = 0,
    progress = 0;
  opts.running = () => live;
  opts.confirm = async () => allow;
  opts.progress = (n) => {
    progress = n;
  };
  opts.launch = async (file) => {
    assert.equal(path.basename(file), metadata().assets[0].name);
    assert.deepEqual(await readFile(file), bytes);
    opened++;
  };
  const u = desktopUpdates(opts);
  await assert.rejects(u.run("updateDownload"), /先檢查/);
  assert.equal((await u.run("updateCheck")).state, "available");
  await assert.rejects(u.run("updateInstall"), /先下載/);
  assert.equal((await u.run("updateDownload")).state, "ready");
  assert.equal(progress, 100);
  await assert.rejects(u.run("updateInstall"), /停止看板/);
  live = false;
  const restarted = desktopUpdates(opts);
  assert.equal((await restarted.run("updateCheck")).state, "ready");
  assert.equal((await restarted.run("updateInstall")).state, "ready");
  assert.equal(opened, 0);
  allow = true;
  assert.equal((await restarted.run("updateInstall")).state, "installing");
  assert.equal(opened, 1);
});
test("Interrupted, corrupt, redirected or subsequently modified files never launch", async (t) => {
  const opts = await fixture(t);
  const request = opts.request;
  let change = {};
  opts.request = async (url) =>
    url.includes("/download/")
      ? { ...(await request(url)), ...change }
      : request(url);
  opts.confirm = async () => true;
  const u = desktopUpdates(opts);
  await u.run("updateCheck");
  for (change of [
    { body: [bytes.subarray(1)] },
    { body: [bytes, bytes] },
    { body: [Buffer.alloc(bytes.length)] },
    { url: "https://other.example/" },
  ]) {
    await assert.rejects(u.run("updateDownload"), /SHA-256|GitHub/);
    await assert.rejects(u.run("updateInstall"), /先下載/);
  }
  change = {};
  await u.run("updateDownload");
  const asset = metadata().assets[0];
  await writeFile(
    path.join(opts.directory, asset.digest.slice(7), asset.name),
    Buffer.alloc(bytes.length),
  );
  await assert.rejects(u.run("updateInstall"), /SHA-256/);
  assert.equal((await u.run("updateCheck")).state, "available");
  assert.equal((await u.run("updateDownload")).state, "ready");
});
test("Cancel both check and download, reject duplicate requests, allow retry", async (t) => {
  const opts = await fixture(t);
  const request = opts.request;
  let hold = true;
  opts.request = async (url, options) =>
    hold
      ? new Promise((_, fail) =>
          options.signal.addEventListener("abort", () =>
            fail(options.signal.reason),
          ),
        )
      : request(url);
  const u = desktopUpdates(opts);
  for (const cmd of ["updateCheck", "updateDownload"]) {
    hold = true;
    const first = u.run(cmd);
    await assert.rejects(u.run(cmd), /稍候/);
    u.cancel();
    assert.equal((await first).state, "cancelled");
    hold = false;
    assert.equal(
      (await u.run(cmd)).state,
      cmd === "updateCheck" ? "available" : "ready",
    );
  }
});
